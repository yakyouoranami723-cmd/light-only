import test from "node:test";
import assert from "node:assert/strict";
import { normalizeLegacyAdministratorRole } from "../src/legacy-admin-role.js";

test("only enabled and recognized legacy role documents grant an admin role", () => {
  assert.equal(normalizeLegacyAdministratorRole({ enabled: true }), null);
  assert.equal(normalizeLegacyAdministratorRole({ enabled: true, role: "" }), null);
  assert.equal(normalizeLegacyAdministratorRole({ enabled: true, role: "developer" }), "system_admin");
  assert.equal(normalizeLegacyAdministratorRole({ enabled: true, role: "system_admin" }), "system_admin");
  assert.equal(normalizeLegacyAdministratorRole({ enabled: true, role: "teacher" }), "teacher");
  assert.equal(normalizeLegacyAdministratorRole({ enabled: false }), null);
  assert.equal(normalizeLegacyAdministratorRole({ enabled: true, role: "student" }), null);
  assert.equal(normalizeLegacyAdministratorRole(null), null);
});
