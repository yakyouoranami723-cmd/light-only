export const CONVERSATION_MODES = Object.freeze(["auto", "oto"]);
export const MESSAGE_ROLES = Object.freeze(["user", "assistant"]);

export function normalizeConversationTitle(value) {
  const title = String(value || "").replace(/\\s+/g, " ").trim();
  return title.slice(0, 120) || "新しい会話";
}

export function validateConversationMode(mode) {
  return CONVERSATION_MODES.includes(mode);
}

export function validateMessageText(value) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 20000;
}

export function conversationPath(uid, conversationId) {
  if (!uid || !conversationId) throw new Error("会話の識別情報が不足しています。");
  return ["users", uid, "conversations", conversationId];
}

export function messagesPath(uid, conversationId) {
  return [...conversationPath(uid, conversationId), "messages"];
}

export function createConversationRecord({ uid, mode = "auto", title = "新しい会話" }) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  if (!validateConversationMode(mode)) throw new Error("応答モードが不正です。");
  return {
    ownerUid: uid,
    mode,
    title: normalizeConversationTitle(title),
    summary: "",
    status: "active",
    schemaVersion: 1
  };
}

export function createMessageRecord({ role = "user", text, model = "" }) {
  if (!MESSAGE_ROLES.includes(role)) throw new Error("メッセージの種類が不正です。");
  if (!validateMessageText(text)) throw new Error("メッセージは1〜20000文字で入力してください。");
  const record = { role, text: text.trim() };
  if (model && role === "assistant") record.model = String(model).slice(0, 160);
  return record;
}
