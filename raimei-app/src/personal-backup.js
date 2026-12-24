import {
  collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, Timestamp, writeBatch
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { restoreMemoryRecord, assertMemoryCapacity } from "./memory-schema.js";
import {
  restoreMemorySuppressionRecord,
  isSafeFirestoreDocumentId,
  resolveSuppressionTargetMemoryId,
  assertSuppressionIdentityPreserved
} from "./memory-suppression-schema.js";
import {
  validatePersonalBackupSnapshot, personalMemorySignature,
  BACKUP_MAX_CONVERSATIONS, BACKUP_MAX_MEMORIES, BACKUP_MAX_SUPPRESSIONS
} from "./backup-schema.js";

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
function sourceMemoryRecordId(memory) {
  return memory?.schemaVersion === 2 ? memory.sourceRecordId : memory?.sourceId;
}

export async function exportPersonalBackupSnapshot() {
  const uid = currentUid();
  const [memorySnapshot, conversationSnapshot, suppressionSnapshot] = await Promise.all([
    getDocs(query(collection(db, "users", uid, "memories"), orderBy("updatedAt", "desc"), limit(BACKUP_MAX_MEMORIES + 1))),
    getDocs(query(collection(db, "users", uid, "conversations"), orderBy("updatedAt", "desc"), limit(BACKUP_MAX_CONVERSATIONS + 1))),
    getDocs(query(collection(db, "users", uid, "memory_suppressions"), orderBy("updatedAt", "desc"), limit(BACKUP_MAX_SUPPRESSIONS + 1)))
  ]);
  if (memorySnapshot.size > BACKUP_MAX_MEMORIES) throw new Error("個人記憶が500件を超えています。先に整理してください。");
  if (conversationSnapshot.size > BACKUP_MAX_CONVERSATIONS) throw new Error("会話履歴が50件を超えています。古い会話をアーカイブ/整理してください。");
  if (suppressionSnapshot.size > BACKUP_MAX_SUPPRESSIONS) throw new Error("参照抑制の記録が1000件を超えています。安全のためバックアップを停止しました。");

  const memories = memorySnapshot.docs.map((item) => {
    const data = item.data();
    const version = data.schemaVersion === 2 ? 2 : 1;
    const common = {
      category: data.category, details: data.details, source: data.source || "",
      certainty: data.certainty, validity: data.validity,
      createdAt: toIso(data.createdAt), updatedAt: toIso(data.updatedAt)
    };
    if (version === 1) return { sourceId: item.id, schemaVersion: 1, ...common };
    return {
      sourceRecordId: item.id, schemaVersion: 2, ...common,
      sourceType: data.sourceType, sourceUid: data.sourceUid, sourceId: data.sourceId || "",
      assertionType: data.assertionType, memoryType: data.memoryType,
      memoryPriority: data.memoryPriority, referencePriority: data.referencePriority,
      temporary: data.temporary === true, reviewAfterYears: data.reviewAfterYears ?? null,
      tags: Array.isArray(data.tags) ? data.tags : []
    };
  });

  const memorySuppressions = suppressionSnapshot.docs.map((item) => {
    const data = item.data();
    return {
      sourceSuppressionId: item.id,
      targetMemoryRecordId: data.targetMemoryId,
      targetSchemaVersion: data.targetSchemaVersion,
      reasonCode: data.reasonCode,
      status: data.status,
      schemaVersion: data.schemaVersion,
      createdAt: toIso(data.createdAt),
      updatedAt: toIso(data.updatedAt),
      restoredAt: toIso(data.restoredAt)
    };
  });

  const conversations = [];
  for (const item of conversationSnapshot.docs) {
    const data = item.data();
    const messageSnapshot = await getDocs(query(
      collection(db, "users", uid, "conversations", item.id, "messages"),
      orderBy("createdAt", "asc"), limit(201)
    ));
    if (messageSnapshot.size > 200) {
      throw new Error("1つの会話に200件を超えるメッセージがあります。現在のバックアップ上限を超えています。");
    }
    conversations.push({
      sourceId: item.id, title: data.title || "新しい会話",
      mode: data.mode || "auto", status: data.status || "active",
      createdAt: toIso(data.createdAt), updatedAt: toIso(data.updatedAt),
      messages: messageSnapshot.docs.map((message) => {
        const messageData = message.data();
        return {
          sourceId: message.id, role: messageData.role,
          text: messageData.text, createdAt: toIso(messageData.createdAt)
        };
      })
    });
  }
  return validatePersonalBackupSnapshot({
    format: "raimei-personal-data", schemaVersion: 3, uid,
    exportedAt: new Date().toISOString(),
    included: ["memories", "conversationHistory", "memorySuppressions"],
    excluded: [
      "profile", "notifications", "clubMembership", "bandMembership",
      "sharedClubData", "sharedBandData", "pdfOriginalAndRenderedPages"
    ],
    memories, conversations, memorySuppressions
  }, uid);
}

async function restoreMemories(uid, memories) {
  const collectionRef = collection(db, "users", uid, "memories");
  const existingSnapshot = await getDocs(query(collectionRef, limit(BACKUP_MAX_MEMORIES + 1)));
  if (existingSnapshot.size > BACKUP_MAX_MEMORIES) {
    throw new Error("復元先の個人記憶が500件を超えています。重複確認を完全に行えないため、安全のため復元を停止しました。");
  }
  const activeSuppressionSnapshot = await getDocs(query(
    collection(db, "users", uid, "memory_suppressions"),
    limit(BACKUP_MAX_SUPPRESSIONS + 1)
  ));
  if (activeSuppressionSnapshot.size > BACKUP_MAX_SUPPRESSIONS) {
    throw new Error("参照抑制の履歴が1000件を超えています。誤った復元を防ぐため、記憶の復元を停止しました。");
  }
  const activeSuppressionIds = new Set(activeSuppressionSnapshot.docs
    .map((item) => item.data())
    .filter((item) => item.status === "active")
    .map((item) => item.targetMemoryId));

  const existingById = new Map(existingSnapshot.docs.map((item) => [item.id, item.data()]));
  const existingBySignature = new Map();
  for (const item of existingSnapshot.docs) {
    const signature = personalMemorySignature(item.data());
    if (!existingBySignature.has(signature)) existingBySignature.set(signature, item.id);
  }

  const sourceIdMap = new Map();
  const plannedWrites = [];
  let added = 0;
  let skipped = 0;
  for (const memory of memories) {
    const sourceId = sourceMemoryRecordId(memory);
    if (!isSafeFirestoreDocumentId(sourceId)) {
      throw new Error("バックアップ内の記憶IDが不正です。");
    }
    const signature = personalMemorySignature(memory);
    const sameIdExisting = existingById.get(sourceId);
    const sameIdMatches = sameIdExisting &&
      personalMemorySignature(sameIdExisting) === signature;
    const duplicateId = sameIdMatches ? sourceId : existingBySignature.get(signature);
    if (duplicateId) {
      assertSuppressionIdentityPreserved({
        sourceMemoryId: sourceId,
        destinationMemoryId: duplicateId,
        activeSuppressionIds
      });
      sourceIdMap.set(sourceId, duplicateId);
      skipped += 1;
      continue;
    }

    const targetRef = existingById.has(sourceId) ? doc(collectionRef) : doc(collectionRef, sourceId);
    assertSuppressionIdentityPreserved({
      sourceMemoryId: sourceId,
      destinationMemoryId: targetRef.id,
      activeSuppressionIds
    });
    const restored = {
      ...restoreMemoryRecord({ uid, memory }),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    plannedWrites.push({ targetRef, restored });
    existingById.set(targetRef.id, restored);
    existingBySignature.set(signature, targetRef.id);
    sourceIdMap.set(sourceId, targetRef.id);
    added += 1;
  }
  assertMemoryCapacity(existingById.size - added, added);

  // Complete the identity/collision plan before the first write. Later batches are retry-safe.
  let batch = writeBatch(db);
  let pending = 0;
  for (const item of plannedWrites) {
    batch.set(item.targetRef, item.restored);
    pending += 1;
    if (pending >= 450) {
      await batch.commit();
      batch = writeBatch(db);
      pending = 0;
    }
  }
  if (pending) await batch.commit();
  return { added, skipped, sourceIdMap };
}

async function preflightOrphanSuppressionTargets(uid, suppressions, memories) {
  if (!suppressions.length) return;
  const sourceMemoryIds = new Set(memories.map(sourceMemoryRecordId));
  const unresolvedTargetIds = [...new Set(suppressions
    .filter((item) => !sourceMemoryIds.has(item.targetMemoryRecordId))
    .map((item) => item.targetMemoryRecordId))];
  const memoryCollectionRef = collection(db, "users", uid, "memories");
  for (let offset = 0; offset < unresolvedTargetIds.length; offset += 25) {
    const chunk = unresolvedTargetIds.slice(offset, offset + 25);
    const snapshots = await Promise.all(chunk.map((targetId) =>
      getDoc(doc(memoryCollectionRef, targetId))
    ));
    const collision = snapshots.find((snapshot) => snapshot.exists());
    if (collision) {
      throw new Error("バックアップに対象の記憶本体がなく、復元先に同じIDの別記憶が存在します。何も復元する前に停止しました。誤った記憶を除外しないため、対象を確認する必要があります。");
    }
  }
}

async function restoreMemorySuppressions(uid, suppressions, sourceIdMap) {
  if (!suppressions.length) return { added: 0, skipped: 0 };
  const collectionRef = collection(db, "users", uid, "memory_suppressions");
  const existingSnapshot = await getDocs(query(collectionRef, limit(BACKUP_MAX_SUPPRESSIONS + 1)));
  if (existingSnapshot.size > BACKUP_MAX_SUPPRESSIONS) {
    throw new Error("復元先の参照抑制が1000件を超えています。安全のため復元を停止しました。");
  }
  const existingById = new Map(existingSnapshot.docs.map((item) => [item.id, item.data()]));
  const newEventCount = suppressions.filter((item) => !existingById.has(item.sourceSuppressionId)).length;
  if (existingById.size + newEventCount > BACKUP_MAX_SUPPRESSIONS) {
    throw new Error("復元後の参照抑制履歴が1000件を超えます。既存記録を上書き・削除しないため、復元を停止しました。");
  }
  const destinationMemoryIds = new Set();
  const unresolvedTargetIds = [...new Set(suppressions
    .filter((item) => !sourceIdMap.has(item.targetMemoryRecordId))
    .map((item) => item.targetMemoryRecordId))];
  const memoriesCollectionRef = collection(db, "users", uid, "memories");
  for (let offset = 0; offset < unresolvedTargetIds.length; offset += 25) {
    const chunk = unresolvedTargetIds.slice(offset, offset + 25);
    const snapshots = await Promise.all(chunk.map((targetId) =>
      getDoc(doc(memoriesCollectionRef, targetId))
    ));
    snapshots.forEach((snapshot) => {
      if (snapshot.exists()) destinationMemoryIds.add(snapshot.id);
    });
  }
  let batch = writeBatch(db), pending = 0, added = 0, skipped = 0;
  for (const suppression of suppressions) {
    const sourceSuppressionId = suppression.sourceSuppressionId;
    if (!isSafeFirestoreDocumentId(sourceSuppressionId)) throw new Error("バックアップ内の抑制記録IDが不正です。");
    const targetMemoryId = resolveSuppressionTargetMemoryId({
      targetMemoryId: suppression.targetMemoryRecordId,
      sourceIdMap,
      destinationMemoryIds
    });
    const existing = existingById.get(sourceSuppressionId);
    if (existing) {
      const sameRecord = existing.ownerUid === uid &&
        existing.targetMemoryId === targetMemoryId &&
        existing.targetSchemaVersion === suppression.targetSchemaVersion &&
        existing.reasonCode === suppression.reasonCode &&
        existing.status === suppression.status && existing.schemaVersion === 1;
      if (!sameRecord) throw new Error("同じIDの参照抑制記録に異なる内容が存在します。上書きせず復元を停止しました。");
      skipped += 1;
      continue;
    }
    const restored = restoreMemorySuppressionRecord({ uid, suppression });
    const targetRef = doc(collectionRef, sourceSuppressionId);
    batch.set(targetRef, {
      ...restored, targetMemoryId,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      ...(restored.status === "restored" ? { restoredAt: serverTimestamp() } : {})
    });
    existingById.set(sourceSuppressionId, { ...restored, targetMemoryId });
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
    collection(db, "users", uid, "conversation_archives"), limit(501)
  ));
  if (existingSnapshot.size > 500) throw new Error("復元済み会話アーカイブが500件を超えています。");
  const existingSourceIds = new Set(existingSnapshot.docs.map((item) => item.data().sourceConversationId));
  let added = 0, skipped = 0;
  for (const conversation of conversations) {
    if (existingSourceIds.has(conversation.sourceId)) {
      skipped += 1;
      continue;
    }
    const archiveRef = doc(collection(db, "users", uid, "conversation_archives"));
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.set(archiveRef, {
      ownerUid: uid, sourceConversationId: conversation.sourceId,
      title: conversation.title.slice(0, 120), mode: conversation.mode,
      sourceStatus: conversation.status, messageCount: conversation.messages.length,
      status: "read_only_archive", schemaVersion: 1, createdAt: now, importedAt: now
    });
    conversation.messages.forEach((message, index) => {
      const messageRef = doc(collection(archiveRef, "messages"));
      batch.set(messageRef, {
        ownerUid: uid, role: message.role, text: message.text,
        sourceMessageId: message.sourceId || "", index,
        createdAt: dateOrNow(message.createdAt), importedAt: now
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
  await preflightOrphanSuppressionTargets(uid, valid.memorySuppressions, valid.memories);
  const memoryResult = await restoreMemories(uid, valid.memories);
  const suppressionResult = await restoreMemorySuppressions(
    uid, valid.memorySuppressions, memoryResult.sourceIdMap
  );
  const conversationResult = await restoreConversationArchives(uid, valid.conversations);
  return {
    memories: { added: memoryResult.added, skipped: memoryResult.skipped },
    memorySuppressions: suppressionResult,
    conversations: conversationResult
  };
}

export async function listRestoredConversationArchives() {
  const uid = currentUid();
  const snapshot = await getDocs(query(
    collection(db, "users", uid, "conversation_archives"),
    orderBy("importedAt", "desc"), limit(500)
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function listRestoredConversationMessages(archiveId) {
  const uid = currentUid();
  const snapshot = await getDocs(query(
    collection(db, "users", uid, "conversation_archives", archiveId, "messages"),
    orderBy("index", "asc"), limit(200)
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}
