import test from "node:test";
import assert from "node:assert/strict";
import {
  sameBackupCollectionSnapshot,
  sameBackupTimestamp
} from "../src/backup-snapshot-integrity.js";

function doc(id, updatedAt, extra = {}) {
  return { id, data: () => ({ updatedAt, ...extra }) };
}

function snapshot(items) {
  return { size: items.length, docs: items };
}

test("timestamp equality supports Firestore seconds/nanoseconds and ISO strings", () => {
  assert.equal(sameBackupTimestamp(
    { seconds: 1_900_000_000, nanoseconds: 123 },
    { seconds: 1_900_000_000, nanoseconds: 123 }
  ), true);
  assert.equal(sameBackupTimestamp(
    { seconds: 1_900_000_000, nanoseconds: 123 },
    { seconds: 1_900_000_000, nanoseconds: 124 }
  ), false);
  assert.equal(sameBackupTimestamp("2026-12-26T06:00:00.000Z", "2026-12-26T06:00:00.000Z"), true);
  assert.equal(sameBackupTimestamp("2026-12-26T06:00:00.000Z", "2026-12-26T07:00:00.000+01:00"), true);
  assert.equal(sameBackupTimestamp("not-a-timestamp", "not-a-timestamp"), false);
  assert.equal(sameBackupTimestamp("2026-12-26T06:00:00.000Z", "2026-12-26T06:00:01.000Z"), false);
  assert.equal(sameBackupTimestamp(
    { seconds: 10, nanoseconds: 1_000_000_000 },
    { seconds: 10, nanoseconds: 1_000_000_000 }
  ), false);
});

test("Firestore Timestamp isEqual is used when present", () => {
  const left = { isEqual: (other) => other?.seconds === 42 && other?.nanoseconds === 7 };
  const right = { seconds: 42, nanoseconds: 7 };
  assert.equal(sameBackupTimestamp(left, right), true);
  assert.equal(sameBackupTimestamp(left, { seconds: 42, nanoseconds: 8 }), false);
});

test("missing or unrecognized timestamps fail closed", () => {
  assert.equal(sameBackupTimestamp(undefined, undefined), false);
  assert.equal(sameBackupTimestamp(null, null), false);
  assert.equal(sameBackupTimestamp(42, 42), false);
  assert.equal(sameBackupCollectionSnapshot(
    snapshot([doc("memory-1", undefined)]),
    snapshot([doc("memory-1", undefined)])
  ), false);
});

test("identical IDs and update times form a stable snapshot", () => {
  const before = snapshot([
    doc("memory-1", { seconds: 10, nanoseconds: 1 }, { details: "old text" }),
    doc("memory-2", { seconds: 11, nanoseconds: 2 })
  ]);
  const after = snapshot([
    doc("memory-2", { seconds: 11, nanoseconds: 2 }),
    doc("memory-1", { seconds: 10, nanoseconds: 1 }, { details: "old text" })
  ]);
  assert.equal(sameBackupCollectionSnapshot(before, after), true);
});

test("changed update time, added/deleted ID, or duplicate/malformed IDs invalidate snapshot", () => {
  const base = snapshot([doc("conversation-1", "2026-12-26T06:00:00.000Z")]);
  assert.equal(sameBackupCollectionSnapshot(
    base,
    snapshot([doc("conversation-1", "2026-12-26T06:00:01.000Z")])
  ), false);
  assert.equal(sameBackupCollectionSnapshot(
    base,
    snapshot([
      doc("conversation-1", "2026-12-26T06:00:00.000Z"),
      doc("conversation-2", "2026-12-26T06:00:00.000Z")
    ])
  ), false);
  assert.equal(sameBackupCollectionSnapshot(base, snapshot([])), false);
  assert.equal(sameBackupCollectionSnapshot(
    snapshot([doc("conversation-1", "x"), doc("conversation-1", "x")]),
    snapshot([doc("conversation-1", "x"), doc("conversation-2", "x")])
  ), false);
  assert.equal(sameBackupCollectionSnapshot(
    snapshot([doc("conversation-1", "x"), doc("conversation-1", "x")]),
    snapshot([doc("conversation-1", "x"), doc("conversation-1", "x")])
  ), false);
  assert.equal(sameBackupCollectionSnapshot(null, base), false);
});
