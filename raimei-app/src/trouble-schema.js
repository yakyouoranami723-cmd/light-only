export const TROUBLE_PRIORITIES = Object.freeze(["P0", "P1", "P2", "P3"]);
export const FIELD_STATUSES = Object.freeze(["open", "temporary_restored", "restored"]);
export const INVESTIGATION_STATUSES = Object.freeze(["not_started", "investigating", "cause_identified", "completed"]);

export function createTroubleRecord({ uid, title, description, equipmentId = "", priority = "P2" }) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  const safeTitle = String(title || "").trim();
  const safeDescription = String(description || "").trim();
  const safeEquipmentId = String(equipmentId || "").trim();
  if (!safeTitle || safeTitle.length > 120) throw new Error("件名は1〜120文字で入力してください。");
  if (!safeDescription || safeDescription.length > 4000) throw new Error("内容は1〜4000文字で入力してください。");
  if (safeEquipmentId.length > 128) throw new Error("機材IDが不正です。");
  if (!TROUBLE_PRIORITIES.includes(priority)) throw new Error("重要度が不正です。");
  return {
    title: safeTitle,
    description: safeDescription,
    equipmentId: safeEquipmentId,
    priority,
    fieldStatus: "open",
    investigationStatus: "not_started",
    reporterUid: uid,
    createdByUid: uid
  };
}

export function validateTroubleStatuses(fieldStatus, investigationStatus) {
  return FIELD_STATUSES.includes(fieldStatus) && INVESTIGATION_STATUSES.includes(investigationStatus);
}
