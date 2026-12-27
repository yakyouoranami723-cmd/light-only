import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import {
  conversationPath,
  createConversationRecord,
  createMessageRecord,
  messagesPath,
  normalizeConversationTitle,
  validateConversationMode
} from "./conversation-schema.js";

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}

function conversationRef(uid, conversationId) {
  return doc(db, ...conversationPath(uid, conversationId));
}

export async function createConversation({ mode = "auto", title = "新しい会話" } = {}) {
  const uid = currentUid();
  const record = createConversationRecord({ uid, mode, title });
  const ref = await addDoc(collection(db, "users", uid, "conversations"), {
    ...record,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return { id: ref.id, ...record };
}

export async function listConversations() {
  const uid = currentUid();
  const q = query(
    collection(db, "users", uid, "conversations"),
    orderBy("updatedAt", "desc"),
    limit(50)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function getConversation(conversationId) {
  const uid = currentUid();
  const snapshot = await getDoc(conversationRef(uid, conversationId));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
}

export async function updateConversationMode(conversationId, mode) {
  const uid = currentUid();
  if (!validateConversationMode(mode)) throw new Error("応答モードが不正です。");
  await updateDoc(conversationRef(uid, conversationId), {
    mode,
    updatedAt: serverTimestamp()
  });
}

export async function renameConversation(conversationId, title) {
  const uid = currentUid();
  await updateDoc(conversationRef(uid, conversationId), {
    title: normalizeConversationTitle(title),
    updatedAt: serverTimestamp()
  });
}

export async function archiveConversation(conversationId) {
  const uid = currentUid();
  const ref = conversationRef(uid, conversationId);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) throw new Error("会話が見つかりません。");
  if (snapshot.data().status === "archived") return;
  await updateDoc(ref, {
    status: "archived",
    updatedAt: serverTimestamp()
  });
}

export async function listMessages(conversationId) {
  const uid = currentUid();
  const q = query(
    collection(db, ...messagesPath(uid, conversationId)),
    orderBy("createdAt", "desc"),
    limit(200)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() })).reverse();
}

export async function appendUserMessage(conversationId, text) {
  const uid = currentUid();
  const record = createMessageRecord({ role: "user", text });
  const parent = conversationRef(uid, conversationId);
  const parentSnapshot = await getDoc(parent);
  if (!parentSnapshot.exists()) throw new Error("会話が見つかりません。");
  if (parentSnapshot.data().status !== "active") throw new Error("この会話はアーカイブ済みです。");
  const messageRef = doc(collection(db, ...messagesPath(uid, conversationId)));
  const nextTitle = parentSnapshot.data().title === "新しい会話"
    ? normalizeConversationTitle(text)
    : parentSnapshot.data().title;
  const batch = writeBatch(db);
  batch.set(messageRef, {
    ...record,
    createdAt: serverTimestamp()
  });
  batch.update(parent, {
    title: nextTitle,
    updatedAt: serverTimestamp()
  });
  await batch.commit();
  return { id: messageRef.id, ...record, title: nextTitle };
}
