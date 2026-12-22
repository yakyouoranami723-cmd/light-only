import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  where
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, db, requireFirebase } from "./firebase.js";
import { raimeiClub } from "../firebase-config.js";
import { hasLegacyAdminGrant } from "./admin-compat.js";

async function assertClubManager() {
  requireFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("ログイン状態を確認できません。");
  const [memberSnapshot, adminSnapshot, legacyAdmin] = await Promise.all([
    getDoc(doc(db, "clubs", raimeiClub.id, "members", uid)),
    getDoc(doc(db, "system_admins", uid)),
    hasLegacyAdminGrant(uid)
  ]);
  const member = memberSnapshot.exists() ? memberSnapshot.data() : null;
  const admin = adminSnapshot.exists() ? adminSnapshot.data() : null;
  const allowed = legacyAdmin || (admin?.enabled === true && admin?.role === "system_admin");
  const clubRole = member?.status === "active" && ["teacher", "club_admin"].includes(member?.role);
  if (!allowed && !clubRole) throw new Error("部活管理者権限がありません。");
  return uid;
}

export async function listPendingJoinRequests() {
  await assertClubManager();
  const requests = await getDocs(query(
    collection(db, "clubs", raimeiClub.id, "join_requests"),
    where("status", "==", "pending")
  ));
  return requests.docs.map((snapshot) => ({ uid: snapshot.id, ...snapshot.data() }));
}

export async function reviewJoinRequest({ uid, decision, note = "" }) {
  const reviewerUid = await assertClubManager();
  if (!uid || !["approved", "rejected"].includes(decision)) {
    throw new Error("申請IDまたは審査結果が不正です。");
  }

  const requestRef = doc(db, "clubs", raimeiClub.id, "join_requests", uid);
  const memberRef = doc(db, "clubs", raimeiClub.id, "members", uid);

  await runTransaction(db, async (transaction) => {
    const [requestSnapshot, memberSnapshot] = await Promise.all([
      transaction.get(requestRef),
      transaction.get(memberRef)
    ]);
    if (!requestSnapshot.exists() || requestSnapshot.data()?.status !== "pending") {
      throw new Error("この申請は既に処理済みか、存在しません。一覧を更新してください。");
    }
    if (decision === "approved" && memberSnapshot.exists()) {
      throw new Error("既存の所属記録があるため、自動上書きせず停止しました。既存状態を確認してから管理者が対応してください。");
    }

    const request = requestSnapshot.data();
    const now = serverTimestamp();
    transaction.update(requestRef, {
      status: decision,
      reviewedByUid: reviewerUid,
      reviewedAt: now,
      reviewNote: String(note).slice(0, 1000),
      updatedAt: now
    });

    if (decision === "approved") {
      transaction.set(memberRef, {
        uid,
        displayName: String(request.displayName || "").slice(0, 80),
        role: "member",
        status: "active",
        createdByUid: reviewerUid,
        createdAt: now,
        updatedAt: now
      });
    }
  });
}