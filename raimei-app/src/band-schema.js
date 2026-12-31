export const BAND_FORMATION_WINDOWS = Object.freeze([
  "year1_first_half",
  "year1_second_half",
  "year2_plus"
]);

export const BAND_FORMATION_WINDOW_LABELS = Object.freeze({
  closed: "受付停止中",
  year1_first_half: "1年生・前期",
  year1_second_half: "1年生・後期",
  year2_plus: "2年生以降"
});

export function isBandFormationWindow(value) {
  return BAND_FORMATION_WINDOWS.includes(value);
}

export function createBandRequestRecord({
  uid, name, description = "", proposedMemberUids = [], formationWindow
}) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  if (!isBandFormationWindow(formationWindow)) {
    throw new Error("現在はバンド結成申請を受け付けていません。先生が受付期間を設定するまでお待ちください。");
  }
  const safeName = String(name || "").trim();
  const safeDescription = String(description || "").trim();
  if (!safeName || safeName.length > 80) throw new Error("バンド名は1〜80文字で入力してください。");
  if (safeDescription.length > 1000) throw new Error("説明は1000文字以内です。");
  if (!Array.isArray(proposedMemberUids)) throw new Error("結成メンバーの指定が不正です。");
  const members = [...new Set(proposedMemberUids.map((value) => String(value).trim()).filter(Boolean))];
  if (members.length < 1 || members.length > 10 || !members.includes(uid)) {
    throw new Error("結成メンバーは申請者を含めて1〜10人にしてください。");
  }
  if (members.some((memberUid) => memberUid.length > 128)) throw new Error("メンバーIDが不正です。");
  return {
    requestedByUid: uid,
    name: safeName,
    description: safeDescription,
    proposedMemberUids: members,
    formationWindow,
    status: "pending"
  };
}
