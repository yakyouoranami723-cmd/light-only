import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { validateClubManagerGrant } from "./club-manager-provision-policy.mjs";

const grant = validateClubManagerGrant({
  projectId: process.env.RAIMEI_FIREBASE_PROJECT_ID,
  confirmedProjectId: process.env.CONFIRM_RAIMEI_FIREBASE_PROJECT_ID,
  systemAdminUid: process.env.RAIMEI_SYSTEM_ADMIN_UID,
  targetUid: process.env.RAIMEI_TARGET_UID,
  role: process.env.RAIMEI_MANAGER_ROLE || "teacher",
  clubId: process.env.RAIMEI_CLUB_ID || "light-music-club"
});
const app = initializeApp({
  projectId: grant.projectId, credential: applicationDefault()
}, "raimei-grant-manager-" + grant.projectId);
const auth = getAuth(app);
const db = getFirestore(app);
const [adminAuthUser, targetAuthUser] = await Promise.all([
  auth.getUser(grant.systemAdminUid), auth.getUser(grant.targetUid)
]);
if (adminAuthUser.disabled || targetAuthUser.disabled) {
  throw new Error("System Adminまたは付与対象の既存Authアカウントが無効です。");
}

const adminRef = db.doc("system_admins/" + grant.systemAdminUid);
const legacyAdminRef = db.doc("light_admins/" + grant.systemAdminUid);
const clubRef = db.doc("clubs/" + grant.clubId);
const memberRef = db.doc("clubs/" + grant.clubId + "/members/" + grant.targetUid);
const auditRef = db.collection("clubs/" + grant.clubId + "/audit_logs").doc();

const result = await db.runTransaction(async (transaction) => {
  const [adminSnapshot, legacySnapshot, clubSnapshot, memberSnapshot] = await Promise.all([
    transaction.get(adminRef), transaction.get(legacyAdminRef),
    transaction.get(clubRef), transaction.get(memberRef)
  ]);
  const admin = adminSnapshot.exists ? adminSnapshot.data() : null;
  const legacy = legacySnapshot.exists ? legacySnapshot.data() : null;
  const validNewAdmin = admin?.uid === grant.systemAdminUid &&
    admin?.enabled === true && admin?.role === "system_admin";
  const validLegacyAdmin = legacy?.enabled === true &&
    ["system_admin", "developer"].includes(legacy?.role);
  if ((legacy?.enabled === true && legacy?.role === "teacher") ||
      (!validNewAdmin && !validLegacyAdmin)) {
    throw new Error("実行者が有効なSystem Adminではありません。legacy teacherからの権限付与は禁止です。");
  }
  if (!clubSnapshot.exists || clubSnapshot.data()?.status !== "active") {
    throw new Error("対象のRaimei部活が存在しないか、活動中ではありません。");
  }
  if (memberSnapshot.exists) {
    const existing = memberSnapshot.data();
    if (existing.uid === grant.targetUid && existing.role === grant.role && existing.status === "active") {
      return { alreadyGranted: true };
    }
    throw new Error("付与対象UIDには既存の所属記録があります。上書きせず停止しました。");
  }
  const timestamp = FieldValue.serverTimestamp();
  transaction.create(memberRef, {
    uid: grant.targetUid,
    displayName: String(targetAuthUser.displayName || "").trim().slice(0, 80),
    role: grant.role, status: "active", createdByUid: grant.systemAdminUid,
    provisionedBy: "system_admin_grant_script", createdAt: timestamp, updatedAt: timestamp
  });
  transaction.create(auditRef, {
    actorUid: grant.systemAdminUid, subjectUid: grant.targetUid,
    action: "club_manager_granted", role: grant.role, createdAt: timestamp
  });
  return { alreadyGranted: false };
});
console.log(result.alreadyGranted
  ? "同じ管理ロールが既に有効です。変更は行いません。"
  : "Raimei部活の管理ロールをcreate-onlyで付与しました: " + grant.targetUid + " / " + grant.role);
console.log("Authユーザー、個人プロフィール、旧データは作成・変更していません。");
