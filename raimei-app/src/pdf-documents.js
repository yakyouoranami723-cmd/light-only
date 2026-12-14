import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  writeBatch
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { raimeiClub } from "../firebase-config.js";
import {
  chunkPdfText,
  createPdfDocumentRecord,
  validatePdfFileMetadata,
  PDF_MAX_PAGES
} from "./pdf-schema.js";

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}

export async function extractPdfInBrowser(file) {
  validatePdfFileMetadata(file);
  const pdfjs = globalThis.pdfjsLib;
  if (!pdfjs?.getDocument) throw new Error("PDF読み込みライブラリを取得できませんでした。ネットワーク接続を確認してください。");
  pdfjs.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js";
  const bytes = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: bytes }).promise;
  try {
    if (pdf.numPages < 1 || pdf.numPages > PDF_MAX_PAGES) {
      throw new Error("PDFは1〜100ページの範囲で読み込めます。");
    }
    const pages = [];
    let totalLength = 0;
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageText = content.items.map((item) => item.str || "").filter(Boolean).join(" ").trim();
      pages.push(pageText);
      totalLength += pageText.length;
      if (totalLength > 200000) throw new Error("抽出した文字数が上限20万文字を超えています。");
    }
    if (totalLength < 1) {
      throw new Error("このPDFから文字を抽出できませんでした。スキャン画像のみのPDFは現在未対応です。");
    }
    const text = pages.map((page, index) => `[${index + 1}ページ]\n${page}`).filter(Boolean).join("\n\n").trim();
    const chunks = chunkPdfText(text);
    return { text, chunks, pageCount: pdf.numPages };
  } finally {
    await pdf.destroy();
  }
}

function documentCollection(scope, bandId, uid) {
  return scope === "personal"
    ? collection(db, "users", uid, "documents")
    : collection(db, "clubs", raimeiClub.id, "bands", bandId, "documents");
}

export async function savePdfDocument({ scope = "personal", bandId = "", file, extractedPdf = null, title, source, certainty, validity }) {
  const uid = currentUid();
  const metadata = validatePdfFileMetadata(file);
  const extracted = extractedPdf || await extractPdfInBrowser(file);
  if (!extracted || !Array.isArray(extracted.chunks) || extracted.pageCount < 1) throw new Error("PDFの抽出結果を確認できません。");
  const record = createPdfDocumentRecord({
    uid,
    title: title || metadata.originalName,
    originalName: metadata.originalName,
    originalSize: metadata.originalSize,
    pageCount: extracted.pageCount,
    textLength: extracted.text.length,
    chunkCount: extracted.chunks.length,
    source,
    certainty,
    validity,
    scope,
    bandId
  });
  const parentRef = doc(documentCollection(scope, bandId, uid));
  const batch = writeBatch(db);
  const now = serverTimestamp();
  batch.set(parentRef, {
    ...record,
    createdAt: now,
    updatedAt: now
  });
  extracted.chunks.forEach((text, index) => {
    const chunkRef = doc(collection(parentRef, "chunks"), String(index).padStart(4, "0"));
    batch.set(chunkRef, {
      ownerUid: uid,
      createdByUid: uid,
      index,
      text,
      createdAt: now
    });
  });
  await batch.commit();
  return { id: parentRef.id, ...record };
}

export async function listOwnPdfDocuments() {
  const uid = currentUid();
  const q = query(
    collection(db, "users", uid, "documents"),
    orderBy("createdAt", "desc"),
    limit(50)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function listBandPdfDocuments(bandId) {
  currentUid();
  const q = query(
    collection(db, "clubs", raimeiClub.id, "bands", bandId, "documents"),
    orderBy("createdAt", "desc"),
    limit(50)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function deleteOwnPdfDocument(documentId) {
  const uid = currentUid();
  const parent = doc(db, "users", uid, "documents", documentId);
  const chunks = await getDocs(query(collection(parent, "chunks"), limit(25)));
  const batch = writeBatch(db);
  for (const chunk of chunks.docs) batch.delete(chunk.ref);
  batch.delete(parent);
  await batch.commit();
}

export async function readPdfDocument(scope, documentId, bandId = "") {
  const uid = currentUid();
  const parent = scope === "personal"
    ? doc(db, "users", uid, "documents", documentId)
    : doc(db, "clubs", raimeiClub.id, "bands", bandId, "documents", documentId);
  const q = query(collection(parent, "chunks"), orderBy("index", "asc"), limit(25));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => item.data().text || "").join("\n");
}
