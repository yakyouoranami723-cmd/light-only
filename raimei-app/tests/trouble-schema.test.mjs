import test from "node:test";
import assert from "node:assert/strict";
import {
  createTroubleRecord,
  validateTroubleStatuses,
  FIELD_STATUSES,
  INVESTIGATION_STATUSES
} from "../src/trouble-schema.js";

test("trouble record starts open with independent field and investigation states", () => {
  const record = createTroubleRecord({
    uid: "member-1", title: "音が出ない", description: "メイン出力から音が出ない",
    equipmentId: "mixer-1", priority: "P1"
  });
  assert.equal(record.fieldStatus, "open");
  assert.equal(record.investigationStatus, "not_started");
  assert.equal(record.reporterUid, "member-1");
  assert.equal(validateTroubleStatuses("restored", "investigating"), true);
  assert.equal(validateTroubleStatuses("open", "completed"), true);
  assert.equal(FIELD_STATUSES.length, 3);
  assert.equal(INVESTIGATION_STATUSES.length, 4);
});

test("trouble records reject invalid fields and invalid status combinations", () => {
  assert.throws(() => createTroubleRecord({ title: "x", description: "y" }));
  assert.throws(() => createTroubleRecord({ uid: "u", title: "x", description: " " }));
  assert.throws(() => createTroubleRecord({ uid: "u", title: "x", description: "y", priority: "P9" }));
  assert.equal(validateTroubleStatuses("fixed", "done"), false);
});
