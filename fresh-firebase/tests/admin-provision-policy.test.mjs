import test from "node:test";
import assert from "node:assert/strict";
import {
  EXISTING_PROJECT_ID,
  INITIAL_CLUB_ID,
  planExistingProjectProvision
} from "../scripts/existing-project-provision-policy.mjs";

const serverTimestamp = Object.freeze({ sentinel: "serverTimestamp" });
const adminUid = "legacy-admin-uid-123";
const teacherUid = "initial-teacher-uid-123";

function args(overrides = {}) {
  return {
    projectId: EXISTING_PROJECT_ID,
    confirmProjectId: EXISTING_PROJECT_ID,
    adminUid,
    teacherUid,
    adminAuthUser: {
      uid: adminUid, disabled: false,
      providerData: [{ providerId: "password" }]
    },
    teacherAuthUser: {
      uid: teacherUid, disabled: false,
      providerData: [{ providerId: "password" }]
    },
    legacyAdminDoc: { enabled: true },
    systemAdminDoc: null,
    clubDoc: null,
    teacherProfileDoc: { uid: teacherUid, displayName: "初期担当者" },
    teacherMembershipDoc: null,
    serverTimestamp,
    ...overrides
  };
}

test("the plan creates only the initial system admin, club and teacher membership", () => {
  const plan = planExistingProjectProvision(args());
  assert.deepEqual(plan.writes.map((write) => write.path), [
    "system_admins/" + adminUid,
    "clubs/" + INITIAL_CLUB_ID,
    "clubs/" + INITIAL_CLUB_ID + "/members/" + teacherUid
  ]);
  assert.equal(plan.writes[0].data.role, "system_admin");
  assert.equal(plan.writes[1].data.status, "active");
  assert.equal(plan.writes[2].data.role, "teacher");
  assert.ok(plan.writes.every((write) => write.data.createdAt === serverTimestamp));
});

test("a repeated run is a no-op when all existing records already match", () => {
  const plan = planExistingProjectProvision(args({
    systemAdminDoc: { uid: adminUid, role: "system_admin", enabled: true },
    clubDoc: { clubId: INITIAL_CLUB_ID, status: "active", name: "Existing club name is preserved" },
    teacherMembershipDoc: { uid: teacherUid, role: "teacher", status: "active" },
    legacyAdminDoc: null
  }));
  assert.equal(plan.alreadyProvisioned, true);
  assert.deepEqual(plan.writes, []);
});

test("an enabled legacy admin is required before creating the first system admin", () => {
  assert.throws(() => planExistingProjectProvision(args({
    legacyAdminDoc: { enabled: false }
  })), /INITIAL_ADMIN_MUST_HAVE_EXISTING_ENABLED_LEGACY_ADMIN_GRANT/);
});

test("the script refuses a project ID other than the exact existing project", () => {
  assert.throws(() => planExistingProjectProvision(args({
    projectId: "other-project",
    confirmProjectId: "other-project"
  })), /EXISTING_PROJECT_ID_CONFIRMATION_MISMATCH/);
});

test("a pre-existing non-teacher membership is never promoted or overwritten", () => {
  assert.throws(() => planExistingProjectProvision(args({
    clubDoc: { clubId: INITIAL_CLUB_ID, status: "active" },
    teacherMembershipDoc: { uid: teacherUid, role: "member", status: "active" }
  })), /EXISTING_TEACHER_MEMBERSHIP_CONFLICT/);
});

test("a pre-existing inactive club is never reactivated", () => {
  assert.throws(() => planExistingProjectProvision(args({
    clubDoc: { clubId: INITIAL_CLUB_ID, status: "inactive" }
  })), /EXISTING_CLUB_RECORD_CONFLICT_OR_INACTIVE/);
});

test("an existing system-admin record with a different role or disabled flag is rejected", () => {
  assert.throws(() => planExistingProjectProvision(args({
    systemAdminDoc: { uid: adminUid, role: "member", enabled: true }
  })), /EXISTING_SYSTEM_ADMIN_RECORD_CONFLICT/);
});

test("the teacher must already have a valid owner profile", () => {
  assert.throws(() => planExistingProjectProvision(args({
    teacherProfileDoc: null
  })), /TEACHER_PROFILE_MUST_EXIST_WITH_VALID_DISPLAY_NAME/);
});

test("both accounts must be enabled Email/Password users", () => {
  assert.throws(() => planExistingProjectProvision(args({
    teacherAuthUser: { uid: teacherUid, disabled: true, providerData: [] }
  })), /TEACHER_AUTH_USER_MISSING_OR_DISABLED/);
  assert.throws(() => planExistingProjectProvision(args({
    adminAuthUser: { uid: adminUid, disabled: false, providerData: [] }
  })), /ADMIN_MUST_USE_EMAIL_PASSWORD_AUTH/);
});

test("a missing club may be created while an existing active club is preserved", () => {
  const plan = planExistingProjectProvision(args({
    systemAdminDoc: { uid: adminUid, role: "system_admin", enabled: true },
    legacyAdminDoc: null,
    clubDoc: { clubId: INITIAL_CLUB_ID, status: "active", name: "既存の名前" }
  }));
  assert.equal(plan.writes.length, 1);
  assert.equal(plan.writes[0].path, "clubs/" + INITIAL_CLUB_ID + "/members/" + teacherUid);
});
