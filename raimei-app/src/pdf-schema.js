export const PDF_MAX_BYTES = 10 * 1024 * 1024;
export const PDF_MAX_PAGES = 100;
export const PDF_MAX_TEXT_LENGTH = 200000;
export const PDF_CHUNK_LENGTH = 8000;

export function validatePdfFileMetadata({ name, type, size }) {
  const safeName = String(name || "").trim();
  const safeType = String(type || "").toLowerCase();
  if (!safeName || safeName.length > 240 || !safeName.toLowerCase().endsWith(".pdf")) {
    throw new Error("PDFファイルを選択してください。");
  }
  if (safeType && safeType !== "application/pdf") throw new Error("PDF形式のファイルではありません。");
  if (!Number.isFinite(size) || size <= 0 || size > PDF_MAX_BYTES) {
    throw new Error("PDFは10MB以下のファイルを選択してください。");
  }
  return { originalName: safeName, originalSize: size, mimeType: "application/pdf" };
}

export function chunkPdfText(value, chunkLength = PDF_CHUNK_LENGTH) {
  const text = String(value || "").replace(/\r\n?/g, "\n").trim();
  if (!text) throw new Error("PDFから文字を抽出できませんでした。画像のみのPDFは現在未対応です。");
  if (text.length > PDF_MAX_TEXT_LENGTH) throw new Error("抽出した文字数が上限20万文字を超えています。");
  if (!Number.isInteger(chunkLength) || chunkLength < 1000 || chunkLength > PDF_CHUNK_LENGTH) {
    throw new Error("分割サイズが不正です。");
  }
  const chunks = [];
  for (let offset = 0; offset < text.length; offset += chunkLength) {
    chunks.push(text.slice(offset, offset + chunkLength));
  }
  return chunks;
}

export function createPdfDocumentRecord({
  uid, title, originalName, originalSize, pageCount, textLength, chunkCount,
  source, certainty = "confirmed", validity = "current", scope = "personal", bandId = ""
}) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  const safeTitle = String(title || "").trim();
  const safeSource = String(source || "").trim();
  if (!safeTitle || safeTitle.length > 120) throw new Error("資料名は1〜120文字で入力してください。");
  if (!safeSource || safeSource.length > 500) throw new Error("出典・登録理由は1〜500文字で入力してください。");
  if (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > PDF_MAX_PAGES) {
    throw new Error("PDFは1〜100ページの範囲で保存できます。");
  }
  if (!Number.isInteger(textLength) || textLength < 1 || textLength > PDF_MAX_TEXT_LENGTH) {
    throw new Error("抽出文字数が不正です。");
  }
  if (!Number.isInteger(chunkCount) || chunkCount < 1 || chunkCount > 25) {
    throw new Error("本文分割数が不正です。");
  }
  if (!["confirmed", "historical", "inferred", "unverified"].includes(certainty)) {
    throw new Error("確度の指定が不正です。");
  }
  if (!["current", "historical", "both"].includes(validity)) {
    throw new Error("有効期間の指定が不正です。");
  }
  if (!["personal", "band"].includes(scope)) throw new Error("保存範囲が不正です。");
  if (scope === "band" && !bandId) throw new Error("保存先のバンドを確認できません。");
  return {
    title: safeTitle,
    originalName: String(originalName || "").slice(0, 240),
    originalSize,
    mimeType: "application/pdf",
    pageCount,
    textLength,
    chunkCount,
    source: safeSource,
    certainty,
    validity,
    scope,
    ...(scope === "band" ? { bandId } : {}),
    ownerUid: uid,
    createdByUid: uid,
    status: "ready",
    schemaVersion: 1
  };
}
