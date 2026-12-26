import test from "node:test";
import assert from "node:assert/strict";
import {
  EXISTING_PROJECT_ID,
  INITIAL_CLUB_ID,
  planExistingProjectProvision
} from "../scripts/existing-project-provision-policy.mjs";

const serverTimestamp = Object.freeze({ sentinel: "serverTimestamp" });
const adminUid = "legacy-admin-uid-123";

function args(overrides = {}) {
  return {
    projectId: EXISTING_PROJECT_ID,
    confirmProjectId: EXISTING_PROJECT_ID,
    adminUid,
    adminAuthUser: {
      uid: adminUid,
      disabled: false,
      providerData: [{ providerId: "password" }]
    },
    legacyAdminDoc: { enabled: true },
    systemAdminDoc: null,
    clubDoc: null,
    serverTimestamp,
    ...overrides
  };
}

test("the plan creates only the normalized system admin and initial club", () => {
  const plan = planExistingProjectProvision(args());
  assert.deepEqual(plan.writes.map((write) => write.path), [
    "system_admins/" + adminUid,
    "clubs/" + INITIAL_CLUB_ID
  ]);
  assert.equal(plan.writes[0].data.role, "system_admin");
  assert.equal(plan.writes[1].data.status, "active");
  assert.ok(plan.writes.every((write) => write.data.createdAt === serverTimestamp));
  assert.ok(plan.writes.every((write) => !write.path.includes("/members/")));
});

test("no teacher Auth account, profile or membership is required", () => {
  const input = args();
  assert.equal(Object.hasOwn(input, "teacherUid"), false);
  assert.equal(Object.hasOwn(input, "teacherAuthUser"), false);
  assert.equal(Object.hasOwn(input, "teacherProfileDoc"), false);
  assert.equal(Object.hasOwn(input, "teacherMembershipDoc"), false);
  assert.doesNotThrow(() => planExistingProjectProvision(input));
});

test("a repeated run is a no-op when both existing records already match", () => {
  const plan = planExistingProjectProvision(args({
    systemAdminDoc: { uid: adminUid, role: "system_admin", enabled: true },
    clubDoc: { clubId: INITIAL_CLUB_ID, status: "active", name: "Existing club name is preserved" },
    legacyAdminDoc: null
  }));
  assert.equal(plan.alreadyProvisioned, true);
  assert.deepEqual(plan.writes, []);
});

test("an enabled legacy admin grant is required before creating the first system admin", () => {
  assert.throws(() => planExistingProjectProvision(args({
    legacyAdminDoc: { enabled: false }
  })), /INITIAL_ADMIN_MUST_HAVE_EXISTING_ENABLED_LEGACY_ADMIN_GRANT/);
});

test("an explicit legacy developer role can be normalized as system admin", () => {
  const plan = planExistingProjectProvision(args({
    legacyAdminDoc: { enabled: true, role: "developer" },
    systemAdminDoc: null
  }));
  assert.equal(plan.writes[0].data.role, "system_admin");
});

test("a legacy teacher cannot keep or normalize a conflicting system admin document", () => {
  assert.throws(() => planExistingProjectProvision(args({
    legacyAdminDoc: { enabled: true, role: "teacher" },
    systemAdminDoc: { uid: adminUid, role: "system_admin", enabled: true }
  })), /LEGACY_TEACHER_CANNOT_HAVE_SYSTEM_ADMIN_RECORD/);
});

test("a legacy teacher account is never promoted to system admin by the optional provisioning script", () => {
  assert.throws(() => planExistingProjectProvision(args({
    legacyAdminDoc: { enabled: true, role: "teacher" },
    systemAdminDoc: null
  })), /INITIAL_ADMIN_MUST_HAVE_EXISTING_ENABLED_LEGACY_ADMIN_GRANT/);
});

test("an already provisioned system admin remains valid without a legacy grant", () => {
  const plan = planExistingProjectProvision(args({
    legacyAdminDoc: null,
    systemAdminDoc: { uid: adminUid, role: "system_admin", enabled: true }
  }));
  assert.deepEqual(plan.writes.map((write) => write.path), ["clubs/" + INITIAL_CLUB_ID]);
});

test("the script refuses a project ID other than the exact existing project", () => {
  assert.throws(() => planExistingProjectProvision(args({
    projectId: "other-project",
    confirmProjectId: "other-project"
  })), /EXISTING_PROJECT_ID_CONFIRMATION_MISMATCH/);
});

test("a pre-existing system-admin record with a different role or disabled flag is rejected", () => {
  assert.throws(() => planExistingProjectProvision(args({
    systemAdminDoc: { uid: adminUid, role: "member", enabled: true }
  })), /EXISTING_SYSTEM_ADMIN_RECORD_CONFLICT/);
});

test("a pre-existing inactive club is never reactivated", () => {
  assert.throws(() => planExistingProjectProvision(args({
    clubDoc: { clubId: INITIAL_CLUB_ID, status: "inactive" }
  })), /EXISTING_CLUB_RECORD_CONFLICT_OR_INACTIVE/);
});

test("an existing active club is preserved and only the missing admin record is created", () => {
  const plan = planExistingProjectProvision(args({
    clubDoc: { clubId: INITIAL_CLUB_ID, status: "active", name: "既存の名前" }
  }));
  assert.equal(plan.writes.length, 1);
  assert.equal(plan.writes[0].path, "system_admins/" + adminUid);
});

test("the initial admin must be an enabled Email/Password Auth user", () => {
  assert.throws(() => planExistingProjectProvision(args({
    adminAuthUser: { uid: adminUid, disabled: true, providerData: [] }
  })), /ADMIN_AUTH_USER_MISSING_OR_DISABLED/);
  assert.throws(() => planExistingProjectProvision(args({
    adminAuthUser: { uid: adminUid, disabled: false, providerData: [] }
  })), /ADMIN_MUST_USE_EMAIL_PASSWORD_AUTH/);
});

test("a valid UID and server timestamp are required", () => {
  assert.throws(() => planExistingProjectProvision(args({ adminUid: "bad uid" })), /INVALID_ADMIN_UID/);
  assert.throws(() => planExistingProjectProvision(args({ serverTimestamp: undefined })), /SERVER_TIMESTAMP_REQUIRED/);
});
