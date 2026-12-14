import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  writeBatch
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { BACKUP_FORMAT, BACKUP_VERSION, BACKUP_CIPHER, BACKUP_KDF, BACKUP_ITERATIONS } from "./backup-crypto.js";

export const BACKUP_VAULT_CHUNK_LENGTH = 300000;
export const BACKUP_VAULT_MAX_CHUNKS = 40;
export const BACKUP_VAULT_MAX_BYTES = 12 * 1024 * 1024;

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}

function backupsCollection(uid) {
  return collection(db, "users", uid, "backups");
}

function backupRef(uid, backupId) {
  return doc(db, "users", uid, "backups", backupId);
}

export async function saveEncryptedBackupToVault(envelope) {
  const uid = currentUid();
  const serialized = JSON.stringify(envelope);
  const bytes = new TextEncoder().encode(serialized);
  if (bytes.length > BACKUP_VAULT_MAX_BYTES) {
    throw new Error("暗号化バックアップがFirestore保存上限12MBを超えています。");
  }
  const chunks = [];
  for (let offset = 0; offset < serialized.length; offset += BACKUP_VAULT_CHUNK_LENGTH) {
    chunks.push(serialized.slice(offset, offset + BACKUP_VAULT_CHUNK_LENGTH));
  }
  if (!chunks.length || chunks.length > BACKUP_VAULT_MAX_CHUNKS) {
    throw new Error("暗号化バックアップの分割数が上限を超えています。");
  }

  const parentRef = doc(backupsCollection(uid));
  const batch = writeBatch(db);
  const now = serverTimestamp();
  batch.set(parentRef, {
    ownerUid: uid,
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    cipher: BACKUP_CIPHER,
    kdf: BACKUP_KDF,
    iterations: BACKUP_ITERATIONS,
    encryptedBytes: bytes.length,
    chunkCount: chunks.length,
    status: "ready",
    createdAt: now
  });
  chunks.forEach((data, index) => {
    batch.set(doc(collection(parentRef, "chunks"), String(index).padStart(3, "0")), {
      ownerUid: uid,
      index,
      data,
      createdAt: now
    });
  });
  await batch.commit();
  return { id: parentRef.id, encryptedBytes: bytes.length, chunkCount: chunks.length };
}

export async function listEncryptedBackups() {
  const uid = currentUid();
  const snapshot = await getDocs(query(backupsCollection(uid), orderBy("createdAt", "desc"), limit(30)));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function readEncryptedBackupFromVault(backupId) {
  const uid = currentUid();
  const parent = await getDoc(backupRef(uid, backupId));
  if (!parent.exists() || parent.data().ownerUid !== uid || parent.data().status !== "ready") {
    throw new Error("バックアップが見つからないか、読み込めません。");
  }
  const data = parent.data();
  const snapshot = await getDocs(query(
    collection(backupRef(uid, backupId), "chunks"),
    orderBy("index", "asc"),
    limit(BACKUP_VAULT_MAX_CHUNKS + 1)
  ));
  if (snapshot.size !== data.chunkCount || snapshot.size > BACKUP_VAULT_MAX_CHUNKS) {
    throw new Error("バックアップの分割データが不足しています。");
  }
  const parts = snapshot.docs.map((item, index) => {
    const chunk = item.data();
    if (chunk.ownerUid !== uid || chunk.index !== index || typeof chunk.data !== "string") {
      throw new Error("バックアップの分割データが破損しています。");
    }
    return chunk.data;
  });
  const serialized = parts.join("");
  if (new TextEncoder().encode(serialized).length !== data.encryptedBytes) {
    throw new Error("バックアップのサイズ情報が一致しません。");
  }
  let envelope;
  try {
    envelope = JSON.parse(serialized);
  } catch {
    throw new Error("バックアップのJSON形式が壊れています。");
  }
  if (envelope.format !== data.format || envelope.version !== data.version ||
      envelope.cipher !== data.cipher || envelope.kdf !== data.kdf ||
      envelope.iterations !== data.iterations) {
    throw new Error("バックアップの暗号ヘッダーが一致しません。");
  }
  return envelope;
}

export async function deleteEncryptedBackupFromVault(backupId) {
  const uid = currentUid();
  const parent = backupRef(uid, backupId);
  const snapshot = await getDocs(query(
    collection(parent, "chunks"),
    limit(BACKUP_VAULT_MAX_CHUNKS)
  ));
  const batch = writeBatch(db);
  for (const item of snapshot.docs) batch.delete(item.ref);
  batch.delete(parent);
  await batch.commit();
}
