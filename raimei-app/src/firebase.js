import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app-check.js";
import {
  firebaseConfig,
  isAppCheckConfigured,
  isFirebaseConfigured
} from "../firebase-config.js";

export const firebaseConfigured = isFirebaseConfigured();
export const firebaseApp = firebaseConfigured ? initializeApp(firebaseConfig) : null;

// App Check is initialized only when a real site key is supplied. A missing
// key does not silently invent a token; if the project enforces App Check,
// Firebase requests will remain unusable until the Web App is registered and
// the matching site key is configured.
export const firebaseAppCheck = firebaseApp && isAppCheckConfigured()
  ? initializeAppCheck(firebaseApp, {
      provider: new ReCaptchaEnterpriseProvider(firebaseConfig.appCheckSiteKey),
      isTokenAutoRefreshEnabled: true
    })
  : null;

export const auth = firebaseApp ? getAuth(firebaseApp) : null;
export const db = firebaseApp ? getFirestore(firebaseApp) : null;

export function requireFirebase() {
  if (!firebaseConfigured || !auth || !db) {
    throw new Error("FirebaseのWebアプリ設定がまだ入力されていません。firebase-config.jsを設定してください。");
  }
  return { auth, db };
}
