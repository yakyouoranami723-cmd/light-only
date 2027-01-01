import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { raimeiClub } from "../firebase-config.js";
import {
  createEquipmentRecord,
  createEquipmentCorrectionProposal,
  normalizeEquipmentCorrectionChanges,
  EQUIPMENT_STATES
} from "./equipment-schema.js";

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}

function equipmentCollection(bandId) {
  return collection(db, "clubs", raimeiClub.id, "bands", bandId, "equipment");
}

function equipmentRef(bandId, equipmentId) {
  return doc(db, "clubs", raimeiClub.id, "bands", bandId, "equipment", equipmentId);
}

function proposalCollection(bandId) {
  return collection(db, "clubs", raimeiClub.id, "bands", bandId, "equipment_proposals");
}

function proposalRef(bandId, proposalId) {
  return doc(db, "clubs", raimeiClub.id, "bands", bandId, "equipment_proposals", proposalId);
}

export async function listBandEquipment(bandId) {
  currentUid();
  const q = query(equipmentCollection(bandId), orderBy("name", "asc"), limit(200));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function createBandEquipment(bandId, input) {
  const uid = currentUid();
  const record = createEquipmentRecord({ uid, ...input });
  const ref = await addDoc(equipmentCollection(bandId), {
    ...record,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return { id: ref.id, ...record };
}

export async function updateBandEquipmentStatus(bandId, equipmentId, status) {
  const uid = currentUid();
  if (!EQUIPMENT_STATES.includes(status)) throw new Error("機材状態が不正です。");
  await updateDoc(equipmentRef(bandId, equipmentId), {
    status,
    updatedByUid: uid,
    updatedAt: serverTimestamp()
  });
}

export async function listBandEquipmentCorrectionProposals(bandId, status = "pending") {
  currentUid();
  const q = query(
    proposalCollection(bandId),
    orderBy("createdAt", "desc"),
    limit(100)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .filter((item) => !status || item.status === status);
}

export async function submitEquipmentCorrectionProposal(bandId, equipmentId, changes, comment = "") {
  const uid = currentUid();
  const record = createEquipmentCorrectionProposal({ uid, equipmentId, changes, comment });
  const target = await getDoc(equipmentRef(bandId, equipmentId));
  if (!target.exists()) throw new Error("対象の機材が見つかりません。");

  const ref = await addDoc(proposalCollection(bandId), {
    ...record,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return { id: ref.id, ...record };
}

export async function reviewEquipmentCorrectionProposal(bandId, proposalId, decision) {
  const uid = currentUid();
  if (!["approved", "rejected"].includes(decision)) {
    throw new Error("審査結果が不正です。");
  }

  const proposalDocument = proposalRef(bandId, proposalId);
  await runTransaction(db, async (transaction) => {
    const proposalSnapshot = await transaction.get(proposalDocument);
    if (!proposalSnapshot.exists() || proposalSnapshot.data()?.status !== "pending") {
      throw new Error("この修正案は既に処理済みか、存在しません。一覧を更新してください。");
    }

    const proposal = proposalSnapshot.data();
    const targetEquipment = equipmentRef(bandId, proposal.equipmentId);
    const equipmentSnapshot = await transaction.get(targetEquipment);
    if (!equipmentSnapshot.exists()) {
      throw new Error("対象の機材が削除されたか、見つかりません。修正案は採用できません。");
    }

    const now = serverTimestamp();
    if (decision === "approved") {
      const changes = normalizeEquipmentCorrectionChanges(proposal.changes);
      const current = equipmentSnapshot.data();
      const effectiveChanges = Object.fromEntries(
        Object.entries(changes).filter(([key, value]) => current[key] !== value)
      );
      if (!Object.keys(effectiveChanges).length) {
        throw new Error("提案内容は現在の機材情報と同じため、採用する変更がありません。");
      }
      transaction.update(targetEquipment, {
        ...effectiveChanges,
        updatedByUid: uid,
        updatedAt: now
      });
    }

    transaction.update(proposalDocument, {
      status: decision,
      reviewedByUid: uid,
      reviewedAt: now,
      updatedAt: now
    });
  });
}
