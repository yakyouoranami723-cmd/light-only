import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryRecord } from "../src/memory-schema.js";

test("personal memory record is owner-bound and carries provenance", () => {
  assert.deepEqual(createMemoryRecord({
    uid: "uid-a", category: "learning", details: "PAの基礎を学習中",
    source: "本人が手動登録", certainty: "confirmed", validity: "current"
  }), {
    ownerUid: "uid-a", category: "learning", details: "PAの基礎を学習中",
    source: "本人が手動登録", certainty: "confirmed", validity: "current", schemaVersion: 1
  });
});

test("personal memory rejects missing owner, invalid categories, and empty details", () => {
  assert.throws(() => createMemoryRecord({ category: "learning", details: "x" }));
  assert.throws(() => createMemoryRecord({ uid: "uid-a", category: "system", details: "x" }));
  assert.throws(() => createMemoryRecord({ uid: "uid-a", category: "learning", details: " " }));
  assert.throws(() => createMemoryRecord({ uid: "uid-a", category: "learning", details: "x".repeat(4001) }));
});

test("personal memory rejects invalid provenance values", () => {
  assert.throws(() => createMemoryRecord({ uid: "uid-a", category: "note", details: "x", certainty: "certain" }));
  assert.throws(() => createMemoryRecord({ uid: "uid-a", category: "note", details: "x", validity: "forever" }));
  assert.throws(() => createMemoryRecord({ uid: "uid-a", category: "note", details: "x", source: "s".repeat(501) }));
});
