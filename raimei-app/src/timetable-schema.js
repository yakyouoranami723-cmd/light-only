export function createTimetableRecord({ uid, title, startAt, endAt, location = "", note = "" }) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  const safeTitle = String(title || "").trim();
  const safeLocation = String(location || "").trim();
  const safeNote = String(note || "").trim();
  const start = new Date(startAt);
  const end = new Date(endAt);
  if (!safeTitle || safeTitle.length > 120) throw new Error("予定名は1〜120文字で入力してください。");
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
    throw new Error("終了日時は開始日時より後にしてください。");
  }
  if (safeLocation.length > 200 || safeNote.length > 1000) throw new Error("場所は200文字、メモは1000文字以内です。");
  return {
    title: safeTitle,
    startAt: start,
    endAt: end,
    location: safeLocation,
    note: safeNote,
    createdByUid: uid
  };
}
