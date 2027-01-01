import { getLocalPdfDocument } from "./local-pdf-library.js";
import { LOCAL_PDF_MAX_PAGES } from "./pdf-visual-schema.js";

function getPdfJs() {
  const pdfjs = globalThis.pdfjsLib;
  if (!pdfjs?.getDocument) {
    throw new Error("PDF.jsを読み込めませんでした。ネットワーク接続を確認してください。");
  }
  pdfjs.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js";
  return pdfjs;
}

export async function inspectPdfFile(file) {
  const pdfjs = getPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data });
  const pdf = await loadingTask.promise;
  try {
    if (pdf.numPages < 1 || pdf.numPages > LOCAL_PDF_MAX_PAGES) {
      throw new Error("PDFは1〜100ページの範囲で保存できます。");
    }
    const metadata = await pdf.getMetadata().catch(() => null);
    const title = metadata?.info?.Title ? String(metadata.info.Title).slice(0, 120) : "";
    return { pageCount: pdf.numPages, metadataTitle: title };
  } finally {
    await pdf.destroy();
  }
}

export async function openLocalPdfForViewing(uid, documentId) {
  const record = await getLocalPdfDocument(uid, documentId);
  const pdfjs = getPdfJs();
  const data = new Uint8Array(await record.blob.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data });
  const pdf = await loadingTask.promise;
  return { record, pdf };
}

export async function renderPdfPageToCanvas(pdf, pageNumber, canvas, maxPixels = 4200000) {
  if (!pdf || !canvas || !Number.isInteger(pageNumber) ||
      pageNumber < 1 || pageNumber > pdf.numPages) {
    throw new Error("表示するPDFページ番号が不正です。");
  }
  const page = await pdf.getPage(pageNumber);
  try {
    const baseViewport = page.getViewport({ scale: 1 });
    const pixelScale = Math.sqrt(maxPixels / (baseViewport.width * baseViewport.height));
    const scale = Math.max(0.1, Math.min(1.6, pixelScale * 0.98));
    const viewport = page.getViewport({ scale });
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("PDF表示用Canvasを作成できません。");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvasContext: context, viewport, background: "#ffffff" }).promise;
    return {
      pageNumber,
      pageCount: pdf.numPages,
      width: canvas.width,
      height: canvas.height
    };
  } finally {
    page.cleanup();
  }
}
