import {
  collection, doc, getDoc, getDocs, limit, orderBy, query,
  runTransaction, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import {
  createMemorySuppressionRecord, createMemorySuppressionStateRecord, isSafeFirestoreDocumentId
} from "./memory-suppression-schema.js";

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
function suppressionStateCollection(uid) {
  return collection(db, "users", uid, "memory_suppression_state");
}
function isOwnedPrivateMemory(data, uid) {
  if (!data || data.ownerUid !== uid) return false;
  const version = data.schemaVersion ?? 1;
  if (version === 1) return true;
  return version === 2 && data.scopeType === "personal" && data.scopeId === uid &&
    data.privacy === "private" && data.classificationStatus === "classified";
}
function assertStateIdentity(data, uid, memoryId) {
  if (!data || data.ownerUid !== uid || data.targetMemoryId !== memoryId ||
      data.schemaVersion !== 1 || !["active", "restored"].includes(data.status) ||
      (data.status === "active" && !isSafeFirestoreDocumentId(data.activeSuppressionId)) ||
      (data.status === "restored" && data.activeSuppressionId !== null)) {
    throw new Error("参照抑制の状態記録が不正です。安全のため操作を停止しました。");
  }
}
function isActiveEvent(data, uid, memoryId) {
  return Boolean(data && data.ownerUid === uid && data.targetMemoryId === memoryId &&
    data.schemaVersion === 1 && data.status === "active" &&
    data.reasonCode === "user_request");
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
  if (existingSuppressions.length >= MAX_OWN_MEMORY_SUPPRESSIONS &&
      !existingSuppressions.some((item) => item.targetMemoryId === memoryId && item.status === "active")) {
    throw new Error("参照抑制の履歴が上限1000件に達しています。既存の記録を保持するため、新しい抑制を追加できません。");
  }

  const stateRef = doc(suppressionStateCollection(uid), memoryId);
  const newEventRef = doc(suppressionsCollection(uid));
  const legacyActiveRecords = existingSuppressions.filter((item) =>
    item.targetMemoryId === memoryId && item.status === "active"
  );
  if (legacyActiveRecords.length > 1) {
    throw new Error("同じ記憶に対する有効な参照抑制が複数残っています。誤った状態を選ばないため、解除・再抑制を停止しました。");
  }
  const legacyActive = legacyActiveRecords[0] || null;

  return runTransaction(db, async (transaction) => {
    const stateSnapshot = await transaction.get(stateRef);
    const state = stateSnapshot.exists() ? stateSnapshot.data() : null;
    if (state) assertStateIdentity(state, uid, memoryId);

    if (state?.status === "active") {
      const activeRef = doc(suppressionsCollection(uid), state.activeSuppressionId);
      const activeSnapshot = await transaction.get(activeRef);
      if (activeSnapshot.exists() && isActiveEvent(activeSnapshot.data(), uid, memoryId)) {
        return { id: activeSnapshot.id, ...activeSnapshot.data() };
      }
      throw new Error("参照抑制の状態ポインターが有効なイベントを指していません。整合性を確認できないため、新しい抑制は作成しませんでした。");
    }

    if (legacyActive) {
      const legacyRef = doc(suppressionsCollection(uid), legacyActive.id);
      const legacySnapshot = await transaction.get(legacyRef);
      if (legacySnapshot.exists() && isActiveEvent(legacySnapshot.data(), uid, memoryId)) {
        const pointer = createMemorySuppressionStateRecord({
          uid, targetMemoryId: memoryId, activeSuppressionId: legacySnapshot.id, status: "active"
        });
        if (stateSnapshot.exists()) {
          transaction.update(stateRef, {
            activeSuppressionId: pointer.activeSuppressionId,
            status: "active",
            updatedAt: serverTimestamp()
          });
        } else {
          transaction.set(stateRef, {
            ...pointer, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
          });
        }
        return { id: legacySnapshot.id, ...legacySnapshot.data() };
      }
    }

    const event = createMemorySuppressionRecord({
      uid, targetMemoryId: memoryId, targetSchemaVersion
    });
    const pointer = createMemorySuppressionStateRecord({
      uid, targetMemoryId: memoryId, activeSuppressionId: newEventRef.id, status: "active"
    });
    transaction.set(newEventRef, {
      ...event, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
    if (stateSnapshot.exists()) {
      transaction.update(stateRef, {
        activeSuppressionId: pointer.activeSuppressionId,
        status: "active",
        updatedAt: serverTimestamp()
      });
    } else {
      transaction.set(stateRef, {
        ...pointer, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
    }
    return { id: newEventRef.id, ...event };
  });
}

export async function restoreOwnMemorySuppression(suppressionId) {
  const uid = currentUid();
  if (!isSafeFirestoreDocumentId(suppressionId)) throw new Error("抑制記録IDが不正です。");
  const suppressionRef = doc(suppressionsCollection(uid), suppressionId);
  const initialSnapshot = await getDoc(suppressionRef);
  if (!initialSnapshot.exists()) throw new Error("抑制記録が見つかりません。");
  const initial = initialSnapshot.data();
  if (initial.ownerUid !== uid) throw new Error("本人の抑制記録ではありません。");
  createMemorySuppressionRecord({
    uid,
    targetMemoryId: initial.targetMemoryId,
    targetSchemaVersion: initial.targetSchemaVersion,
    reasonCode: initial.reasonCode,
    status: initial.status
  });
  if (initial.schemaVersion !== 1) throw new Error("抑制記録の形式が不正です。");
  if (initial.status === "restored") return { id: suppressionId, ...initial };
  if (initial.status !== "active") throw new Error("抑制状態が不正です.");

  const memorySnapshot = await getDoc(doc(memoriesCollection(uid), initial.targetMemoryId));
  if (!memorySnapshot.exists() || !isOwnedPrivateMemory(memorySnapshot.data(), uid)) {
    throw new Error("対象の記憶が現在ありません。記憶を正しく復元してから抑制を解除してください。");
  }
  const targetVersion = memorySnapshot.data().schemaVersion === 2 ? 2 : 1;
  if (targetVersion !== initial.targetSchemaVersion) {
    throw new Error("対象の記憶形式が一致しないため、誤復元防止のため解除を停止しました。");
  }

  const stateRef = doc(suppressionStateCollection(uid), initial.targetMemoryId);
  return runTransaction(db, async (transaction) => {
    const [eventSnapshot, stateSnapshot] = await Promise.all([
      transaction.get(suppressionRef), transaction.get(stateRef)
    ]);
    if (!eventSnapshot.exists()) throw new Error("抑制記録が見つかりません。");
    const event = eventSnapshot.data();
    if (event.ownerUid !== uid || event.targetMemoryId !== initial.targetMemoryId) {
      throw new Error("本人の対象記録ではないため、解除を停止しました。");
    }
    createMemorySuppressionRecord({
      uid,
      targetMemoryId: event.targetMemoryId,
      targetSchemaVersion: event.targetSchemaVersion,
      reasonCode: event.reasonCode,
      status: event.status
    });
    if (event.schemaVersion !== 1) throw new Error("抑制記録の形式が不正です。");
    if (event.status === "restored") return { id: suppressionId, ...event };
    if (event.status !== "active") throw new Error("抑制状態が不正です.");

    let state = null;
    if (stateSnapshot.exists()) {
      state = stateSnapshot.data();
      assertStateIdentity(state, uid, initial.targetMemoryId);
    }
    if (state && (state.status !== "active" || state.activeSuppressionId !== suppressionId)) {
      throw new Error("この抑制イベントは現在の有効ポインターと一致しません。履歴を誤って解除しないため、操作を停止しました。");
    }
    transaction.update(suppressionRef, {
      status: "restored", restoredAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
    if (stateSnapshot.exists()) {
      transaction.update(stateRef, {
        status: "restored", activeSuppressionId: null, updatedAt: serverTimestamp()
      });
    } else {
      const restoredPointer = createMemorySuppressionStateRecord({
        uid, targetMemoryId: initial.targetMemoryId, activeSuppressionId: null, status: "restored"
      });
      transaction.set(stateRef, {
        ...restoredPointer, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
    }
    return { id: suppressionId, ...event, status: "restored" };
  });
}
