import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { validateExistingProjectBootstrap } from "./bootstrap-policy.mjs";

const setup = validateExistingProjectBootstrap({
  projectId: process.env.RAIMEI_FIREBASE_PROJECT_ID,
  confirmedProjectId: process.env.CONFIRM_RAIMEI_FIREBASE_PROJECT_ID,
  systemAdminUid: process.env.RAIMEI_SYSTEM_ADMIN_UID
});
const APPLY_TOKEN = "APPLY_NONDESTRUCTIVE_SETUP";
const apply = process.env.RAIMEI_APPLY_EXISTING_SETUP === APPLY_TOKEN;

const app = initializeApp({
  projectId: setup.projectId,
  credential: applicationDefault()
}, "raimei-existing-project-setup");
const auth = getAuth(app);
const db = getFirestore(app);

const authUser = await auth.getUser(setup.systemAdminUid);
if (authUser.disabled) throw new Error("指定されたSystem Admin Authユーザーは無効です。");

const [newAdminSnapshot, legacyAdminSnapshot] = await Promise.all([
  db.doc("system_admins/" + setup.systemAdminUid).get(),
  db.doc("light_admins/" + setup.systemAdminUid).get()
]);
const newAdmin = newAdminSnapshot.exists ? newAdminSnapshot.data() : null;
const legacyAdmin = legacyAdminSnapshot.exists ? legacyAdminSnapshot.data() : null;
const isLegacyTeacher = legacyAdmin?.enabled === true && legacyAdmin?.role === "teacher";
const isNewSystemAdmin = newAdmin?.uid === setup.systemAdminUid &&
  newAdmin?.enabled === true && newAdmin?.role === "system_admin";
const isLegacySystemAdmin = legacyAdmin?.enabled === true &&
  ["system_admin", "developer"].includes(legacyAdmin?.role);
if (isLegacyTeacher || (!isNewSystemAdmin && !isLegacySystemAdmin)) {
  throw new Error("実行者が有効なSystem Adminではありません。legacy teacherの昇格は行いません。");
}

const configRef = db.doc("system/config");
const schemaRef = db.doc("system/schema");
const clubRef = db.doc("clubs/light-music-club");
const [configSnapshot, schemaSnapshot, clubSnapshot] = await Promise.all([
  configRef.get(), schemaRef.get(), clubRef.get()
]);

function validateExisting(name, snapshot, predicate) {
  if (snapshot.exists && !predicate(snapshot.data() || {})) {
    throw new Error(name + "に想定外の既存データがあります。上書きせず停止しました。");
  }
}
const validClub = (data) =>
  (!data.clubId || data.clubId === "light-music-club") &&
  data.status === "active" &&
  (!data.bandFormationWindow ||
    ["closed", "year1_first_half", "year1_second_half", "year2_plus"].includes(data.bandFormationWindow));
validateExisting("system/config", configSnapshot, (data) => data.schemaVersion === 1);
validateExisting("system/schema", schemaSnapshot, (data) =>
  data.schemaVersion === 1 && data.projectId === setup.projectId);
validateExisting("clubs/light-music-club", clubSnapshot, validClub);

const plan = [
  ["system/config", configSnapshot.exists],
  ["system/schema", schemaSnapshot.exists],
  ["clubs/light-music-club", clubSnapshot.exists]
];
console.log("対象Project: " + setup.projectId);
for (const [path, exists] of plan) console.log((exists ? "SKIP existing " : "CREATE only if absent ") + path);
if (!apply) {
  console.log("DRY-RUN ONLY: Firestoreへの書き込みは行っていません。");
  console.log("適用時のみ RAIMEI_APPLY_EXISTING_SETUP=" + APPLY_TOKEN + " を設定して再実行してください。");
} else {
  await db.runTransaction(async (transaction) => {
    const [config, schema, club] = await Promise.all([
      transaction.get(configRef), transaction.get(schemaRef), transaction.get(clubRef)
    ]);
    validateExisting("system/config", config, (data) => data.schemaVersion === 1);
    validateExisting("system/schema", schema, (data) =>
      data.schemaVersion === 1 && data.projectId === setup.projectId);
    validateExisting("clubs/light-music-club", club, validClub);
    const now = FieldValue.serverTimestamp();
    if (!config.exists) transaction.create(configRef, {
      schemaVersion: 1, assistantModeDefault: "auto", assistantModes: ["auto", "oto"],
      paidPlanAutoUpgrade: false, modelApiKeysInFirestore: false,
      attachmentsEnabled: false, relatedMemoryScopeEnabled: false,
      createdAt: now, updatedAt: now
    });
    if (!schema.exists) transaction.create(schemaRef, {
      schemaVersion: 1, manifestPath: "firebase/schema/manifest.json",
      projectId: setup.projectId, initializedAt: now
    });
    if (!club.exists) transaction.create(clubRef, {
      clubId: "light-music-club",
      name: String(process.env.RAIMEI_CLUB_NAME || "軽音楽部").trim().slice(0, 100),
      description: "", status: "active", bandFormationWindow: "closed",
      createdByUid: setup.systemAdminUid, schemaVersion: 1,
      createdAt: now, updatedAt: now
    });
  });
  console.log("不足文書だけをcreate-onlyで作成しました。既存文書/Auth/旧データは変更していません。");
}
