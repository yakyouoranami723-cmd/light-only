import {
  collection,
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
import {
  BACKUP_VAULT_CHUNK_LENGTH,
  BACKUP_VAULT_MAX_CHUNKS,
  BACKUP_VAULT_MAX_BYTES,
  splitEncryptedBackup,
  joinEncryptedBackupChunks
} from "./backup-vault-schema.js";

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
  const split = splitEncryptedBackup(serialized, uid);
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
    encryptedBytes: split.encryptedBytes,
    chunkCount: split.chunks.length,
    status: "ready",
    createdAt: now
  });
  split.chunks.forEach((chunk) => {
    batch.set(doc(collection(parentRef, "chunks"), String(chunk.index).padStart(3, "0")), {
      ...chunk,
      createdAt: now
    });
  });
  await batch.commit();
  return { id: parentRef.id, encryptedBytes: split.encryptedBytes, chunkCount: split.chunks.length };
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
  const chunks = snapshot.docs.map((item) => item.data());
  return joinEncryptedBackupChunks({
    ownerUid: uid,
    chunks,
    expectedChunkCount: data.chunkCount,
    expectedBytes: data.encryptedBytes,
    format: data.format,
    version: data.version,
    cipher: data.cipher,
    kdf: data.kdf,
    iterations: data.iterations
  });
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
