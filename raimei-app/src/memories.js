import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { createMemoryRecord } from "./memory-schema.js";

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
    limit(100)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function createOwnMemory(input) {
  const uid = currentUid();
  const record = createMemoryRecord({ uid, ...input });
  const ref = await addDoc(collection(db, "users", uid, "memories"), {
    ...record,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return { id: ref.id, ...record };
}

export async function deleteOwnMemory(memoryId) {
  const uid = currentUid();
  if (!memoryId) throw new Error("記憶IDが不足しています。");
  await deleteDoc(doc(db, "users", uid, "memories", memoryId));
}
