import {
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

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}

export async function listOwnNotifications() {
  const uid = currentUid();
  const q = query(
    collection(db, "users", uid, "notifications"),
    orderBy("createdAt", "desc"),
    limit(50)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function markNotificationRead(notificationId) {
  const uid = currentUid();
  await updateDoc(doc(db, "users", uid, "notifications", notificationId), {
    isRead: true,
    readAt: serverTimestamp()
  });
}

export async function markNotificationCompleted(notificationId) {
  const uid = currentUid();
  await updateDoc(doc(db, "users", uid, "notifications", notificationId), {
    isCompleted: true,
    completedAt: serverTimestamp()
  });
}
