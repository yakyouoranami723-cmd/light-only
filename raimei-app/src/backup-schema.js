import { MEMORY_SCHEMA_VERSION, MEMORY_MAX_RECORDS, restoreMemoryRecord, assertMemoryCapacity } from "./memory-schema.js";
import { isSafeFirestoreDocumentId } from "./memory-suppression-schema.js";
export const BACKUP_SNAPSHOT_SCHEMA = 3;
export const LEGACY_BACKUP_SNAPSHOT_SCHEMA = 1;
export const PREVIOUS_BACKUP_SNAPSHOT_SCHEMA = 2;
export const BACKUP_MAX_MEMORIES = MEMORY_MAX_RECORDS;
export const BACKUP_MAX_CONVERSATIONS = 50;
export const BACKUP_MAX_MESSAGES_PER_CONVERSATION = 200;
export const BACKUP_MAX_SUPPRESSIONS = 1000;

export function personalMemorySignature(memory) {
  const version = memory?.schemaVersion ?? 1;
  if (version === 1) {
    return JSON.stringify([1, memory.category, memory.details, memory.source || "", memory.certainty, memory.validity]);
  }
  return JSON.stringify([
    2, memory.category, memory.details, memory.source || "", memory.sourceType,
    memory.sourceId || "", memory.assertionType, memory.certainty, memory.validity,
    memory.memoryType, memory.memoryPriority, memory.referencePriority,
    memory.temporary === true, memory.reviewAfterYears ?? null,
    Array.isArray(memory.tags) ? memory.tags : []
  ]);
}

function assertArray(value, max, label) {
  if (!Array.isArray(value) || value.length > max) throw new Error(label + "の件数が上限を超えています。");
}
function validTimestamp(value) {
  return value === null || value === undefined ||
    (typeof value === "string" && value.length <= 40 && Number.isFinite(Date.parse(value)));
}
function validLegacyMemory(memory) {
  return Boolean(memory &&
    isSafeFirestoreDocumentId(memory.sourceId) &&
    ["profile", "preference", "experience", "goal", "learning", "note"].includes(memory.category) &&
    typeof memory.details === "string" && memory.details.trim() && memory.details.length <= 4000 &&
    typeof memory.source === "string" && memory.source.length <= 500 &&
    ["confirmed", "historical", "inferred", "unverified"].includes(memory.certainty) &&
    ["current", "historical", "both"].includes(memory.validity));
}
function validV2Memory(memory) {
  if (!memory || memory.schemaVersion !== MEMORY_SCHEMA_VERSION ||
      !isSafeFirestoreDocumentId(memory.sourceRecordId)) return false;
  try {
    restoreMemoryRecord({ uid: "backup-validation-uid", memory });
    return true;
  } catch {
    return false;
  }
}
function validMemory(memory, envelopeVersion) {
  if (envelopeVersion === LEGACY_BACKUP_SNAPSHOT_SCHEMA) {
    return (memory?.schemaVersion === undefined || memory.schemaVersion === 1) && validLegacyMemory(memory);
  }
  if (memory?.schemaVersion === 2) return validV2Memory(memory);
  return (memory?.schemaVersion === undefined || memory.schemaVersion === 1) && validLegacyMemory(memory);
}

const SUPPRESSION_BACKUP_KEYS = new Set([
  "sourceSuppressionId", "targetMemoryRecordId", "targetSchemaVersion",
  "reasonCode", "status", "schemaVersion", "createdAt", "updatedAt", "restoredAt"
]);
function validMemorySuppression(suppression) {
  if (!suppression || typeof suppression !== "object" ||
      Object.keys(suppression).some((key) => !SUPPRESSION_BACKUP_KEYS.has(key))) return false;
  return isSafeFirestoreDocumentId(suppression.sourceSuppressionId) &&
    isSafeFirestoreDocumentId(suppression.targetMemoryRecordId) &&
    [1, 2].includes(suppression.targetSchemaVersion) &&
    suppression.reasonCode === "user_request" &&
    ["active", "restored"].includes(suppression.status) &&
    suppression.schemaVersion === 1 &&
    typeof suppression.createdAt === "string" &&
    typeof suppression.updatedAt === "string" &&
    validTimestamp(suppression.createdAt) &&
    validTimestamp(suppression.updatedAt) &&
    validTimestamp(suppression.restoredAt) &&
    (suppression.status === "restored"
      ? typeof suppression.restoredAt === "string"
      : suppression.restoredAt === null || suppression.restoredAt === undefined);
}
function sourceMemoryId(memory) {
  return memory?.schemaVersion === 2 ? memory.sourceRecordId : memory?.sourceId;
}

export function createPersonalBackupSnapshot({
  uid, exportedAt = new Date().toISOString(), memories = [], conversations = [], memorySuppressions = []
}) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  assertArray(memories, BACKUP_MAX_MEMORIES, "個人記憶");
  assertArray(conversations, BACKUP_MAX_CONVERSATIONS, "会話履歴");
  assertArray(memorySuppressions, BACKUP_MAX_SUPPRESSIONS, "参照抑制");
  for (const conversation of conversations) {
    assertArray(conversation.messages, BACKUP_MAX_MESSAGES_PER_CONVERSATION, "会話メッセージ");
  }
  return validatePersonalBackupSnapshot({
    format: "raimei-personal-data",
    schemaVersion: BACKUP_SNAPSHOT_SCHEMA,
    uid,
    exportedAt,
    included: ["memories", "conversationHistory", "memorySuppressions"],
    excluded: [
      "profile", "notifications", "clubMembership", "bandMembership",
      "sharedClubData", "sharedBandData", "pdfOriginalAndRenderedPages"
    ],
    memories,
    conversations,
    memorySuppressions
  }, uid);
}

export function validatePersonalBackupSnapshot(snapshot, expectedUid) {
  if (!snapshot || snapshot.format !== "raimei-personal-data" ||
      ![LEGACY_BACKUP_SNAPSHOT_SCHEMA, PREVIOUS_BACKUP_SNAPSHOT_SCHEMA, BACKUP_SNAPSHOT_SCHEMA].includes(snapshot.schemaVersion) ||
      typeof snapshot.uid !== "string" || snapshot.uid !== expectedUid) {
    throw new Error("このバックアップは別のアカウント向けか、対応していない形式です。");
  }
  if (Array.isArray(snapshot.documents) && snapshot.documents.length > 0) {
    throw new Error("文字だけの旧PDFバックアップは復元できません。PDF原本とページ画像を保持する新方式に対応したバックアップ形式ではありません。");
  }
  assertArray(snapshot.memories, BACKUP_MAX_MEMORIES, "個人記憶");
  assertArray(snapshot.conversations, BACKUP_MAX_CONVERSATIONS, "会話履歴");
  const memoryIds = new Set();
  for (const memory of snapshot.memories) {
    const id = sourceMemoryId(memory);
    if (!validMemory(memory, snapshot.schemaVersion) || !isSafeFirestoreDocumentId(id) || memoryIds.has(id)) {
      throw new Error("バックアップ内の個人記憶が不正です。");
    }
    memoryIds.add(id);
  }
  const conversationIds = new Set();
  for (const conversation of snapshot.conversations) {
    if (!conversation || !isSafeFirestoreDocumentId(conversation.sourceId) ||
        conversationIds.has(conversation.sourceId) ||
        typeof conversation.title !== "string" || conversation.title.length > 120 ||
        !["auto", "oto"].includes(conversation.mode) ||
        !["active", "archived"].includes(conversation.status) ||
        !Array.isArray(conversation.messages) ||
        conversation.messages.length > BACKUP_MAX_MESSAGES_PER_CONVERSATION ||
        conversation.messages.some((message) =>
          !message || !["user", "assistant"].includes(message.role) ||
          typeof message.text !== "string" || !message.text.trim() || message.text.length > 20000 ||
          (message.sourceId !== undefined && !isSafeFirestoreDocumentId(message.sourceId))
        )) {
      throw new Error("バックアップ内の会話履歴が不正です。");
    }
    conversationIds.add(conversation.sourceId);
  }

  let memorySuppressions = [];
  if (snapshot.schemaVersion === BACKUP_SNAPSHOT_SCHEMA) {
    assertArray(snapshot.memorySuppressions, BACKUP_MAX_SUPPRESSIONS, "参照抑制");
    const suppressionIds = new Set();
    for (const suppression of snapshot.memorySuppressions) {
      if (!validMemorySuppression(suppression) || suppressionIds.has(suppression.sourceSuppressionId)) {
        throw new Error("バックアップ内の参照抑制記録が不正です。");
      }
      suppressionIds.add(suppression.sourceSuppressionId);
    }
    memorySuppressions = snapshot.memorySuppressions;
  } else if (snapshot.memorySuppressions !== undefined) {
    throw new Error("旧形式バックアップに未対応の参照抑制データが含まれています。");
  }
  return { ...snapshot, memorySuppressions };
}
