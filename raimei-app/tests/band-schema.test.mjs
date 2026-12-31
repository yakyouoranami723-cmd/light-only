import test from "node:test";
import assert from "node:assert/strict";
import { createBandRequestRecord } from "../src/band-schema.js";

test("band request includes applicant in founding member list", () => {
  assert.deepEqual(createBandRequestRecord({
    uid: "student-a", name: "Blue Echo", description: "軽音バンド",
    formationWindow: "year1_first_half",
    proposedMemberUids: ["student-a", "student-b", "student-a"]
  }), {
    requestedByUid: "student-a", name: "Blue Echo", description: "軽音バンド",
    proposedMemberUids: ["student-a", "student-b"], formationWindow: "year1_first_half", status: "pending"
  });
});

test("band request rejects invalid names, formation windows, too many members and missing applicant", () => {
  const base = { uid: "a", name: "Band", proposedMemberUids: ["a"], formationWindow: "year1_first_half" };
  assert.throws(() => createBandRequestRecord({ ...base, name: "" }));
  assert.throws(() => createBandRequestRecord({ ...base, proposedMemberUids: ["b"] }));
  assert.throws(() => createBandRequestRecord({ ...base, proposedMemberUids: Array.from({ length: 11 }, (_, i) => i === 0 ? "a" : "u" + i) }));
  assert.throws(() => createBandRequestRecord({ ...base, formationWindow: "closed" }));
  assert.throws(() => createBandRequestRecord({ ...base, formationWindow: "year3_only" }));
});
