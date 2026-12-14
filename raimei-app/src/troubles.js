import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { raimeiClub } from "../firebase-config.js";
import { createTroubleRecord, validateTroubleStatuses } from "./trouble-schema.js";

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}

export async function listBandTroubles(bandId) {
  currentUid();
  const q = query(
    collection(db, "clubs", raimeiClub.id, "bands", bandId, "troubles"),
    orderBy("createdAt", "desc"),
    limit(100)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function reportBandTrouble(bandId, input) {
  const uid = currentUid();
  const record = createTroubleRecord({ uid, ...input });
  const ref = await addDoc(collection(db, "clubs", raimeiClub.id, "bands", bandId, "troubles"), {
    ...record,
    updatedByUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return { id: ref.id, ...record };
}

export async function updateBandTroubleStatuses(bandId, troubleId, fieldStatus, investigationStatus) {
  const uid = currentUid();
  if (!validateTroubleStatuses(fieldStatus, investigationStatus)) throw new Error("トラブル状態が不正です。");
  await updateDoc(doc(db, "clubs", raimeiClub.id, "bands", bandId, "troubles", troubleId), {
    fieldStatus,
    investigationStatus,
    updatedByUid: uid,
    updatedAt: serverTimestamp()
  });
}
