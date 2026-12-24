import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  writeBatch
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { restoreMemoryRecord } from "./memory-schema.js";
import { validatePersonalBackupSnapshot, personalMemorySignature, BACKUP_MAX_CONVERSATIONS, BACKUP_MAX_MEMORIES } from "./backup-schema.js";

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}

function toIso(value) {
  if (value?.toDate instanceof Function) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  return null;
}

function dateOrNow(value) {
  const parsed = value ? new Date(value) : new Date();
  return Number.isFinite(parsed.getTime()) ? Timestamp.fromDate(parsed) : Timestamp.now();
}

export async function exportPersonalBackupSnapshot() {
  const uid = currentUid();
  const [memorySnapshot, conversationSnapshot] = await Promise.all([
    getDocs(query(
      collection(db, "users", uid, "memories"),
      orderBy("updatedAt", "desc"),
      limit(BACKUP_MAX_MEMORIES + 1)
    )),
    getDocs(query(
      collection(db, "users", uid, "conversations"),
      orderBy("updatedAt", "desc"),
      limit(BACKUP_MAX_CONVERSATIONS + 1)
    ))
  ]);
  if (memorySnapshot.size > BACKUP_MAX_MEMORIES) {
    throw new Error("個人記憶が500件を超えています。先に整理してください。");
  }
  if (conversationSnapshot.size > BACKUP_MAX_CONVERSATIONS) {
    throw new Error("会話履歴が50件を超えています。古い会話をアーカイブ/整理してください。");
  }

  const memories = memorySnapshot.docs.map((item) => {
    const data = item.data();
    const version = data.schemaVersion === 2 ? 2 : 1;
    const common = {
      category: data.category,
      details: data.details,
      source: data.source || "",
      certainty: data.certainty,
      validity: data.validity,
      createdAt: toIso(data.createdAt),
      updatedAt: toIso(data.updatedAt)
    };
    if (version === 1) return { sourceId: item.id, schemaVersion: 1, ...common };
    return {
      sourceRecordId: item.id,
      schemaVersion: 2,
      ...common,
      sourceType: data.sourceType,
      sourceUid: data.sourceUid,
      sourceId: data.sourceId || "",
      assertionType: data.assertionType,
      memoryType: data.memoryType,
      memoryPriority: data.memoryPriority,
      referencePriority: data.referencePriority,
      temporary: data.temporary === true,
      reviewAfterYears: data.reviewAfterYears ?? null,
      tags: Array.isArray(data.tags) ? data.tags : []
    };
  });

  const conversations = [];
  for (const item of conversationSnapshot.docs) {
    const data = item.data();
    const messageQuery = query(
      collection(db, "users", uid, "conversations", item.id, "messages"),
      orderBy("createdAt", "asc"),
      limit(201)
    );
    const messageSnapshot = await getDocs(messageQuery);
    if (messageSnapshot.size > 200) {
      throw new Error("1つの会話に200件を超えるメッセージがあります。現在のバックアップ上限を超えています。");
    }
    conversations.push({
      sourceId: item.id,
      title: data.title || "新しい会話",
      mode: data.mode || "auto",
      status: data.status || "active",
      createdAt: toIso(data.createdAt),
      updatedAt: toIso(data.updatedAt),
      messages: messageSnapshot.docs.map((message) => {
        const messageData = message.data();
        return {
          sourceId: message.id,
          role: messageData.role,
          text: messageData.text,
          createdAt: toIso(messageData.createdAt)
        };
      })
    });
  }

  return validatePersonalBackupSnapshot({
    format: "raimei-personal-data",
    schemaVersion: 2,
    uid,
    exportedAt: new Date().toISOString(),
    included: ["memories", "conversationHistory"],
    excluded: [
      "profile", "notifications", "clubMembership", "bandMembership",
      "sharedClubData", "sharedBandData", "pdfOriginalAndRenderedPages"
    ],
    memories,
    conversations
  }, uid);
}

async function restoreMemories(uid, memories) {
  const existingSnapshot = await getDocs(query(
    collection(db, "users", uid, "memories"),
    limit(501)
  ));
  if (existingSnapshot.size > 500) {
    throw new Error("復元先の個人記憶が500件を超えています。重複確認を完全に行えないため、安全のため復元を停止しました。");
  }
  const existing = existingSnapshot.docs.map((item) => item.data());
  const seen = new Set(existing.map((item) => personalMemorySignature(item)));
  let batch = writeBatch(db);
  let pending = 0;
  let added = 0;
  let skipped = 0;
  for (const memory of memories) {
    const signature = personalMemorySignature(memory);
    if (seen.has(signature)) {
      skipped += 1;
      continue;
    }
    seen.add(signature);
    const ref = doc(collection(db, "users", uid, "memories"));
    batch.set(ref, {
      ...restoreMemoryRecord({ uid, memory }),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    pending += 1;
    added += 1;
    if (pending >= 450) {
      await batch.commit();
      batch = writeBatch(db);
      pending = 0;
    }
  }
  if (pending) await batch.commit();
  return { added, skipped };
}

async function restoreConversationArchives(uid, conversations) {
  const existingSnapshot = await getDocs(query(
    collection(db, "users", uid, "conversation_archives"),
    limit(501)
  ));
  if (existingSnapshot.size > 500) throw new Error("復元済み会話アーカイブが500件を超えています。");
  const existingSourceIds = new Set(existingSnapshot.docs.map((item) => item.data().sourceConversationId));
  let added = 0;
  let skipped = 0;

  for (const conversation of conversations) {
    if (existingSourceIds.has(conversation.sourceId)) {
      skipped += 1;
      continue;
    }
    const archiveRef = doc(collection(db, "users", uid, "conversation_archives"));
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.set(archiveRef, {
      ownerUid: uid,
      sourceConversationId: conversation.sourceId,
      title: conversation.title.slice(0, 120),
      mode: conversation.mode,
      sourceStatus: conversation.status,
      messageCount: conversation.messages.length,
      status: "read_only_archive",
      schemaVersion: 1,
      createdAt: now,
      importedAt: now
    });
    conversation.messages.forEach((message, index) => {
      const messageRef = doc(collection(archiveRef, "messages"));
      batch.set(messageRef, {
        ownerUid: uid,
        role: message.role,
        text: message.text,
        sourceMessageId: message.sourceId || "",
        index,
        createdAt: dateOrNow(message.createdAt),
        importedAt: now
      });
    });
    await batch.commit();
    existingSourceIds.add(conversation.sourceId);
    added += 1;
  }
  return { added, skipped };
}

export async function restorePersonalBackupSnapshot(snapshot) {
  const uid = currentUid();
  const valid = validatePersonalBackupSnapshot(snapshot, uid);
  const memoryResult = await restoreMemories(uid, valid.memories);
  const conversationResult = await restoreConversationArchives(uid, valid.conversations);
  return {
    memories: memoryResult,
    conversations: conversationResult
  };
}

export async function listRestoredConversationArchives() {
  const uid = currentUid();
  const snapshot = await getDocs(query(
    collection(db, "users", uid, "conversation_archives"),
    orderBy("importedAt", "desc"),
    limit(500)
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function listRestoredConversationMessages(archiveId) {
  const uid = currentUid();
  const snapshot = await getDocs(query(
    collection(db, "users", uid, "conversation_archives", archiveId, "messages"),
    orderBy("index", "asc"),
    limit(200)
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}
