import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { raimeiClub } from "../firebase-config.js";
import { createBandRequestRecord } from "./band-schema.js";

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}

async function requireClubManager() {
  const uid = currentUid();
  const [memberSnapshot, adminSnapshot] = await Promise.all([
    getDoc(doc(db, "clubs", raimeiClub.id, "members", uid)),
    getDoc(doc(db, "system_admins", uid))
  ]);
  const member = memberSnapshot.exists() ? memberSnapshot.data() : null;
  const admin = adminSnapshot.exists() ? adminSnapshot.data() : null;
  if (!(admin?.enabled === true && admin?.role === "system_admin") &&
      !(member?.status === "active" && ["teacher", "club_admin"].includes(member?.role))) {
    throw new Error("バンド作成申請を審査する権限がありません。");
  }
  return uid;
}

export async function listActiveClubMembers() {
  currentUid();
  const q = query(
    collection(db, "clubs", raimeiClub.id, "members"),
    where("status", "==", "active"),
    limit(200)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ uid: item.id, ...item.data() }));
}

export async function submitBandRequest(input) {
  const uid = currentUid();
  const record = createBandRequestRecord({ uid, ...input });
  const ref = await addDoc(collection(db, "clubs", raimeiClub.id, "band_requests"), {
    ...record,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return { id: ref.id, ...record };
}

export async function listMyBandRequests() {
  const uid = currentUid();
  const q = query(
    collection(db, "clubs", raimeiClub.id, "band_requests"),
    where("requestedByUid", "==", uid),
    limit(50)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function listPendingBandRequests() {
  await requireClubManager();
  const q = query(
    collection(db, "clubs", raimeiClub.id, "band_requests"),
    where("status", "==", "pending"),
    limit(100)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function reviewBandRequest({ requestId, decision }) {
  const reviewerUid = await requireClubManager();
  if (!requestId || !["approved", "rejected"].includes(decision)) throw new Error("審査内容が不正です。");
  const requestRef = doc(db, "clubs", raimeiClub.id, "band_requests", requestId);
  const requestSnapshot = await getDoc(requestRef);
  if (!requestSnapshot.exists() || requestSnapshot.data().status !== "pending") {
    throw new Error("申請は既に処理済みです。一覧を更新してください。");
  }
  const request = requestSnapshot.data();
  const batch = writeBatch(db);
  const now = serverTimestamp();
  let bandId = "";
  if (decision === "approved") {
    const proposed = Array.isArray(request.proposedMemberUids) ? request.proposedMemberUids : [];
    const members = await Promise.all(proposed.map(async (uid) => {
      const snapshot = await getDoc(doc(db, "clubs", raimeiClub.id, "members", uid));
      if (!snapshot.exists() || snapshot.data()?.status !== "active") {
        throw new Error("結成メンバーに未承認/在籍していないアカウントがあります。申請を差し戻してください。");
      }
      return { uid, ...snapshot.data() };
    }));
    const bandRef = doc(collection(db, "clubs", raimeiClub.id, "bands"));
    bandId = bandRef.id;
    batch.set(bandRef, {
      bandId,
      name: request.name,
      description: request.description || "",
      status: "active",
      createdByUid: request.requestedByUid,
      masterUid: null,
      masterElectionStatus: "open",
      createdAt: now,
      updatedAt: now
    });
    for (const member of members) {
      batch.set(doc(db, "clubs", raimeiClub.id, "bands", bandId, "members", member.uid), {
        uid: member.uid,
        displayName: member.displayName || "",
        role: "member",
        status: "active",
        createdByUid: reviewerUid,
        createdAt: now,
        updatedAt: now
      });
    }
  }
  batch.update(requestRef, {
    status: decision,
    reviewedByUid: reviewerUid,
    reviewedAt: now,
    updatedAt: now,
    ...(bandId ? { bandId } : {})
  });
  await batch.commit();
  return { bandId };
}

export async function listBands() {
  currentUid();
  const q = query(
    collection(db, "clubs", raimeiClub.id, "bands"),
    where("status", "==", "active"),
    limit(100)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function getOwnBandMembership(bandId) {
  const uid = currentUid();
  const snapshot = await getDoc(doc(db, "clubs", raimeiClub.id, "bands", bandId, "members", uid));
  return snapshot.exists() ? snapshot.data() : null;
}
