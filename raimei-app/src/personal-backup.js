import {
  collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, Timestamp, writeBatch
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { restoreMemoryRecord, assertMemoryCapacity } from "./memory-schema.js";
import {
  restoreMemorySuppressionRecord,
  createMemorySuppressionStateRecord,
  assertUniqueActiveSuppressionTargets,
  isSafeFirestoreDocumentId,
  resolveSuppressionTargetMemoryId,
  assertSuppressionIdentityPreserved
} from "./memory-suppression-schema.js";
import {
  validatePersonalBackupSnapshot, personalMemorySignature,
  partitionSuppressionWriteGroups,
  BACKUP_MAX_CONVERSATIONS, BACKUP_MAX_MEMORIES, BACKUP_MAX_SUPPRESSIONS
} from "./backup-schema.js";

// Prevent file and encrypted-Vault restore controls in this tab from planning
// and committing against the same account concurrently. This is deliberately
// a tab-local guard, not a cross-tab/device distributed lock.
let personalBackupOperationInProgress = false;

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

function sameBackupTimestamp(left, right) {
  if (left?.isEqual instanceof Function) return left.isEqual(right);
  if (right?.isEqual instanceof Function) return right.isEqual(left);
  if (left && right &&
      typeof left.seconds === "number" && typeof left.nanoseconds === "number" &&
      typeof right.seconds === "number" && typeof right.nanoseconds === "number") {
    return left.seconds === right.seconds && left.nanoseconds === right.nanoseconds;
  }
  return left === right;
}

function sameBackupCollectionSnapshot(before, after) {
  if (!before || !after || before.size !== after.size) return false;
  const afterById = new Map(after.docs.map((item) => [item.id, item]));
  return before.docs.every((item) => {
    const latest = afterById.get(item.id);
    return latest && sameBackupTimestamp(
      item.data().updatedAt,
      latest.data().updatedAt
    );
  });
}
function dateOrNow(value) {
  const parsed = value ? new Date(value) : new Date();
  return Number.isFinite(parsed.getTime()) ? Timestamp.fromDate(parsed) : Timestamp.now();
}
function sourceMemoryRecordId(memory) {
  return memory?.schemaVersion === 2 ? memory.sourceRecordId : memory?.sourceId;
}

export async function exportPersonalBackupSnapshot() {
  if (personalBackupOperationInProgress) {
    throw new Error("PERSONAL_BACKUP_OPERATION_ALREADY_RUNNING");
  }
  personalBackupOperationInProgress = true;
  try {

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
    // Re-read all top-level collections after the conversation messages have
    // been captured. Normal chat appends update the parent conversation in the
    // same batch, so an edit during export invalidates the mixed-time snapshot.
    const [latestMemorySnapshot, latestConversationSnapshot, latestSuppressionSnapshot] = await Promise.all([
      getDocs(query(collection(db, "users", uid, "memories"), orderBy("updatedAt", "desc"), limit(BACKUP_MAX_MEMORIES + 1))),
      getDocs(query(collection(db, "users", uid, "conversations"), orderBy("updatedAt", "desc"), limit(BACKUP_MAX_CONVERSATIONS + 1))),
      getDocs(query(collection(db, "users", uid, "memory_suppressions"), orderBy("updatedAt", "desc"), limit(BACKUP_MAX_SUPPRESSIONS + 1)))
    ]);
    if (!sameBackupCollectionSnapshot(memorySnapshot, latestMemorySnapshot) ||
        !sameBackupCollectionSnapshot(conversationSnapshot, latestConversationSnapshot) ||
        !sameBackupCollectionSnapshot(suppressionSnapshot, latestSuppressionSnapshot)) {
      throw new Error("BACKUP_SOURCE_CHANGED_DURING_EXPORT");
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
  } finally {
    personalBackupOperationInProgress = false;
  }
}
async function planMemoryRestore(uid, memories, referencedSuppressionIds = new Set()) {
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
  const protectedSuppressionIds = new Set([...activeSuppressionIds, ...referencedSuppressionIds]);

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
        suppressionTargetIds: protectedSuppressionIds
      });
      sourceIdMap.set(sourceId, duplicateId);
      skipped += 1;
      continue;
    }

    const targetRef = existingById.has(sourceId) ? doc(collectionRef) : doc(collectionRef, sourceId);
    assertSuppressionIdentityPreserved({
      sourceMemoryId: sourceId,
      destinationMemoryId: targetRef.id,
      suppressionTargetIds: protectedSuppressionIds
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

  // Return the complete plan without mutating Firestore. Suppression conflicts
  // and pointer invariants must also be checked before either collection is written.
  return { added, skipped, sourceIdMap, plannedWrites };
}

async function commitMemoryRestore(plan) {
  let batch = writeBatch(db);
  let pending = 0;
  for (const item of plan.plannedWrites) {
    batch.set(item.targetRef, item.restored);
    pending += 1;
    if (pending >= 450) {
      await batch.commit();
      batch = writeBatch(db);
      pending = 0;
    }
  }
  if (pending) await batch.commit();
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

async function planMemorySuppressions(uid, suppressions, sourceIdMap) {
  if (!suppressions.length) return { added: 0, skipped: 0 };
  const collectionRef = collection(db, "users", uid, "memory_suppressions");
  const stateCollectionRef = collection(db, "users", uid, "memory_suppression_state");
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

  const resolved = [];
  for (const suppression of suppressions) {
    const sourceSuppressionId = suppression.sourceSuppressionId;
    if (!isSafeFirestoreDocumentId(sourceSuppressionId)) {
      throw new Error("バックアップ内の抑制記録IDが不正です。");
    }
    const targetMemoryId = resolveSuppressionTargetMemoryId({
      targetMemoryId: suppression.targetMemoryRecordId,
      sourceIdMap,
      destinationMemoryIds
    });
    const existing = existingById.get(sourceSuppressionId);
    let addEvent = true;
    if (existing) {
      const sameRecord = existing.ownerUid === uid &&
        existing.targetMemoryId === targetMemoryId &&
        existing.targetSchemaVersion === suppression.targetSchemaVersion &&
        existing.reasonCode === suppression.reasonCode &&
        existing.status === suppression.status &&
        existing.schemaVersion === 1;
      if (!sameRecord) {
        throw new Error("同じIDの参照抑制記録に異なる内容が存在します。上書きせず復元を停止しました。");
      }
      addEvent = false;
    }
    resolved.push({ suppression, sourceSuppressionId, targetMemoryId, addEvent });
  }

  // Resolve IDs before checking active uniqueness, because duplicate-memory matching
  // can map distinct source IDs onto one destination ID.
  const activeByTarget = assertUniqueActiveSuppressionTargets(resolved.map((item) => ({
    sourceSuppressionId: item.sourceSuppressionId,
    targetMemoryRecordId: item.targetMemoryId,
    status: item.suppression.status
  })));

  // Existing active events are checked too: never replace one pointer while leaving
  // another legacy active event behind for the same target.
  const existingActiveByTarget = new Map();
  for (const item of existingSnapshot.docs) {
    const data = item.data();
    if (data.status !== "active") continue;
    const previous = existingActiveByTarget.get(data.targetMemoryId);
    if (previous && previous !== item.id && activeByTarget.has(data.targetMemoryId)) {
      throw new Error("復元先に同じ記憶を対象とする有効な参照抑制が複数あります。重複を自動整理せず、復元を停止しました。");
    }
    existingActiveByTarget.set(data.targetMemoryId, item.id);
  }
  for (const [targetMemoryId, eventId] of activeByTarget) {
    const existingActiveId = existingActiveByTarget.get(targetMemoryId);
    if (existingActiveId && existingActiveId !== eventId) {
      throw new Error("復元先に別の有効な参照抑制があります。既存の抑制を上書きしないため、復元を停止しました。");
    }
  }

  const allStateTargets = [...new Set(resolved.map((item) => item.targetMemoryId))];
  const stateByTarget = new Map();
  for (let offset = 0; offset < allStateTargets.length; offset += 25) {
    const chunk = allStateTargets.slice(offset, offset + 25);
    const snapshots = await Promise.all(chunk.map((targetId) =>
      getDoc(doc(stateCollectionRef, targetId))
    ));
    snapshots.forEach((snapshot, index) => {
      if (snapshot.exists()) stateByTarget.set(chunk[index], snapshot.data());
    });
  }

  for (const item of resolved) {
    const state = stateByTarget.get(item.targetMemoryId);
    if (state && (
      state.ownerUid !== uid ||
      state.targetMemoryId !== item.targetMemoryId ||
      state.schemaVersion !== 1 ||
      !["active", "restored"].includes(state.status) ||
      (state.status === "active" && !isSafeFirestoreDocumentId(state.activeSuppressionId)) ||
      (state.status === "restored" && state.activeSuppressionId !== null)
    )) {
      throw new Error("復元先の参照抑制ポインターが不正です。既存状態を変更せず停止しました。");
    }
    if (item.suppression.status === "restored" &&
        state?.status === "active" &&
        state.activeSuppressionId === item.sourceSuppressionId) {
      throw new Error("復元済みイベントを復元先の有効ポインターが指しています。整合性を確認できないため、バックアップ復元を停止しました。");
    }
  }

  const stateWrites = new Map();
  for (const [targetMemoryId, eventId] of activeByTarget) {
    const state = stateByTarget.get(targetMemoryId);
    if (state?.status === "active" && state.activeSuppressionId !== eventId) {
      throw new Error("復元先の参照抑制ポインターが別イベントを指しています。既存の有効状態を上書きせず復元を停止しました。");
    }
    if (state?.status === "active" && state.activeSuppressionId === eventId) {
      continue;
    }
    const stateRef = doc(stateCollectionRef, targetMemoryId);
    const pointer = createMemorySuppressionStateRecord({
      uid, targetMemoryId, activeSuppressionId: eventId, status: "active"
    });
    stateWrites.set(targetMemoryId, state
      ? { kind: "update", ref: stateRef, data: {
          activeSuppressionId: pointer.activeSuppressionId,
          status: "active",
          updatedAt: serverTimestamp()
        } }
      : { kind: "set", ref: stateRef, data: {
          ...pointer, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        } });
  }

  // Build complete event+pointer groups before any suppression writes.
  const groups = [];
  for (const item of resolved) {
    const writes = [];
    if (item.addEvent) {
      const restored = restoreMemorySuppressionRecord({ uid, suppression: item.suppression });
      const targetRef = doc(collectionRef, item.sourceSuppressionId);
      writes.push({
        kind: "set", ref: targetRef, data: {
          ...restored,
          targetMemoryId: item.targetMemoryId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          ...(restored.status === "restored" ? { restoredAt: serverTimestamp() } : {})
        }
      });
    }
    const pointerWrite = item.suppression.status === "active"
      ? stateWrites.get(item.targetMemoryId)
      : null;
    if (pointerWrite) {
      writes.push(pointerWrite);
      stateWrites.delete(item.targetMemoryId);
    }
    if (writes.length) {
      groups.push({
        writes,
        requiresPairCheck: item.suppression.status === "active"
      });
    }
  }
  if (stateWrites.size) {
    throw new Error("参照抑制ポインターの復元計画を完了できませんでした。何も追加せず停止しました。");
  }

  // Partition every active event+pointer group before any collection is written.
  let added = 0, skipped = 0;
  for (const item of resolved) {
    if (item.addEvent) added += 1;
    else skipped += 1;
  }
  const partitions = partitionSuppressionWriteGroups(groups);
  return { added, skipped, partitions };
}

async function commitMemorySuppressions(plan) {
  // Keep each atomic batch under the Firestore Rules document-access-call budget.
  // Each active event/pointer group is committed together; restored history-only
  // events do not need a cross-document pointer check.
  for (const partition of plan.partitions) {
    const batch = writeBatch(db);
    for (const group of partition) {
      for (const write of group.writes) {
        if (write.kind === "update") batch.update(write.ref, write.data);
        else batch.set(write.ref, write.data);
      }
    }
    await batch.commit();
  }
  return { added: plan.added, skipped: plan.skipped };
}
async function planConversationArchives(uid, conversations) {
  const collectionRef = collection(db, "users", uid, "conversation_archives");
  const existingSnapshot = await getDocs(query(collectionRef, limit(501)));
  if (existingSnapshot.size > 500) {
    throw new Error("復元済み会話アーカイブが500件を超えています。");
  }
  const existingSourceIds = new Set(existingSnapshot.docs.map((item) => item.data().sourceConversationId));
  const plannedArchives = [];
  let added = 0;
  let skipped = 0;

  for (const conversation of conversations) {
    if (existingSourceIds.has(conversation.sourceId)) {
      skipped += 1;
      continue;
    }
    if (existingSnapshot.size + added >= 500) {
      throw new Error("復元後の会話アーカイブが500件を超えます。既存記録を上書き・削除しないため、復元を停止しました。");
    }

    const archiveRef = doc(collectionRef);
    const now = serverTimestamp();
    const archive = {
      ownerUid: uid, sourceConversationId: conversation.sourceId,
      title: conversation.title.slice(0, 120), mode: conversation.mode,
      sourceStatus: conversation.status, messageCount: conversation.messages.length,
      status: "read_only_archive", schemaVersion: 1, createdAt: now, importedAt: now
    };
    const messages = conversation.messages.map((message, index) => ({
      ref: doc(collection(archiveRef, "messages")),
      data: {
        ownerUid: uid, role: message.role, text: message.text,
        sourceMessageId: message.sourceId || "", index,
        createdAt: dateOrNow(message.createdAt), importedAt: now
      }
    }));
    plannedArchives.push({ archiveRef, archive, messages });
    existingSourceIds.add(conversation.sourceId);
    added += 1;
  }

  return { added, skipped, plannedArchives };
}

async function commitConversationArchives(plan) {
  for (const item of plan.plannedArchives) {
    const batch = writeBatch(db);
    batch.set(item.archiveRef, item.archive);
    for (const message of item.messages) {
      batch.set(message.ref, message.data);
    }
    await batch.commit();
  }
  return { added: plan.added, skipped: plan.skipped };
}

export async function restorePersonalBackupSnapshot(snapshot) {
  if (personalBackupOperationInProgress) {
    const blocked = new Error("PERSONAL_BACKUP_OPERATION_ALREADY_RUNNING");
    blocked.restorePhase = "blocked";
    throw blocked;
  }
  personalBackupOperationInProgress = true;
  let restorePhase = "preflight";
  try {
    const uid = currentUid();
    const valid = validatePersonalBackupSnapshot(snapshot, uid);
    await preflightOrphanSuppressionTargets(uid, valid.memorySuppressions, valid.memories);
    const referencedSuppressionIds = new Set(valid.memorySuppressions
      .map((item) => item.targetMemoryRecordId));

    // Phase 1: resolve every memory ID, suppression event/state pointer and
    // conversation archive capacity before the first Firestore write.
    const memoryPlan = await planMemoryRestore(uid, valid.memories, referencedSuppressionIds);
    const suppressionPlan = await planMemorySuppressions(
      uid, valid.memorySuppressions, memoryPlan.sourceIdMap
    );
    const conversationPlan = await planConversationArchives(uid, valid.conversations);

    // Phase 2: every known validation is complete; only now begin bounded commits.
    // A network/runtime interruption can still leave partial progress.
    restorePhase = "commit";
    await commitMemoryRestore(memoryPlan);
    const suppressionResult = await commitMemorySuppressions(suppressionPlan);
    const conversationResult = await commitConversationArchives(conversationPlan);
    return {
      memories: { added: memoryPlan.added, skipped: memoryPlan.skipped },
      memorySuppressions: suppressionResult,
      conversations: conversationResult
    };
  } catch (error) {
    const wrapped = new Error(error?.message || String(error));
    wrapped.restorePhase = restorePhase;
    throw wrapped;
  } finally {
    personalBackupOperationInProgress = false;
  }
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
