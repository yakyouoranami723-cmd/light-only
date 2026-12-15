export const MEMORY_CATEGORIES = Object.freeze([
  "profile", "preference", "experience", "goal", "learning", "note"
]);
export const MEMORY_CERTAINTIES = Object.freeze([
  "confirmed", "historical", "inferred", "unverified"
]);
export const MEMORY_VALIDITIES = Object.freeze(["current", "historical", "both"]);

export function createMemoryRecord({ uid, category, details, source = "", certainty = "confirmed", validity = "current" }) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  if (!MEMORY_CATEGORIES.includes(category)) throw new Error("記憶の分類が不正です。");
  if (typeof details !== "string" || !details.trim() || details.trim().length > 4000) {
    throw new Error("内容は1〜4000文字で入力してください。");
  }
  if (typeof source !== "string" || source.length > 500) throw new Error("出典は500文字以内です。");
  if (!MEMORY_CERTAINTIES.includes(certainty)) throw new Error("確度の指定が不正です。");
  if (!MEMORY_VALIDITIES.includes(validity)) throw new Error("有効期間の指定が不正です。");
  return {
    ownerUid: uid,
    category,
    details: details.trim(),
    source: source.trim(),
    certainty,
    validity,
    schemaVersion: 1
  };
}
