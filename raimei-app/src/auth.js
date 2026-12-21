import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { raimeiClub } from "../firebase-config.js";
import { validateDisplayName, validateEmail, validateJoinMessage, validatePassword } from "./validation.js";
import { deriveLegacyAuthEmail, mapLegacyProfileToNewProfile, normalizeLegacyPassphrase } from "./legacy-auth.js";

function requireSignedInUser() {
  requireFirebase();
  if (!auth.currentUser?.uid) throw new Error("ログイン状態を確認できません。");
  return auth.currentUser;
}

export function observeAuth(callback) {
  requireFirebase();
  return onAuthStateChanged(auth, callback);
}

export async function registerAccount({ email, password, displayName }) {
  requireFirebase();
  if (!validateEmail(email)) throw new Error("メールアドレスを確認してください。");
  if (!validatePassword(password)) throw new Error("パスワードは8〜128文字で設定してください。");
  if (!validateDisplayName(displayName)) throw new Error("表示名は1〜80文字で入力してください。");

  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const uid = credential.user.uid;
  await setDoc(doc(db, "users", uid), {
    uid,
    displayName: displayName.trim(),
    schemaVersion: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return credential.user;
}

export async function signInLegacyAccount({ passphrase }) {
  requireFirebase();
  const normalizedPassphrase = normalizeLegacyPassphrase(passphrase);
  const email = await deriveLegacyAuthEmail(normalizedPassphrase);
  const credential = await signInWithEmailAndPassword(auth, email, normalizedPassphrase);

  try {
    // Read the legacy profile only after Firebase Auth has proven possession of
    // the original passphrase-derived account. No legacy profile is overwritten.
    const legacySnapshot = await getDoc(doc(db, "light_users", normalizedPassphrase));
    if (!legacySnapshot.exists()) {
      throw new Error("旧アカウントのプロフィールが見つかりません。既存の記録を変更せず、管理者確認を案内します。");
    }

    const mapped = mapLegacyProfileToNewProfile({
      uid: credential.user.uid,
      legacyProfile: legacySnapshot.data()
    });
    const profileRef = doc(db, "users", credential.user.uid);
    const profileSnapshot = await getDoc(profileRef);

    if (profileSnapshot.exists()) {
      if (profileSnapshot.data()?.uid !== credential.user.uid) {
        throw new Error("新プロフィールのUIDが一致しません。既存データを変更せず停止しました。");
      }
    } else {
      await setDoc(profileRef, {
        ...mapped,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
    return credential.user;
  } catch (error) {
    if (auth.currentUser?.uid === credential.user.uid) {
      await signOut(auth).catch(() => {});
    }
    throw error;
  }
}

export async function signInAccount({ email, password }) {
  requireFirebase();
  if (!validateEmail(email) || !validatePassword(password)) {
    throw new Error("メールアドレスまたはパスワードの形式を確認してください。");
  }
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  await ensureOwnProfile(credential.user.uid);
  return credential.user;
}

export async function ensureOwnProfile(uid, displayName = "") {
  requireSignedInUser();
  if (auth.currentUser.uid !== uid) throw new Error("別のユーザーのプロフィールは操作できません。");
  const profileRef = doc(db, "users", uid);
  const snapshot = await getDoc(profileRef);
  if (snapshot.exists()) return snapshot.data();

  const safeName = String(displayName || auth.currentUser.displayName || "").trim();
  if (!validateDisplayName(safeName)) return null;
  const profile = {
    uid,
    displayName: safeName,
    schemaVersion: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  await setDoc(profileRef, profile);
  return profile;
}

export async function updateOwnDisplayName(displayName) {
  const user = requireSignedInUser();
  if (!validateDisplayName(displayName)) throw new Error("表示名は1〜80文字で入力してください。");
  await updateDoc(doc(db, "users", user.uid), {
    displayName: displayName.trim(),
    updatedAt: serverTimestamp()
  });
}

export async function requestPasswordReset(email) {
  requireFirebase();
  if (!validateEmail(email)) throw new Error("登録メールアドレスを確認してください。");
  await sendPasswordResetEmail(auth, email.trim());
}

export async function submitClubJoinRequest(message = "") {
  const user = requireSignedInUser();
  const profileSnapshot = await getDoc(doc(db, "users", user.uid));
  if (!profileSnapshot.exists()) throw new Error("先にプロフィールを登録してください。");
  if (!validateJoinMessage(message)) throw new Error("申請メッセージは1000文字以内です。");

  const memberRef = doc(db, "clubs", raimeiClub.id, "members", user.uid);
  const memberSnapshot = await getDoc(memberRef);
  if (memberSnapshot.exists() && memberSnapshot.data()?.status === "active") {
    throw new Error("すでに軽音楽部への参加が承認されています。");
  }

  const requestRef = doc(db, "clubs", raimeiClub.id, "join_requests", user.uid);
  const existingRequest = await getDoc(requestRef);
  if (existingRequest.exists() && existingRequest.data()?.status === "pending") {
    return { alreadyPending: true, resubmitted: false };
  }

  if (existingRequest.exists() && existingRequest.data()?.status === "rejected") {
    await updateDoc(requestRef, {
      status: "pending",
      message: String(message),
      updatedAt: serverTimestamp()
    });
    return { alreadyPending: false, resubmitted: true };
  }

  if (existingRequest.exists()) {
    throw new Error("既存の参加申請を確認できました。状態が不明なため、重複申請は行わず先生への確認を案内します。");
  }

  await setDoc(requestRef, {
    userUid: user.uid,
    displayName: String(profileSnapshot.data()?.displayName || "").slice(0, 80),
    status: "pending",
    message: String(message),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return { alreadyPending: false, resubmitted: false };
}

export async function getOwnAccountState() {
  const user = requireSignedInUser();
  const [profileSnapshot, memberSnapshot, adminSnapshot, joinSnapshot] = await Promise.all([
    getDoc(doc(db, "users", user.uid)),
    getDoc(doc(db, "clubs", raimeiClub.id, "members", user.uid)),
    getDoc(doc(db, "system_admins", user.uid)),
    getDoc(doc(db, "clubs", raimeiClub.id, "join_requests", user.uid))
  ]);

  const membership = memberSnapshot.exists() ? memberSnapshot.data() : null;
  const admin = adminSnapshot.exists() ? adminSnapshot.data() : null;
  return {
    uid: user.uid,
    email: user.email || "",
    profile: profileSnapshot.exists() ? profileSnapshot.data() : null,
    membership,
    joinRequest: joinSnapshot.exists() ? joinSnapshot.data() : null,
    isSystemAdmin: admin?.enabled === true && admin?.role === "system_admin",
    isClubManager: membership?.status === "active" && ["teacher", "club_admin"].includes(membership?.role)
  };
}

export async function signOutAccount() {
  requireFirebase();
  await signOut(auth);
}
