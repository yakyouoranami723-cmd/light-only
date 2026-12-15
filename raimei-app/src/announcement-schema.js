export const ANNOUNCEMENT_PRIORITIES = Object.freeze(["P0", "P1", "P2", "P3"]);

export function createAnnouncementRecord({ uid, title, body, priority = "P2" }) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  const safeTitle = String(title || "").trim();
  const safeBody = String(body || "").trim();
  if (!safeTitle || safeTitle.length > 120) throw new Error("タイトルは1〜120文字で入力してください。");
  if (!safeBody || safeBody.length > 4000) throw new Error("本文は1〜4000文字で入力してください。");
  if (!ANNOUNCEMENT_PRIORITIES.includes(priority)) throw new Error("重要度が不正です。");
  return { title: safeTitle, body: safeBody, priority, createdByUid: uid };
}
