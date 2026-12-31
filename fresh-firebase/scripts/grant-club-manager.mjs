import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { validateClubManagerGrant } from "./club-manager-provision-policy.mjs";

const grant = validateClubManagerGrant({
  projectId: process.env.FRESH_FIREBASE_PROJECT_ID,
  confirmedProjectId: process.env.CONFIRM_FRESH_FIREBASE_PROJECT_ID,
  systemAdminUid: process.env.INITIAL_SYSTEM_ADMIN_UID,
  targetUid: process.env.TARGET_MANAGER_UID,
  role: process.env.MANAGER_ROLE || "teacher",
  clubId: process.env.INITIAL_CLUB_ID || "light-music-club"
});

const app = initializeApp({
  projectId: grant.projectId,
  credential: applicationDefault()
}, "raimei-grant-club-manager-" + grant.projectId);
const auth = getAuth(app);
const db = getFirestore(app);

// Auth accounts are created by the account holder. This script only grants a club role.
const [adminAuthUser, targetAuthUser] = await Promise.all([
  auth.getUser(grant.systemAdminUid),
  auth.getUser(grant.targetUid)
]);
if (adminAuthUser.disabled || targetAuthUser.disabled) {
  throw new Error("System Adminまたは付与対象のAuthアカウントが無効です。");
}
if (!adminAuthUser.providerData.some((provider) => provider.providerId === "password") ||
    !targetAuthUser.providerData.some((provider) => provider.providerId === "password")) {
  throw new Error("両方のアカウントにEmail/Passwordプロバイダーが必要です。");
}

const adminRef = db.doc("system_admins/" + grant.systemAdminUid);
const clubRef = db.doc("clubs/" + grant.clubId);
const memberRef = db.doc("clubs/" + grant.clubId + "/members/" + grant.targetUid);
const auditRef = db.collection("clubs/" + grant.clubId + "/audit_logs").doc();

const result = await db.runTransaction(async (transaction) => {
  const [adminSnapshot, clubSnapshot, memberSnapshot] = await Promise.all([
    transaction.get(adminRef),
    transaction.get(clubRef),
    transaction.get(memberRef)
  ]);
  const admin = adminSnapshot.exists ? adminSnapshot.data() : null;
  const club = clubSnapshot.exists ? clubSnapshot.data() : null;
  if (!admin || admin.uid !== grant.systemAdminUid ||
      admin.enabled !== true || admin.role !== "system_admin") {
    throw new Error("実行者が有効なSystem Adminではありません。");
  }
  if (!club || club.status !== "active") {
    throw new Error("対象の新Raimei部活が存在しないか、活動中ではありません。");
  }

  if (memberSnapshot.exists) {
    const existing = memberSnapshot.data();
    if (existing.uid === grant.targetUid &&
        existing.role === grant.role &&
        existing.status === "active") {
      return { alreadyGranted: true };
    }
    throw new Error("付与対象UIDには既存の所属記録があります。上書きせず停止しました。");
  }

  const timestamp = FieldValue.serverTimestamp();
  transaction.create(memberRef, {
    uid: grant.targetUid,
    displayName: String(targetAuthUser.displayName || "").trim().slice(0, 80),
    role: grant.role,
    status: "active",
    createdByUid: grant.systemAdminUid,
    provisionedBy: "system_admin_grant_script",
    createdAt: timestamp,
    updatedAt: timestamp
  });
  transaction.create(auditRef, {
    actorUid: grant.systemAdminUid,
    subjectUid: grant.targetUid,
    action: "club_manager_granted",
    role: grant.role,
    createdAt: timestamp
  });
  return { alreadyGranted: false };
});

console.log(result.alreadyGranted
  ? "同じ管理ロールが既に有効です。変更は行いません。"
  : "新Raimeiの管理ロールを付与しました: " + grant.targetUid + " / " + grant.role);
console.log("Authユーザー、個人プロフィール、既存データは作成・変更していません。");
