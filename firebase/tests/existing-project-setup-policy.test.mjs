import test from "node:test";
import assert from "node:assert/strict";
import { planExistingProjectSetup } from "../scripts/existing-project-setup-policy.mjs";

const base = {
  projectId: "light-65413",
  confirmedProjectId: "light-65413",
  operatorGrant: { enabled: true },
  clubName: "軽音楽部"
};

test("existing enabled legacy System Admin can prepare only missing Raimei root documents", () => {
  assert.deepEqual(planExistingProjectSetup(base), {
    projectId: "light-65413",
    createPaths: ["system/config", "system/schema", "clubs/light-music-club"],
    existingPathsLeftUntouched: []
  });
});

test("existing configuration and club documents are skipped without overwriting", () => {
  assert.deepEqual(planExistingProjectSetup({
    ...base,
    systemConfig: { schemaVersion: 1, assistantModeDefault: "oto" },
    schema: { schemaVersion: 1, projectId: "light-65413" },
    club: { clubId: "light-music-club", status: "active", bandFormationWindow: "closed" }
  }), {
    projectId: "light-65413",
    createPaths: [],
    existingPathsLeftUntouched: ["system/config", "system/schema", "clubs/light-music-club"]
  });
});

test("project mismatch, disabled admin, teacher and unknown roles are rejected", () => {
  assert.throws(() => planExistingProjectSetup({ ...base, projectId: "other-project", confirmedProjectId: "other-project" }), /Project ID/);
  assert.throws(() => planExistingProjectSetup({ ...base, confirmedProjectId: "other-project" }), /Project ID/);
  assert.throws(() => planExistingProjectSetup({ ...base, operatorGrant: { enabled: false } }), /System Admin/);
  assert.throws(() => planExistingProjectSetup({ ...base, operatorGrant: { enabled: true, role: "teacher" } }), /System Admin/);
  assert.throws(() => planExistingProjectSetup({ ...base, operatorGrant: { enabled: true, role: "assistant_manager" } }), /System Admin/);
});

test("existing documents with incompatible schema or club state stop without modification", () => {
  assert.throws(() => planExistingProjectSetup({ ...base, systemConfig: { schemaVersion: 2 } }), /schemaVersion/);
  assert.throws(() => planExistingProjectSetup({ ...base, schema: { schemaVersion: 1, projectId: "another-project" } }), /system\/schema/);
  assert.throws(() => planExistingProjectSetup({ ...base, club: { clubId: "light-music-club", status: "inactive" } }), /状態/);
  assert.throws(() => planExistingProjectSetup({ ...base, clubName: "" }), /部活名/);
});
