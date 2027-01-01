import test from "node:test";
import assert from "node:assert/strict";
import { validateExistingProjectBootstrap } from "../scripts/bootstrap-policy.mjs";
test("bootstrap requires the exact existing light-65413 project", () => {
  assert.deepEqual(validateExistingProjectBootstrap({
    projectId: "light-65413", confirmedProjectId: "light-65413",
    systemAdminUid: "system-admin-uid-0001"
  }), { projectId: "light-65413", systemAdminUid: "system-admin-uid-0001" });
});
test("bootstrap refuses new or mismatched Firebase projects", () => {
  assert.throws(() => validateExistingProjectBootstrap({
    projectId: "raimei-new-project", confirmedProjectId: "raimei-new-project",
    systemAdminUid: "system-admin-uid-0001"
  }), /light-65413/);
  assert.throws(() => validateExistingProjectBootstrap({
    projectId: "light-65413", confirmedProjectId: "wrong-project",
    systemAdminUid: "system-admin-uid-0001"
  }), /二重確認/);
});
test("bootstrap requires a plausible existing Auth UID", () => {
  assert.throws(() => validateExistingProjectBootstrap({
    projectId: "light-65413", confirmedProjectId: "light-65413", systemAdminUid: "x"
  }), /UID/);
});
