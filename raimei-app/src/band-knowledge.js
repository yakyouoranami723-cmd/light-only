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
import { createBandKnowledgeRecord } from "./band-knowledge-schema.js";

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}

export async function listBandKnowledge(bandId) {
  currentUid();
  const q = query(
    collection(db, "clubs", raimeiClub.id, "bands", bandId, "knowledge"),
    orderBy("updatedAt", "desc"),
    limit(100)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function createBandKnowledge(bandId, input) {
  const uid = currentUid();
  const record = createBandKnowledgeRecord({ uid, ...input });
  const ref = await addDoc(collection(db, "clubs", raimeiClub.id, "bands", bandId, "knowledge"), {
    ...record,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return { id: ref.id, ...record };
}
