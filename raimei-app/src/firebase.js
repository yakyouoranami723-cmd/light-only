import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseConfig, isFirebaseConfigured } from "../firebase-config.js";

export const firebaseConfigured = isFirebaseConfigured();
export const firebaseApp = firebaseConfigured ? initializeApp(firebaseConfig) : null;
export const auth = firebaseApp ? getAuth(firebaseApp) : null;
export const db = firebaseApp ? getFirestore(firebaseApp) : null;

export function requireFirebase() {
  if (!firebaseConfigured || !auth || !db) {
    throw new Error("新しいFirebaseのWebアプリ設定がまだ入力されていません。firebase-config.jsを設定してください。");
  }
  return { auth, db };
}
