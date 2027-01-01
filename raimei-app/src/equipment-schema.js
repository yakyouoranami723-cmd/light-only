export const EQUIPMENT_STATES = Object.freeze(["available", "maintenance", "retired"]);

export function createEquipmentRecord({ uid, name, category, manufacturer = "", model = "", location = "", notes = "", status = "available" }) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  const record = {
    name: String(name || "").trim(),
    category: String(category || "").trim(),
    manufacturer: String(manufacturer || "").trim(),
    model: String(model || "").trim(),
    location: String(location || "").trim(),
    notes: String(notes || "").trim(),
    status,
    createdByUid: uid,
    updatedByUid: uid
  };
  if (!record.name || record.name.length > 120) throw new Error("機材名は1〜120文字で入力してください。");
  if (!record.category || record.category.length > 60) throw new Error("分類は1〜60文字で入力してください。");
  if (record.manufacturer.length > 80 || record.model.length > 80) throw new Error("メーカー・型番は各80文字以内です。");
  if (record.location.length > 120 || record.notes.length > 1000) throw new Error("保管場所は120文字、メモは1000文字以内です。");
  if (!EQUIPMENT_STATES.includes(status)) throw new Error("機材状態が不正です。");
  return record;
}

const EQUIPMENT_FIELD_LIMITS = Object.freeze({
  name: 120,
  category: 60,
  manufacturer: 80,
  model: 80,
  location: 120,
  notes: 1000
});

export const EQUIPMENT_CORRECTION_FIELDS = Object.freeze([
  "name", "category", "manufacturer", "model", "location", "notes", "status"
]);

export function normalizeEquipmentCorrectionChanges(changes) {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) {
    throw new Error("修正内容が不正です。");
  }
  const keys = Object.keys(changes);
  if (!keys.length || keys.length > EQUIPMENT_CORRECTION_FIELDS.length) {
    throw new Error("修正項目を1つ以上選択してください。");
  }

  const normalized = {};
  for (const key of keys) {
    if (!EQUIPMENT_CORRECTION_FIELDS.includes(key)) {
      throw new Error("修正できない項目が含まれています。");
    }
    if (key === "status") {
      if (!EQUIPMENT_STATES.includes(changes[key])) {
        throw new Error("機材状態が不正です。");
      }
      normalized.status = changes.status;
      continue;
    }

    const value = String(changes[key] ?? "").trim();
    const max = EQUIPMENT_FIELD_LIMITS[key];
    if (value.length > max || ((key === "name" || key === "category") && !value)) {
      throw new Error(`${key}の入力内容が不正です。`);
    }
    normalized[key] = value;
  }
  return normalized;
}

export function createEquipmentCorrectionProposal({ uid, equipmentId, changes, comment = "" }) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  const safeEquipmentId = String(equipmentId || "").trim();
  const safeComment = String(comment || "").trim();
  if (!safeEquipmentId || safeEquipmentId.length > 128) {
    throw new Error("対象の機材IDが不正です。");
  }
  if (safeComment.length > 1000) {
    throw new Error("修正理由は1000文字以内で入力してください。");
  }
  return {
    equipmentId: safeEquipmentId,
    changes: normalizeEquipmentCorrectionChanges(changes),
    comment: safeComment,
    proposedByUid: uid,
    status: "pending"
  };
}
