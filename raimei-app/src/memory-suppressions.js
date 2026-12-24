import {
  addDoc, collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, updateDoc
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { createMemorySuppressionRecord, isSafeFirestoreDocumentId } from "./memory-suppression-schema.js";

export const MAX_OWN_MEMORY_SUPPRESSIONS = 1000;

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}
function memoriesCollection(uid) {
  return collection(db, "users", uid, "memories");
}
function suppressionsCollection(uid) {
  return collection(db, "users", uid, "memory_suppressions");
}
function isOwnedPrivateMemory(data, uid) {
  if (!data || data.ownerUid !== uid) return false;
  const version = data.schemaVersion ?? 1;
  if (version === 1) return true;
  return version === 2 && data.scopeType === "personal" && data.scopeId === uid &&
    data.privacy === "private" && data.classificationStatus === "classified";
}

export async function listOwnMemorySuppressions() {
  const uid = currentUid();
  const snapshot = await getDocs(query(
    suppressionsCollection(uid), orderBy("updatedAt", "desc"),
    limit(MAX_OWN_MEMORY_SUPPRESSIONS + 1)
  ));
  if (snapshot.size > MAX_OWN_MEMORY_SUPPRESSIONS) {
    throw new Error("参照抑制の記録が上限を超えています。安全のため一覧を省略しました。");
  }
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function suppressOwnMemory(memoryId) {
  const uid = currentUid();
  if (!isSafeFirestoreDocumentId(memoryId)) throw new Error("対象の記憶IDが不正です。");
  const memorySnapshot = await getDoc(doc(memoriesCollection(uid), memoryId));
  if (!memorySnapshot.exists() || !isOwnedPrivateMemory(memorySnapshot.data(), uid)) {
    throw new Error("本人の個人記憶として確認できないため、参照抑制を作成できません。");
  }
  const targetSchemaVersion = memorySnapshot.data().schemaVersion === 2 ? 2 : 1;
  const existingSuppressions = await listOwnMemorySuppressions();
  const active = existingSuppressions.find((item) =>
    item.targetMemoryId === memoryId && item.status === "active"
  );
  if (active) return active;
  if (existingSuppressions.length >= MAX_OWN_MEMORY_SUPPRESSIONS) {
    throw new Error("参照抑制の履歴が上限1000件に達しています。既存の記録を保持するため、新しい抑制を追加できません。");
  }
  const record = createMemorySuppressionRecord({ uid, targetMemoryId: memoryId, targetSchemaVersion });
  const ref = await addDoc(suppressionsCollection(uid), {
    ...record, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  return { id: ref.id, ...record };
}

export async function restoreOwnMemorySuppression(suppressionId) {
  const uid = currentUid();
  if (!isSafeFirestoreDocumentId(suppressionId)) throw new Error("抑制記録IDが不正です。");
  const suppressionRef = doc(suppressionsCollection(uid), suppressionId);
  const suppressionSnapshot = await getDoc(suppressionRef);
  if (!suppressionSnapshot.exists()) throw new Error("抑制記録が見つかりません。");
  const suppression = suppressionSnapshot.data();
  if (suppression.ownerUid !== uid) throw new Error("本人の抑制記録ではありません。");
  createMemorySuppressionRecord({
    uid,
    targetMemoryId: suppression.targetMemoryId,
    targetSchemaVersion: suppression.targetSchemaVersion,
    reasonCode: suppression.reasonCode,
    status: suppression.status
  });
  if (suppression.schemaVersion !== 1) throw new Error("抑制記録の形式が不正です。");
  if (suppression.status === "restored") return { id: suppressionId, ...suppression };
  if (suppression.status !== "active") throw new Error("抑制状態が不正です。");
  // Keep an orphaned tombstone active until the exact memory record returns.
  const memorySnapshot = await getDoc(doc(memoriesCollection(uid), suppression.targetMemoryId));
  if (!memorySnapshot.exists() || !isOwnedPrivateMemory(memorySnapshot.data(), uid)) {
    throw new Error("対象の記憶が現在ありません。記憶を正しく復元してから抑制を解除してください。");
  }
  const targetVersion = memorySnapshot.data().schemaVersion === 2 ? 2 : 1;
  if (targetVersion !== suppression.targetSchemaVersion) {
    throw new Error("対象の記憶形式が一致しないため、誤復元防止のため解除を停止しました。");
  }
  await updateDoc(suppressionRef, {
    status: "restored", restoredAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  return { id: suppressionId, ...suppression, status: "restored" };
}
