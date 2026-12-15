import {
  addDoc,
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  doc
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { raimeiClub } from "../firebase-config.js";
import { createEquipmentRecord, EQUIPMENT_STATES } from "./equipment-schema.js";

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}

export async function listBandEquipment(bandId) {
  currentUid();
  const q = query(
    collection(db, "clubs", raimeiClub.id, "bands", bandId, "equipment"),
    orderBy("name", "asc"),
    limit(200)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function createBandEquipment(bandId, input) {
  const uid = currentUid();
  const record = createEquipmentRecord({ uid, ...input });
  const ref = await addDoc(collection(db, "clubs", raimeiClub.id, "bands", bandId, "equipment"), {
    ...record,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return { id: ref.id, ...record };
}

export async function updateBandEquipmentStatus(bandId, equipmentId, status) {
  const uid = currentUid();
  if (!EQUIPMENT_STATES.includes(status)) throw new Error("機材状態が不正です。");
  await updateDoc(doc(db, "clubs", raimeiClub.id, "bands", bandId, "equipment", equipmentId), {
    status,
    updatedByUid: uid,
    updatedAt: serverTimestamp()
  });
}
