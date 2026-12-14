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
    if (!memory || typeof memory.category !== "string" ||
        typeof memory.details !== "string" || memory.details.length > 4000 ||
        typeof memory.source !== "string" || memory.source.length > 500) {
      throw new Error("バックアップ内の個人記憶が不正です。");
    }
  }
  for (const document of snapshot.documents) {
    if (!document || typeof document.title !== "string" ||
        !Array.isArray(document.chunks) || document.chunks.length < 1 ||
        document.chunks.length > 25 ||
        document.chunks.some((chunk) => typeof chunk !== "string" || chunk.length > 8000)) {
      throw new Error("バックアップ内のPDF資料が不正です。");
    }
  }
  for (const conversation of snapshot.conversations) {
    if (!conversation || typeof conversation.title !== "string" ||
        !Array.isArray(conversation.messages) ||
        conversation.messages.length > BACKUP_MAX_MESSAGES_PER_CONVERSATION ||
        conversation.messages.some((message) =>
          !message || !["user", "assistant"].includes(message.role) ||
          typeof message.text !== "string" || message.text.length > 20000
        )) {
      throw new Error("バックアップ内の会話履歴が不正です。");
    }
  }
  return snapshot;
}
