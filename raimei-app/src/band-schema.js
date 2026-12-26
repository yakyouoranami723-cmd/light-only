export function createBandRequestRecord({ uid, name, description = "", proposedMemberUids = [] }) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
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
    status: "pending"
  };
}
