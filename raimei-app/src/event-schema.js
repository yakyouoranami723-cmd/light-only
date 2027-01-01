export const BAND_EVENT_TYPES = Object.freeze(["live", "rehearsal", "meeting", "recording", "other"]);

export function createBandEventRecord({ uid, type = "other", title, occurredAt, location = "", summary = "", source = "" }) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  const safeTitle = String(title || "").trim();
  const safeLocation = String(location || "").trim();
  const safeSummary = String(summary || "").trim();
  const safeSource = String(source || "").trim();
  const date = new Date(occurredAt);
  if (!BAND_EVENT_TYPES.includes(type)) throw new Error("イベント種別が不正です。");
  if (!safeTitle || safeTitle.length > 120) throw new Error("タイトルは1〜120文字で入力してください。");
  if (!Number.isFinite(date.getTime())) throw new Error("開催日時を確認してください。");
  if (safeLocation.length > 200 || safeSummary.length > 4000 || safeSource.length > 500) {
    throw new Error("場所は200文字、概要は4000文字、出典は500文字以内です。");
  }
  if (!safeSource) throw new Error("出典・登録理由を入力してください。");
  return {
    type,
    title: safeTitle,
    occurredAt: date,
    location: safeLocation,
    summary: safeSummary,
    source: safeSource,
    createdByUid: uid
  };
}
