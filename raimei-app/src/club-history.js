import { collection, getDocs, limit, orderBy, query } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db } from "./firebase.js";
import { raimeiClub } from "../firebase-config.js";

export async function listClubHistory() {
  if (!auth.currentUser?.uid) throw new Error("ログインしてください。");
  const snapshot = await getDocs(query(
    collection(db, "clubs", raimeiClub.id, "history"),
    orderBy("occurredAt", "desc"),
    limit(100)
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}
