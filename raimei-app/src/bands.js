import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
  updateDoc,
  writeBatch
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { raimeiClub } from "../firebase-config.js";
import { hasLegacyAdminGrant } from "./admin-compat.js";
import { createBandRequestRecord } from "./band-schema.js";

function currentUid() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログインしてください。");
  return uid;
}

async function requireClubManager() {
  const uid = currentUid();
  const [memberSnapshot, adminSnapshot, legacyAdmin] = await Promise.all([
    getDoc(doc(db, "clubs", raimeiClub.id, "members", uid)),
    getDoc(doc(db, "system_admins", uid)),
    hasLegacyAdminGrant(uid)
  ]);
  const member = memberSnapshot.exists() ? memberSnapshot.data() : null;
  const admin = adminSnapshot.exists() ? adminSnapshot.data() : null;
  if (!legacyAdmin && !(admin?.enabled === true && admin?.role === "system_admin") &&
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
  if (!requestId || !["approved", "rejected"].includes(decision)) {
    throw new Error("審査内容が不正です。");
  }

  const requestRef = doc(db, "clubs", raimeiClub.id, "band_requests", requestId);
  // Allocate the document ID before the transaction so retries use the same path.
  const bandRef = decision === "approved"
    ? doc(collection(db, "clubs", raimeiClub.id, "bands"))
    : null;

  return await runTransaction(db, async (transaction) => {
    const requestSnapshot = await transaction.get(requestRef);
    if (!requestSnapshot.exists() || requestSnapshot.data()?.status !== "pending") {
      throw new Error("申請は既に処理済みです。一覧を更新してください。");
    }

    const request = requestSnapshot.data();
    let bandId = "";
    const now = serverTimestamp();

    if (decision === "approved") {
      const proposed = Array.isArray(request.proposedMemberUids) ? request.proposedMemberUids : [];
      if (proposed.length < 1 || proposed.length > 10 || !proposed.includes(request.requestedByUid)) {
        throw new Error("結成メンバーの申請内容が不正です。");
      }

      const memberRefs = proposed.map((uid) => doc(db, "clubs", raimeiClub.id, "members", uid));
      const memberSnapshots = await Promise.all(memberRefs.map((ref) => transaction.get(ref)));
      const members = memberSnapshots.map((snapshot, index) => {
        if (!snapshot.exists() || snapshot.data()?.status !== "active") {
          throw new Error("結成メンバーに未承認/在籍していないアカウントがあります。申請を差し戻してください。");
        }
        return { uid: proposed[index], ...snapshot.data() };
      });

      bandId = bandRef.id;
      transaction.set(bandRef, {
        bandId,
        name: request.name,
        description: request.description || "",
        status: "active",
        createdByUid: request.requestedByUid,
        masterUid: null,
        masterElectionStatus: "open",
        sourceRequestId: requestId,
        createdAt: now,
        updatedAt: now
      });

      for (const member of members) {
        transaction.set(doc(db, "clubs", raimeiClub.id, "bands", bandId, "members", member.uid), {
          uid: member.uid,
          displayName: member.displayName || "",
          role: "member",
          status: "active",
          createdByUid: reviewerUid,
          sourceRequestId: requestId,
          createdAt: now,
          updatedAt: now
        });
      }
    }

    transaction.update(requestRef, {
      status: decision,
      reviewedByUid: reviewerUid,
      reviewedAt: now,
      updatedAt: now,
      ...(bandId ? { bandId } : {})
    });
    return { bandId };
  });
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


async function requireBandManager(bandId) {
  const uid = currentUid();
  const [membership, clubMember, admin, legacyAdmin] = await Promise.all([
    getDoc(doc(db, "clubs", raimeiClub.id, "bands", bandId, "members", uid)),
    getDoc(doc(db, "clubs", raimeiClub.id, "members", uid)),
    getDoc(doc(db, "system_admins", uid)),
    hasLegacyAdminGrant(uid)
  ]);
  const bandRole = membership.exists() ? membership.data() : null;
  const clubRole = clubMember.exists() ? clubMember.data() : null;
  const systemRole = admin.exists() ? admin.data() : null;
  if (!legacyAdmin && !(systemRole?.enabled === true && systemRole?.role === "system_admin") &&
      !(clubRole?.status === "active" && ["teacher", "club_admin"].includes(clubRole?.role)) &&
      !(bandRole?.status === "active" && bandRole?.role === "master")) {
    throw new Error("このバンドを管理する権限がありません。");
  }
  return uid;
}

export async function listBandMembers(bandId) {
  currentUid();
  const q = query(
    collection(db, "clubs", raimeiClub.id, "bands", bandId, "members"),
    where("status", "==", "active"),
    limit(100)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ uid: item.id, ...item.data() }));
}

export async function getOwnBandVote(bandId) {
  const uid = currentUid();
  const snapshot = await getDoc(doc(db, "clubs", raimeiClub.id, "bands", bandId, "bandmaster_votes", uid));
  return snapshot.exists() ? snapshot.data() : null;
}

export async function castBandmasterVote(bandId, candidateUid) {
  const uid = currentUid();
  if (!bandId || !candidateUid) throw new Error("投票先を選択してください。");
  await setDoc(doc(db, "clubs", raimeiClub.id, "bands", bandId, "bandmaster_votes", uid), {
    voterUid: uid,
    candidateUid,
    createdAt: serverTimestamp()
  });
}

export async function listBandVotes(bandId) {
  await requireClubManager();
  const q = query(
    collection(db, "clubs", raimeiClub.id, "bands", bandId, "bandmaster_votes"),
    limit(200)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function finalizeBandmasterElection(bandId) {
  const reviewerUid = await requireClubManager();
  const bandRef = doc(db, "clubs", raimeiClub.id, "bands", bandId);
  const bandSnapshot = await getDoc(bandRef);
  if (!bandSnapshot.exists() || bandSnapshot.data().status !== "active" || bandSnapshot.data().masterUid || bandSnapshot.data().masterElectionStatus !== "open") {
    throw new Error("初代バンマス選出の対象ではありません。");
  }
  const [votes, activeMembers] = await Promise.all([listBandVotes(bandId), listBandMembers(bandId)]);
  const activeUids = new Set(activeMembers.map((member) => member.uid));
  const validVotes = votes.filter((vote) => activeUids.has(vote.id) && activeUids.has(vote.candidateUid));
  if (!validVotes.length) throw new Error("有効な投票がまだありません。");
  const counts = new Map();
  for (const vote of validVotes) counts.set(vote.candidateUid, (counts.get(vote.candidateUid) || 0) + 1);
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (sorted.length > 1 && sorted[0][1] === sorted[1][1]) {
    return { tie: true, topVotes: sorted[0][1] };
  }
  const [candidateUid, voteCount] = sorted[0];
  const candidateRef = doc(db, "clubs", raimeiClub.id, "bands", bandId, "members", candidateUid);
  const candidateSnapshot = await getDoc(candidateRef);
  if (!candidateSnapshot.exists() || candidateSnapshot.data().status !== "active") {
    throw new Error("最多得票者が現在のバンドメンバーではありません。");
  }
  const batch = writeBatch(db);
  batch.update(candidateRef, { role: "master", updatedAt: serverTimestamp() });
  batch.update(bandRef, {
    masterUid: candidateUid,
    masterElectionStatus: "elected",
    updatedAt: serverTimestamp()
  });
  await batch.commit();
  return { tie: false, candidateUid, voteCount, reviewerUid };
}

export async function submitBandJoinRequest(bandId) {
  const uid = currentUid();
  const bandSnapshot = await getDoc(doc(db, "clubs", raimeiClub.id, "bands", bandId));
  if (!bandSnapshot.exists() || bandSnapshot.data().masterElectionStatus !== "elected" || !bandSnapshot.data().masterUid) {
    throw new Error("初代バンマス選出後に加入申請できます。");
  }
  const requestRef = doc(db, "clubs", raimeiClub.id, "bands", bandId, "join_requests", uid);
  const existing = await getDoc(requestRef);
  if (existing.exists()) {
    if (existing.data().status !== "rejected") throw new Error("加入申請は既に処理中または承認済みです。");
    await updateDoc(requestRef, { status: "pending", updatedAt: serverTimestamp() });
    return;
  }
  await setDoc(requestRef, {
    userUid: uid,
    status: "pending",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}

export async function getOwnBandJoinRequest(bandId) {
  const uid = currentUid();
  const snapshot = await getDoc(doc(db, "clubs", raimeiClub.id, "bands", bandId, "join_requests", uid));
  return snapshot.exists() ? snapshot.data() : null;
}

export async function listPendingBandJoinRequests(bandId) {
  await requireBandManager(bandId);
  const q = query(
    collection(db, "clubs", raimeiClub.id, "bands", bandId, "join_requests"),
    where("status", "==", "pending"),
    limit(100)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function reviewBandJoinRequest({ bandId, requestUid, decision }) {
  const reviewerUid = await requireBandManager(bandId);
  if (!requestUid || !["approved", "rejected"].includes(decision)) {
    throw new Error("審査内容が不正です。");
  }

  const requestRef = doc(db, "clubs", raimeiClub.id, "bands", bandId, "join_requests", requestUid);
  const bandRef = doc(db, "clubs", raimeiClub.id, "bands", bandId);
  const clubMemberRef = doc(db, "clubs", raimeiClub.id, "members", requestUid);
  const bandMemberRef = doc(db, "clubs", raimeiClub.id, "bands", bandId, "members", requestUid);

  await runTransaction(db, async (transaction) => {
    const [requestSnapshot, bandSnapshot, clubMemberSnapshot, bandMemberSnapshot] = await Promise.all([
      transaction.get(requestRef),
      transaction.get(bandRef),
      transaction.get(clubMemberRef),
      transaction.get(bandMemberRef)
    ]);
    if (!requestSnapshot.exists() || requestSnapshot.data()?.status !== "pending") {
      throw new Error("加入申請は既に処理済みです。");
    }
    if (!bandSnapshot.exists() || bandSnapshot.data()?.status !== "active") {
      throw new Error("バンドが活動中ではありません。");
    }
    if (!clubMemberSnapshot.exists() || clubMemberSnapshot.data()?.status !== "active") {
      throw new Error("軽音楽部の在籍が確認できません。");
    }
    if (decision === "approved" && bandMemberSnapshot.exists()) {
      throw new Error("既にバンド所属記録があるため、重複登録を停止しました。");
    }

    const now = serverTimestamp();
    if (decision === "approved") {
      transaction.set(bandMemberRef, {
        uid: requestUid,
        displayName: clubMemberSnapshot.data().displayName || "",
        role: "member",
        status: "active",
        createdByUid: reviewerUid,
        createdAt: now,
        updatedAt: now
      });
    }
    transaction.update(requestRef, {
      status: decision,
      reviewedByUid: reviewerUid,
      reviewedAt: now,
      updatedAt: now
    });
  });
}
