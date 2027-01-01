export const LOCAL_PDF_MAX_BYTES = 20 * 1024 * 1024;
export const LOCAL_PDF_MAX_PAGES = 100;
export const LOCAL_PDF_MAX_ITEMS = 100;

export function validateLocalPdfFile(file) {
  const name = String(file?.name || "").trim();
  const type = String(file?.type || "").toLowerCase();
  if (!name || name.length > 240 || !name.toLowerCase().endsWith(".pdf")) {
    throw new Error("PDFファイルを選択してください。");
  }
  if (type && type !== "application/pdf") {
    throw new Error("PDF形式のファイルではありません。");
  }
  if (!Number.isFinite(file.size) || file.size < 1 || file.size > LOCAL_PDF_MAX_BYTES) {
    throw new Error("PDF原本は20MB以下のファイルを選択してください。");
  }
  return { originalName: name, originalSize: file.size, mimeType: "application/pdf" };
}

export function createLocalPdfRecord({
  uid, title, source, certainty = "confirmed", validity = "current",
  pageCount, file, id = null, createdAt = new Date().toISOString()
}) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  const fileMetadata = validateLocalPdfFile(file);
  const safeTitle = String(title || fileMetadata.originalName).trim();
  const safeSource = String(source || "").trim();
  if (!safeTitle || safeTitle.length > 120) throw new Error("資料名は1〜120文字で入力してください。");
  if (!safeSource || safeSource.length > 500) throw new Error("出典・登録理由は1〜500文字で入力してください。");
  if (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > LOCAL_PDF_MAX_PAGES) {
    throw new Error("PDFは1〜100ページの範囲で保存できます。");
  }
  if (!["confirmed", "historical", "inferred", "unverified"].includes(certainty)) {
    throw new Error("確度の指定が不正です。");
  }
  if (!["current", "historical", "both"].includes(validity)) {
    throw new Error("有効期間の指定が不正です。");
  }
  const recordId = id || globalThis.crypto?.randomUUID?.();
  if (!recordId) throw new Error("このブラウザでは安全な資料IDを生成できません。");
  return {
    id: recordId,
    ownerUid: uid,
    title: safeTitle,
    ...fileMetadata,
    pageCount,
    source: safeSource,
    certainty,
    validity,
    storageScope: "this_device_only",
    representation: "original_pdf_binary",
    createdAt,
    updatedAt: new Date().toISOString()
  };
}
