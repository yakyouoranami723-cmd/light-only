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
