import {
  addDoc,
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { raimeiClub } from "../firebase-config.js";
import { createTimetableRecord } from "./timetable-schema.js";

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}

export async function listTimetableEntries() {
  currentUid();
  const q = query(
    collection(db, "clubs", raimeiClub.id, "timetables"),
    orderBy("startAt", "asc"),
    limit(100)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function createTimetableEntry(input) {
  const uid = currentUid();
  const record = createTimetableRecord({ uid, ...input });
  const ref = await addDoc(collection(db, "clubs", raimeiClub.id, "timetables"), {
    ...record,
    startAt: Timestamp.fromDate(record.startAt),
    endAt: Timestamp.fromDate(record.endAt),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return { id: ref.id, ...record };
}
