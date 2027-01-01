import test from "node:test";
import assert from "node:assert/strict";
import { validateClubManagerGrant } from "../scripts/club-manager-provision-policy.mjs";

const base = {
  projectId: "light-65413",
  confirmedProjectId: "light-65413",
  systemAdminUid: "system-admin-uid-0001",
  targetUid: "teacher-uid-0001"
};

test("manager grant accepts the existing project and a teacher role", () => {
  assert.deepEqual(validateClubManagerGrant(base), {
    projectId: "light-65413",
    systemAdminUid: "system-admin-uid-0001",
    targetUid: "teacher-uid-0001",
    role: "teacher",
    clubId: "light-music-club"
  });
});

test("manager grant rejects project mismatch, a non-target project and self-grant", () => {
  assert.throws(() => validateClubManagerGrant({ ...base, projectId: "another-project", confirmedProjectId: "another-project" }), /Project ID/);
  assert.throws(() => validateClubManagerGrant({ ...base, confirmedProjectId: "another-project" }), /Project ID/);
  assert.throws(() => validateClubManagerGrant({ ...base, targetUid: base.systemAdminUid }), /UID/);
});

test("manager grant refuses unsupported roles and malformed club IDs", () => {
  assert.throws(() => validateClubManagerGrant({ ...base, role: "system_admin" }), /teacherまたはclub_admin/);
  assert.throws(() => validateClubManagerGrant({ ...base, clubId: "../old" }), /部活ID/);
});
