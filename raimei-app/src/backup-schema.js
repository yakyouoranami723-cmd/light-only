export function personalMemorySignature(memory) {
  return JSON.stringify([
    memory.category,
    memory.details,
    memory.source || "",
    memory.certainty,
    memory.validity
  ]);
}

export function pdfDocumentMetadataMatches(left, right) {
  return Boolean(left && right &&
    left.title === right.title &&
    left.originalName === right.originalName &&
    left.originalSize === right.originalSize &&
    left.pageCount === right.pageCount &&
    left.textLength === right.textLength &&
    left.source === right.source &&
    left.certainty === right.certainty &&
    left.validity === right.validity);
}

export function pdfDocumentTextMatches(leftChunks, rightChunks) {
  return Array.isArray(leftChunks) && Array.isArray(rightChunks) &&
    leftChunks.length === rightChunks.length &&
    leftChunks.every((chunk, index) => chunk === rightChunks[index]);
}

export const BACKUP_SNAPSHOT_SCHEMA = 1;
export const BACKUP_MAX_MEMORIES = 500;
export const BACKUP_MAX_DOCUMENTS = 50;
export const BACKUP_MAX_CONVERSATIONS = 50;
export const BACKUP_MAX_MESSAGES_PER_CONVERSATION = 200;

function assertArray(value, maximum, label) {
  if (!Array.isArray(value) || value.length > maximum) throw new Error(label + "の件数が上限を超えています。");
}

export function createPersonalBackupSnapshot({ uid, exportedAt = new Date().toISOString(), memories = [], documents = [], conversations = [] }) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  assertArray(memories, BACKUP_MAX_MEMORIES, "個人記憶");
  assertArray(documents, BACKUP_MAX_DOCUMENTS, "PDF資料");
  assertArray(conversations, BACKUP_MAX_CONVERSATIONS, "会話履歴");
  for (const conversation of conversations) {
    assertArray(conversation.messages, BACKUP_MAX_MESSAGES_PER_CONVERSATION, "会話メッセージ");
  }
  return {
    format: "raimei-personal-data",
    schemaVersion: BACKUP_SNAPSHOT_SCHEMA,
    uid,
    exportedAt,
    included: ["memories", "personalPdfText", "conversationHistory"],
    excluded: ["profile", "notifications", "clubMembership", "bandMembership", "sharedClubData", "sharedBandData"],
    memories,
    documents,
    conversations
  };
}

export function validatePersonalBackupSnapshot(snapshot, expectedUid) {
  if (!snapshot || snapshot.format !== "raimei-personal-data" ||
      snapshot.schemaVersion !== BACKUP_SNAPSHOT_SCHEMA ||
      typeof snapshot.uid !== "string" || snapshot.uid !== expectedUid) {
    throw new Error("このバックアップは別のアカウント向けか、対応していない形式です。");
  }
  assertArray(snapshot.memories, BACKUP_MAX_MEMORIES, "個人記憶");
  assertArray(snapshot.documents, BACKUP_MAX_DOCUMENTS, "PDF資料");
  assertArray(snapshot.conversations, BACKUP_MAX_CONVERSATIONS, "会話履歴");
  for (const memory of snapshot.memories) {
    if (!memory || typeof memory.sourceId !== "string" || !memory.sourceId || memory.sourceId.length > 128 ||
        !["profile", "preference", "experience", "goal", "learning", "note"].includes(memory.category) ||
        typeof memory.details !== "string" || !memory.details.trim() || memory.details.length > 4000 ||
        typeof memory.source !== "string" || memory.source.length > 500 ||
        !["confirmed", "historical", "inferred", "unverified"].includes(memory.certainty) ||
        !["current", "historical", "both"].includes(memory.validity)) {
      throw new Error("バックアップ内の個人記憶が不正です。");
    }
  }
  for (const document of snapshot.documents) {
    if (!document || typeof document.sourceId !== "string" || !document.sourceId || document.sourceId.length > 128 ||
        typeof document.title !== "string" || document.title.length > 120 ||
        typeof document.originalName !== "string" || document.originalName.length > 240 ||
        !Number.isInteger(document.originalSize) || document.originalSize < 1 || document.originalSize > 10485760 ||
        !Number.isInteger(document.pageCount) || document.pageCount < 1 || document.pageCount > 100 ||
        typeof document.source !== "string" || !document.source.trim() || document.source.length > 500 ||
        !["confirmed", "historical", "inferred", "unverified"].includes(document.certainty) ||
        !["current", "historical", "both"].includes(document.validity) ||
        !Array.isArray(document.chunks) || document.chunks.length < 1 ||
        document.chunks.length > 25 ||
        document.chunks.some((chunk) => typeof chunk !== "string" || !chunk.length || chunk.length > 8000) ||
        document.chunks.reduce((total, chunk) => total + chunk.length, 0) !== document.textLength) {
      throw new Error("バックアップ内のPDF資料が不正です。");
    }
  }
  for (const conversation of snapshot.conversations) {
    if (!conversation || typeof conversation.sourceId !== "string" ||
        typeof conversation.title !== "string" || conversation.title.length > 120 ||
        !["auto", "oto"].includes(conversation.mode) ||
        !["active", "archived"].includes(conversation.status) ||
        !Array.isArray(conversation.messages) ||
        conversation.messages.length > BACKUP_MAX_MESSAGES_PER_CONVERSATION ||
        conversation.messages.some((message) =>
          !message || !["user", "assistant"].includes(message.role) ||
          typeof message.text !== "string" || !message.text.trim() || message.text.length > 20000
        )) {
      throw new Error("バックアップ内の会話履歴が不正です。");
    }
  }
  return snapshot;
}
