import {
  collection,
  getDocs,
  limit,
  orderBy,
  query
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { raimeiClub } from "../firebase-config.js";

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}

// Read-only mirror. The teacher-managed Google Sheet remains the source of truth.
// No client-side create/update/delete operation is exposed here.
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
