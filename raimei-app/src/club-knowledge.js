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
import { raimeiClub } from "../firebase-config.js";
import { createClubKnowledgeRecord } from "./club-knowledge-schema.js";

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}

export async function listClubKnowledge() {
  currentUid();
  const q = query(
    collection(db, "clubs", raimeiClub.id, "knowledge"),
    orderBy("updatedAt", "desc"),
    limit(100)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function createClubKnowledge(input) {
  const uid = currentUid();
  const record = createClubKnowledgeRecord({ uid, ...input });
  const ref = await addDoc(collection(db, "clubs", raimeiClub.id, "knowledge"), {
    ...record,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return { id: ref.id, ...record };
}
