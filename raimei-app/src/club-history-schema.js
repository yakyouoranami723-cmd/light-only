export const CLUB_HISTORY_CATEGORIES = Object.freeze(["live", "club_operation", "trouble", "pa", "roadie", "promoter", "lighting", "other"]);
export const CLUB_HISTORY_CERTAINTY = Object.freeze(["confirmed", "reported", "observed", "inferred", "unverified"]);
export const CLUB_HISTORY_VALIDITY = Object.freeze(["current", "historical", "both"]);

function requiredText(value, label, maxLength) {
  const normalized = String(value ?? "").trim();
  if (!normalized) throw new Error(label + "を入力してください。");
  if (normalized.length > maxLength) throw new Error(label + "は" + maxLength + "文字以内にしてください。");
  return normalized;
}

function normalizeDate(value) {
  const date = value && typeof value.toDate === "function" ? value.toDate() : value instanceof Date ? value : new Date(value);
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) throw new Error("出来事の日付を正しく入力してください。");
  return date;
}

export function normalizeClubHistoryRecord(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("部史レコードの形式が正しくありません。");
  const category = String(input.category ?? "");
  if (!CLUB_HISTORY_CATEGORIES.includes(category)) throw new Error("出来事の種類を選択してください。");
  const certainty = String(input.certainty ?? "unverified");
  if (!CLUB_HISTORY_CERTAINTY.includes(certainty)) throw new Error("確度を選択してください。");
  const validity = String(input.validity ?? "historical");
  if (!CLUB_HISTORY_VALIDITY.includes(validity)) throw new Error("有効期間を選択してください。");
  let tags = input.tags ?? [];
  if (typeof tags === "string") tags = tags.split(",");
  if (!Array.isArray(tags)) throw new Error("タグは一覧で指定してください。");
  tags = [...new Set(tags.map((tag) => String(tag ?? "").trim()).filter(Boolean))];
  if (tags.length > 10 || tags.some((tag) => tag.length > 40)) throw new Error("タグは最大10個、各40文字以内にしてください。");
  const relatedBandId = String(input.relatedBandId ?? "").trim();
  if (relatedBandId.length > 180 || /[/.?#\[\]]/.test(relatedBandId)) throw new Error("関連バンドIDが正しくありません。");
  return {
    category, occurredAt: normalizeDate(input.occurredAt),
    title: requiredText(input.title, "タイトル", 120),
    details: requiredText(input.details, "詳細", 4000),
    source: requiredText(input.source, "出典", 500),
    certainty, validity, tags, relatedBandId: relatedBandId || null
  };
}

export function createClubHistoryRecord({ uid, ...input } = {}) {
  const authorUid = String(uid ?? "").trim();
  if (!authorUid) throw new Error("ログイン情報を確認できません。");
  return { ...normalizeClubHistoryRecord(input), createdByUid: authorUid };
}


export function describeClubHistoryRecord(record = {}) {
  const value = record && typeof record === "object" ? record : {};
  const categories = {
    live: "ライブ",
    club_operation: "部活運営",
    trouble: "トラブル",
    pa: "PA",
    roadie: "ローディ",
    promoter: "プロモーター",
    lighting: "照明",
    other: "その他"
  };
  const certainties = {
    confirmed: "確認済み",
    reported: "報告",
    observed: "観察",
    inferred: "推定",
    unverified: "未確認"
  };
  const validities = {
    current: "現在有効",
    historical: "過去の情報",
    both: "現在・過去"
  };
  return {
    category: categories[value.category] || "その他",
    certainty: certainties[value.certainty] || "未確認",
    validity: validities[value.validity] || "過去の情報"
  };
}
