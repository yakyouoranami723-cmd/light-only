import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import {
  EXISTING_FIREBASE_PROJECT_ID,
  planExistingProjectSetup
} from "./existing-project-setup-policy.mjs";

const projectId = String(process.env.FIREBASE_PROJECT_ID || "").trim();
const confirmedProjectId = String(process.env.CONFIRM_FIREBASE_PROJECT_ID || "").trim();
const operatorUid = String(process.env.EXISTING_SYSTEM_ADMIN_UID || "").trim();
const clubName = String(process.env.RAIMEI_CLUB_NAME || "軽音楽部").trim();
const apply = process.env.APPLY_EXISTING_PROJECT_SETUP === "APPLY_NONDESTRUCTIVE_EXISTING_PROJECT_SETUP";
if (projectId !== EXISTING_FIREBASE_PROJECT_ID || confirmedProjectId !== EXISTING_FIREBASE_PROJECT_ID) {
  throw new Error("既存Firebase Project ID light-65413 の二重確認に失敗しました。初期化前に停止しました。");
}
if (!operatorUid || operatorUid.length < 10) {
  throw new Error("EXISTING_SYSTEM_ADMIN_UIDに既存System AdminのAuth UIDを指定してください。");
}

const app = initializeApp({ projectId, credential: applicationDefault() },
  "raimei-existing-project-prepare-" + projectId);
const auth = getAuth(app);
const db = getFirestore(app);
const operator = await auth.getUser(operatorUid);
if (operator.disabled) throw new Error("実行者のAuthアカウントが無効です。");

const configRef = db.doc("system/config");
const schemaRef = db.doc("system/schema");
const clubRef = db.doc("clubs/light-music-club");
const legacyAdminSnapshot = await db.doc("light_admins/" + operatorUid).get();
const operatorGrant = legacyAdminSnapshot.exists ? legacyAdminSnapshot.data() : null;

function makePlan(config, schema, club) {
  return planExistingProjectSetup({
    projectId, confirmedProjectId, operatorGrant,
    systemConfig: config, schema, club, clubName
  });
}
const existing = await Promise.all([configRef.get(), schemaRef.get(), clubRef.get()]);
const plan = makePlan(
  existing[0].exists ? existing[0].data() : null,
  existing[1].exists ? existing[1].data() : null,
  existing[2].exists ? existing[2].data() : null
);
console.log("対象Firebase: light-65413");
console.log("作成予定: " + (plan.createPaths.length ? plan.createPaths.join(", ") : "なし"));
console.log("既存のまま保持: " + (plan.existingPathsLeftUntouched.length ? plan.existingPathsLeftUntouched.join(", ") : "なし"));

if (!apply) {
  console.log("DRY RUN: Firestoreへの書き込みは行っていません。");
  console.log("適用には APPLY_EXISTING_PROJECT_SETUP=APPLY_NONDESTRUCTIVE_EXISTING_PROJECT_SETUP が必要です。");
} else {
  await db.runTransaction(async (transaction) => {
    const [configSnapshot, schemaSnapshot, clubSnapshot] = await Promise.all([
      transaction.get(configRef), transaction.get(schemaRef), transaction.get(clubRef)
    ]);
    const currentPlan = makePlan(
      configSnapshot.exists ? configSnapshot.data() : null,
      schemaSnapshot.exists ? schemaSnapshot.data() : null,
      clubSnapshot.exists ? clubSnapshot.data() : null
    );
    if (!currentPlan.createPaths.length) return;
    const now = FieldValue.serverTimestamp();
    if (currentPlan.createPaths.includes("system/config")) transaction.create(configRef, {
      schemaVersion: 1, assistantModeDefault: "auto", assistantModes: ["auto", "oto"],
      paidPlanAutoUpgrade: false, modelApiKeysInFirestore: false,
      attachmentsEnabled: false, relatedMemoryScopeEnabled: false,
      createdAt: now, updatedAt: now
    });
    if (currentPlan.createPaths.includes("system/schema")) transaction.create(schemaRef, {
      schemaVersion: 1, manifestPath: "schema/manifest.json",
      initializedAt: now, projectId: "light-65413"
    });
    if (currentPlan.createPaths.includes("clubs/light-music-club")) transaction.create(clubRef, {
      clubId: "light-music-club", name: clubName, status: "active",
      bandFormationWindow: "closed", createdByUid: operatorUid,
      createdAt: now, updatedAt: now, schemaVersion: 1
    });
  });
  console.log("不足文書のみcreate-onlyで作成しました。既存文書の更新・削除・移行は行っていません。");
}
