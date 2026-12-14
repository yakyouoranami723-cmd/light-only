import {
  createLocalPdfRecord,
  LOCAL_PDF_MAX_ITEMS,
  validateLocalPdfFile
} from "./pdf-visual-schema.js";

const DATABASE_NAME = "raimei-local-pdf-library";
const DATABASE_VERSION = 1;
const STORE_NAME = "documents";
let databasePromise;

function openDatabase() {
  if (databasePromise) return databasePromise;
  if (!globalThis.indexedDB) {
    return Promise.reject(new Error("このブラウザでは端末内PDF保存（IndexedDB）を利用できません。"));
  }
  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("ownerUid", "ownerUid", { unique: false });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error || new Error("端末内PDFデータベースを開けません。"));
    request.onblocked = () => reject(new Error("別のRAIMEIタブがデータベースを使用中です。ほかのタブを閉じてください。"));
  }).catch((error) => {
    databasePromise = null;
    throw error;
  });
  return databasePromise;
}

function transactionResult(transaction, request) {
  return new Promise((resolve, reject) => {
    let result;
    request.onsuccess = () => { result = request.result; };
    request.onerror = () => reject(request.error || new Error("PDF資料の読み込みに失敗しました。"));
    transaction.oncomplete = () => resolve(result);
    transaction.onabort = () => reject(transaction.error || new Error("PDF資料の保存処理が中断されました。"));
    transaction.onerror = () => reject(transaction.error || new Error("PDF資料の保存処理に失敗しました。"));
  });
}

export async function saveLocalPdfDocument({ uid, file, title, source, certainty, validity, pageCount }) {
  validateLocalPdfFile(file);
  const db = await openDatabase();
  const listed = await listLocalPdfDocuments(uid);
  if (listed.length >= LOCAL_PDF_MAX_ITEMS) {
    throw new Error("端末内PDF資料は最大100件です。不要な資料を整理してください。");
  }
  const record = createLocalPdfRecord({
    uid, file, title, source, certainty, validity, pageCount
  });
  const dbRecord = { ...record, blob: file };
  const transaction = db.transaction(STORE_NAME, "readwrite");
  const request = transaction.objectStore(STORE_NAME).add(dbRecord);
  await transactionResult(transaction, request);
  return record;
}

export async function listLocalPdfDocuments(uid) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  const db = await openDatabase();
  const transaction = db.transaction(STORE_NAME, "readonly");
  const request = transaction.objectStore(STORE_NAME).index("ownerUid").getAll(uid);
  const records = await transactionResult(transaction, request);
  return records
    .map(({ blob, ...metadata }) => metadata)
    .sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)));
}

export async function getLocalPdfDocument(uid, documentId) {
  if (!uid || !documentId) throw new Error("PDF資料を特定できません。");
  const db = await openDatabase();
  const transaction = db.transaction(STORE_NAME, "readonly");
  const record = await transactionResult(transaction, transaction.objectStore(STORE_NAME).get(documentId));
  if (!record || record.ownerUid !== uid || !(record.blob instanceof Blob)) {
    throw new Error("この端末にPDF原本が見つかりません。別の端末へは自動同期されません。");
  }
  const { blob, ...metadata } = record;
  return { ...metadata, blob };
}

export async function deleteLocalPdfDocument(uid, documentId) {
  const record = await getLocalPdfDocument(uid, documentId);
  if (record.ownerUid !== uid) throw new Error("このPDF資料を削除する権限がありません。");
  const db = await openDatabase();
  const transaction = db.transaction(STORE_NAME, "readwrite");
  const request = transaction.objectStore(STORE_NAME).delete(documentId);
  await transactionResult(transaction, request);
}

export async function getLocalPdfStorageEstimate() {
  if (!navigator.storage?.estimate) return null;
  try {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate();
    return { usage, quota, available: Math.max(0, quota - usage) };
  } catch {
    return null;
  }
}

export async function requestPersistentLocalStorage() {
  if (!navigator.storage?.persist) return false;
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function getLocalPdfStorageStatus() {
  const [estimate, persisted] = await Promise.all([
    getLocalPdfStorageEstimate(),
    navigator.storage?.persisted ? navigator.storage.persisted().catch(() => false) : Promise.resolve(false)
  ]);
  return { estimate, persisted };
}
