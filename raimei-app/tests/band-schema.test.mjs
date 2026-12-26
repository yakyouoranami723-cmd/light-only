import test from "node:test";
import assert from "node:assert/strict";
import { createBandRequestRecord } from "../src/band-schema.js";

test("band request includes applicant in founding member list", () => {
  assert.deepEqual(createBandRequestRecord({
    uid: "student-a", name: "Blue Echo", description: "軽音バンド",
    proposedMemberUids: ["student-a", "student-b", "student-a"]
  }), {
    requestedByUid: "student-a", name: "Blue Echo", description: "軽音バンド",
    proposedMemberUids: ["student-a", "student-b"], status: "pending"
  });
});

test("band request rejects invalid names, too many members and missing applicant", () => {
  assert.throws(() => createBandRequestRecord({ uid: "a", name: "", proposedMemberUids: ["a"] }));
  assert.throws(() => createBandRequestRecord({ uid: "a", name: "Band", proposedMemberUids: ["b"] }));
  assert.throws(() => createBandRequestRecord({ uid: "a", name: "Band", proposedMemberUids: Array.from({ length: 11 }, (_, i) => i === 0 ? "a" : "u" + i) }));
});
