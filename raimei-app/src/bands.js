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
  updateDoc
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { raimeiClub } from "../firebase-config.js";
import { createBandRequestRecord, isBandFormationWindow } from "./band-schema.js";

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
  if (!(admin?.uid === uid && admin?.enabled === true && admin?.role === "system_admin") &&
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

export async function getCurrentBandFormationWindow() {
  currentUid();
  const snapshot = await getDoc(doc(db, "clubs", raimeiClub.id));
  if (!snapshot.exists()) return "closed";
  const value = snapshot.data()?.bandFormationWindow;
  return isBandFormationWindow(value) ? value : "closed";
}

export async function submitBandRequest(input) {
  const uid = currentUid();
  const clubSnapshot = await getDoc(doc(db, "clubs", raimeiClub.id));
  const formationWindow = clubSnapshot.exists()
    ? clubSnapshot.data()?.bandFormationWindow
    : "closed";
  if (!isBandFormationWindow(formationWindow)) {
    throw new Error("現在はバンド結成申請の受付期間外です。先生が受付期間を開くまでお待ちください。");
  }
  const record = createBandRequestRecord({ uid, ...input, formationWindow });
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
  const clubRef = doc(db, "clubs", raimeiClub.id);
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
      const clubSnapshot = await transaction.get(clubRef);
      const activeWindow = clubSnapshot.exists() ? clubSnapshot.data()?.bandFormationWindow : "closed";
      if (!isBandFormationWindow(activeWindow) || request.formationWindow !== activeWindow) {
        throw new Error("申請時の結成期間と現在の受付期間が異なります。期間を確認し、必要なら再申請してください。");
      }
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
        masterElectionStatus: "pending_policy",
        formationWindow: request.formationWindow,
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
  const [membership, clubMember, admin] = await Promise.all([
    getDoc(doc(db, "clubs", raimeiClub.id, "bands", bandId, "members", uid)),
    getDoc(doc(db, "clubs", raimeiClub.id, "members", uid)),
    getDoc(doc(db, "system_admins", uid))
  ]);
  const bandRole = membership.exists() ? membership.data() : null;
  const clubRole = clubMember.exists() ? clubMember.data() : null;
  const systemRole = admin.exists() ? admin.data() : null;
  if (!(systemRole?.uid === uid && systemRole?.enabled === true && systemRole?.role === "system_admin") &&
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
    const band = bandSnapshot.data();
    if (decision === "approved" &&
        (band.masterElectionStatus !== "elected" ||
         typeof band.masterUid !== "string" || !band.masterUid.trim())) {
      throw new Error("初代バンマスの決定が完了するまで、バンド加入の承認はできません。");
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
