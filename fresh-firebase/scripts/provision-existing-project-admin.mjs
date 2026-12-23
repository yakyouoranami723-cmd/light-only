import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import {
  EXISTING_PROJECT_ID,
  INITIAL_CLUB_ID,
  planExistingProjectProvision
} from "./existing-project-provision-policy.mjs";

const projectId = String(process.env.RAIMEI_PROVISION_PROJECT_ID || "").trim();
const confirmedProjectId = String(process.env.CONFIRM_RAIMEI_PROVISION_PROJECT_ID || "").trim();
const adminUid = String(process.env.RAIMEI_INITIAL_ADMIN_UID || "").trim();
const teacherUid = String(process.env.RAIMEI_INITIAL_TEACHER_UID || "").trim();
const applyToken = String(process.env.RAIMEI_PROVISION_APPLY || "").trim();
const APPLY_TOKEN = "APPLY_NONDESTRUCTIVE_PROVISION";

async function main() {
  if (projectId !== EXISTING_PROJECT_ID || confirmedProjectId !== EXISTING_PROJECT_ID) {
    throw new Error("Set both project confirmation values to the exact existing project ID: " + EXISTING_PROJECT_ID);
  }
  if (!adminUid || !teacherUid) {
    throw new Error("Set both RAIMEI_INITIAL_ADMIN_UID and RAIMEI_INITIAL_TEACHER_UID to existing Firebase Auth UIDs.");
  }
  if (applyToken && applyToken !== APPLY_TOKEN) {
    throw new Error("RAIMEI_PROVISION_APPLY must be empty (dry-run) or the exact confirmation token.");
  }

  const app = initializeApp({
    projectId: EXISTING_PROJECT_ID,
    credential: applicationDefault()
  }, "raimei-existing-project-provision-" + EXISTING_PROJECT_ID);

  try {
    const auth = getAuth(app);
    const db = getFirestore(app);
    const [adminAuthUser, teacherAuthUser] = await Promise.all([
      auth.getUser(adminUid),
      auth.getUser(teacherUid)
    ]);

    const systemAdminRef = db.doc("system_admins/" + adminUid);
    const legacyAdminRef = db.doc("light_admins/" + adminUid);
    const clubRef = db.doc("clubs/" + INITIAL_CLUB_ID);
    const teacherProfileRef = db.doc("users/" + teacherUid);
    const teacherMembershipRef = db.doc("clubs/" + INITIAL_CLUB_ID + "/members/" + teacherUid);
    const applying = applyToken === APPLY_TOKEN;

    const summary = await db.runTransaction(async (transaction) => {
      const [systemAdminSnap, legacyAdminSnap, clubSnap, teacherProfileSnap, teacherMembershipSnap] = await Promise.all([
        transaction.get(systemAdminRef),
        transaction.get(legacyAdminRef),
        transaction.get(clubRef),
        transaction.get(teacherProfileRef),
        transaction.get(teacherMembershipRef)
      ]);

      const plan = planExistingProjectProvision({
        projectId,
        confirmProjectId: confirmedProjectId,
        adminUid,
        teacherUid,
        adminAuthUser,
        teacherAuthUser,
        legacyAdminDoc: legacyAdminSnap.exists ? legacyAdminSnap.data() : null,
        systemAdminDoc: systemAdminSnap.exists ? systemAdminSnap.data() : null,
        clubDoc: clubSnap.exists ? clubSnap.data() : null,
        teacherProfileDoc: teacherProfileSnap.exists ? teacherProfileSnap.data() : null,
        teacherMembershipDoc: teacherMembershipSnap.exists ? teacherMembershipSnap.data() : null,
        serverTimestamp: FieldValue.serverTimestamp()
      });

      if (applying) {
        for (const write of plan.writes) {
          transaction.create(db.doc(write.path), write.data);
        }
      }

      return {
        projectId: plan.projectId,
        clubId: plan.clubId,
        alreadyProvisioned: plan.alreadyProvisioned,
        plannedCreatePaths: plan.writes.map((write) => write.path),
        mode: applying ? "apply" : "dry-run"
      };
    });

    if (summary.alreadyProvisioned) {
      process.stdout.write("Already provisioned with matching records. No writes performed.\n");
    } else if (!applying) {
      process.stdout.write("DRY RUN ONLY. No Firestore writes were performed.\n");
    } else {
      process.stdout.write("Provisioning transaction completed. Only the listed missing documents were created.\n");
    }
    process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
    process.stdout.write("No legacy light_* documents were changed. No existing document was updated or deleted.\n");
  } finally {
    await app.delete();
  }
}

main().catch((error) => {
  process.stderr.write("\nPROVISION STOPPED: " + (error instanceof Error ? error.message : String(error)) + "\n");
  process.exitCode = 1;
});
