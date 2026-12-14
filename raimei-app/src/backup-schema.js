export function personalMemorySignature(memory) {
  return JSON.stringify([
    memory.category,
    memory.details,
    memory.source || "",
    memory.certainty,
    memory.validity
  ]);
}

export const BACKUP_SNAPSHOT_SCHEMA = 1;
export const BACKUP_MAX_MEMORIES = 500;
export const BACKUP_MAX_CONVERSATIONS = 50;
export const BACKUP_MAX_MESSAGES_PER_CONVERSATION = 200;

function assertArray(value, maximum, label) {
  if (!Array.isArray(value) || value.length > maximum) {
    throw new Error(label + "の件数が上限を超えています。");
  }
}

export function createPersonalBackupSnapshot({
  uid,
  exportedAt = new Date().toISOString(),
  memories = [],
  conversations = []
}) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  assertArray(memories, BACKUP_MAX_MEMORIES, "個人記憶");
  assertArray(conversations, BACKUP_MAX_CONVERSATIONS, "会話履歴");
  for (const conversation of conversations) {
    assertArray(conversation.messages, BACKUP_MAX_MESSAGES_PER_CONVERSATION, "会話メッセージ");
  }
  return {
    format: "raimei-personal-data",
    schemaVersion: BACKUP_SNAPSHOT_SCHEMA,
    uid,
    exportedAt,
    included: ["memories", "conversationHistory"],
    excluded: [
      "profile", "notifications", "clubMembership", "bandMembership",
      "sharedClubData", "sharedBandData", "pdfOriginalAndRenderedPages"
    ],
    memories,
    conversations
  };
}

export function validatePersonalBackupSnapshot(snapshot, expectedUid) {
  if (!snapshot || snapshot.format !== "raimei-personal-data" ||
      snapshot.schemaVersion !== BACKUP_SNAPSHOT_SCHEMA ||
      typeof snapshot.uid !== "string" || snapshot.uid !== expectedUid) {
    throw new Error("このバックアップは別のアカウント向けか、対応していない形式です。");
  }
  if (Array.isArray(snapshot.documents) && snapshot.documents.length > 0) {
    throw new Error("文字だけの旧PDFバックアップは復元できません。PDF原本とページ画像を保持する新方式に対応したバックアップ形式ではありません。");
  }
  assertArray(snapshot.memories, BACKUP_MAX_MEMORIES, "個人記憶");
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
