import {
  addDoc,
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { createMemoryRecord, MEMORY_MAX_RECORDS, assertMemoryCapacity } from "./memory-schema.js";

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}

export async function listOwnMemories() {
  const uid = currentUid();
  const q = query(
    collection(db, "users", uid, "memories"),
    orderBy("updatedAt", "desc"),
    limit(MEMORY_MAX_RECORDS + 1)
  );
  const snapshot = await getDocs(q);
  if (snapshot.size > MEMORY_MAX_RECORDS) {
    throw new Error("個人記憶が上限500件を超えています。安全のため一覧表示を停止しました。");
  }
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function createOwnMemory(input) {
  const uid = currentUid();
  const memoryCollection = collection(db, "users", uid, "memories");
  const existing = await getDocs(query(memoryCollection, limit(MEMORY_MAX_RECORDS + 1)));
  assertMemoryCapacity(existing.size);
  const record = createMemoryRecord({ uid, ...input });
  const ref = await addDoc(memoryCollection, {
    ...record,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return { id: ref.id, ...record };
}
