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
import { raimeiClub } from "../firebase-config.js";
import { createTroubleRecord, validateTroubleStatuses } from "./trouble-schema.js";

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}

function troubleCollection(bandId) {
  return collection(db, "clubs", raimeiClub.id, "bands", bandId, "troubles");
}

function troubleRef(bandId, troubleId) {
  return doc(db, "clubs", raimeiClub.id, "bands", bandId, "troubles", troubleId);
}

export async function listBandTroubles(bandId) {
  currentUid();
  const q = query(troubleCollection(bandId), orderBy("createdAt", "desc"), limit(100));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function listBandTroubleUpdates(bandId, troubleId) {
  currentUid();
  const q = query(
    collection(troubleRef(bandId, troubleId), "updates"),
    orderBy("createdAt", "asc"),
    limit(100)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function reportBandTrouble(bandId, input) {
  const uid = currentUid();
  const record = createTroubleRecord({ uid, ...input });
  const parentRef = doc(troubleCollection(bandId));
  const updateRef = doc(collection(parentRef, "updates"));
  const batch = writeBatch(db);
  const now = serverTimestamp();

  batch.set(parentRef, {
    ...record,
    updatedByUid: uid,
    initialUpdateId: updateRef.id,
    lastUpdateId: updateRef.id,
    createdAt: now,
    updatedAt: now
  });
  batch.set(updateRef, {
    action: "reported",
    actorUid: uid,
    createdByUid: uid,
    previousFieldStatus: null,
    fieldStatus: "open",
    previousInvestigationStatus: null,
    investigationStatus: "not_started",
    note: record.description.slice(0, 1000),
    createdAt: now
  });
  await batch.commit();
  return { id: parentRef.id, ...record };
}

export async function updateBandTroubleStatuses(bandId, troubleId, fieldStatus, investigationStatus, note = "") {
  const uid = currentUid();
  if (!validateTroubleStatuses(fieldStatus, investigationStatus)) throw new Error("トラブル状態が不正です。");
  const safeNote = String(note || "").trim();
  if (safeNote.length > 1000) throw new Error("対応メモは1000文字以内です。");

  const parentRef = troubleRef(bandId, troubleId);
  const parentSnapshot = await getDoc(parentRef);
  if (!parentSnapshot.exists()) throw new Error("トラブル記録が見つかりません。");
  const previous = parentSnapshot.data();
  if (previous.fieldStatus === fieldStatus &&
      previous.investigationStatus === investigationStatus &&
      !safeNote) return { unchanged: true };

  const updateRef = doc(collection(parentRef, "updates"));
  const batch = writeBatch(db);
  const now = serverTimestamp();
  batch.update(parentRef, {
    fieldStatus,
    investigationStatus,
    updatedByUid: uid,
    lastUpdateId: updateRef.id,
    updatedAt: now
  });
  batch.set(updateRef, {
    action: "status_change",
    actorUid: uid,
    createdByUid: uid,
    previousFieldStatus: previous.fieldStatus,
    fieldStatus,
    previousInvestigationStatus: previous.investigationStatus,
    investigationStatus,
    note: safeNote,
    createdAt: now
  });
  await batch.commit();
  return { updateId: updateRef.id };
}
