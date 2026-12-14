export const BAND_KNOWLEDGE_CERTAINTIES = Object.freeze(["confirmed", "historical", "inferred", "unverified"]);
export const BAND_KNOWLEDGE_VALIDITIES = Object.freeze(["current", "historical", "both"]);

export function createBandKnowledgeRecord({ uid, title, details, tags = [], source, certainty = "confirmed", validity = "current" }) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  const safeTitle = String(title || "").trim();
  const safeDetails = String(details || "").trim();
  const safeSource = String(source || "").trim();
  if (!safeTitle || safeTitle.length > 120) throw new Error("タイトルは1〜120文字で入力してください。");
  if (!safeDetails || safeDetails.length > 4000) throw new Error("内容は1〜4000文字で入力してください。");
  if (!safeSource || safeSource.length > 500) throw new Error("出典は1〜500文字で入力してください。");
  if (!Array.isArray(tags) || tags.length > 10 || tags.some((tag) => typeof tag !== "string" || tag.trim().length > 32)) {
    throw new Error("タグは最大10個、各32文字以内です。");
  }
  if (!BAND_KNOWLEDGE_CERTAINTIES.includes(certainty)) throw new Error("確度の指定が不正です。");
  if (!BAND_KNOWLEDGE_VALIDITIES.includes(validity)) throw new Error("有効期間の指定が不正です。");
  return {
    title: safeTitle,
    details: safeDetails,
    tags: [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))],
    source: safeSource,
    certainty,
    validity,
    createdByUid: uid
  };
}
