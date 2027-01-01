import test from "node:test";
import assert from "node:assert/strict";
import { validateClubManagerGrant } from "../scripts/club-manager-provision-policy.mjs";
const base = {
  projectId: "light-65413", confirmedProjectId: "light-65413",
  systemAdminUid: "system-admin-uid-0001", targetUid: "teacher-uid-0001"
};
test("manager grant accepts the exact existing project and teacher role", () => {
  assert.deepEqual(validateClubManagerGrant(base), {
    projectId: "light-65413", systemAdminUid: "system-admin-uid-0001",
    targetUid: "teacher-uid-0001", role: "teacher", clubId: "light-music-club"
  });
});
test("manager grant refuses wrong projects, mismatched confirmation and self-grant", () => {
  assert.throws(() => validateClubManagerGrant({
    ...base, projectId: "raimei-new-project", confirmedProjectId: "raimei-new-project"
  }), /二重確認/);
  assert.throws(() => validateClubManagerGrant({ ...base, confirmedProjectId: "wrong-project" }), /二重確認/);
  assert.throws(() => validateClubManagerGrant({ ...base, targetUid: base.systemAdminUid }), /UID/);
});
test("manager grant refuses unsupported roles and clubs", () => {
  assert.throws(() => validateClubManagerGrant({ ...base, role: "system_admin" }), /teacherまたはclub_admin/);
  assert.throws(() => validateClubManagerGrant({ ...base, clubId: "another-club" }), /light-music-club/);
});
