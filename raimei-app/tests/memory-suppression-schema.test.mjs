import test from "node:test";
import assert from "node:assert/strict";
import {
  createMemorySuppressionRecord, restoreMemorySuppressionRecord, isSafeFirestoreDocumentId,
  resolveSuppressionTargetMemoryId, assertSuppressionIdentityPreserved,
  createMemorySuppressionStateRecord
} from "../src/memory-suppression-schema.js";

test("suppression records store an owner and opaque target reference, not memory text", () => {
  const record = createMemorySuppressionRecord({
    uid: "owner-uid", targetMemoryId: "memory-123", targetSchemaVersion: 2
  });
  assert.deepEqual(record, {
    ownerUid: "owner-uid", targetMemoryId: "memory-123", targetSchemaVersion: 2,
    reasonCode: "user_request", status: "active", schemaVersion: 1
  });
  assert.equal(Object.hasOwn(record, "details"), false);
  assert.equal(Object.hasOwn(record, "targetText"), false);
});

test("suppression IDs reject Firestore path traversal and reserved document IDs", () => {
  assert.equal(isSafeFirestoreDocumentId("memory-1"), true);
  for (const invalid of ["", ".", "..", "a/b", "__reserved__", "bad\nid", "x".repeat(129)]) {
    assert.equal(isSafeFirestoreDocumentId(invalid), false, invalid);
  }
});

test("new suppression records accept only supported versions and reasons", () => {
  const base = { uid: "u", targetMemoryId: "m1" };
  assert.throws(() => createMemorySuppressionRecord({ ...base, targetSchemaVersion: 3 }));
  assert.throws(() => createMemorySuppressionRecord({ ...base, reasonCode: "share_with_everyone" }));
  assert.throws(() => createMemorySuppressionRecord({ ...base, status: "deleted" }));
  assert.throws(() => createMemorySuppressionRecord({ ...base, uid: "" }));
});

test("backup restore binds suppression ownership to the authenticated UID", () => {
  const restored = restoreMemorySuppressionRecord({
    uid: "current-owner",
    suppression: {
      ownerUid: "attacker-owner", targetMemoryRecordId: "memory-1",
      targetSchemaVersion: 1, reasonCode: "user_request", status: "active", schemaVersion: 1
    }
  });
  assert.equal(restored.ownerUid, "current-owner");
  assert.equal(restored.targetMemoryId, "memory-1");
  assert.equal(restored.status, "active");
});

test("restoration preserves a previously inactive suppression state", () => {
  const restored = restoreMemorySuppressionRecord({
    uid: "u",
    suppression: {
      targetMemoryRecordId: "memory-1", targetSchemaVersion: 2,
      reasonCode: "user_request", status: "restored", schemaVersion: 1
    }
  });
  assert.equal(restored.status, "restored");
  assert.equal(restored.targetSchemaVersion, 2);
});

test("backup suppression restoration rejects an orphan target colliding with an unrelated record", () => {
  assert.equal(resolveSuppressionTargetMemoryId({
    targetMemoryId: "source-1",
    sourceIdMap: new Map([["source-1", "restored-1"]]),
    destinationMemoryIds: new Set(["source-1"])
  }), "restored-1");
  assert.equal(resolveSuppressionTargetMemoryId({
    targetMemoryId: "orphan-1",
    sourceIdMap: new Map(),
    destinationMemoryIds: new Set()
  }), "orphan-1");
  assert.throws(() => resolveSuppressionTargetMemoryId({
    targetMemoryId: "orphan-1",
    sourceIdMap: new Map(),
    destinationMemoryIds: new Set(["orphan-1"])
  }), /誤った記憶を除外しない/);
});

test("restoring a previously suppressed record cannot remap its ID to another memory", () => {
  const activeSuppressionIds = new Set(["suppressed-source-id"]);
  assert.doesNotThrow(() => assertSuppressionIdentityPreserved({
    sourceMemoryId: "suppressed-source-id",
    destinationMemoryId: "suppressed-source-id",
    activeSuppressionIds
  }));
  assert.throws(() => assertSuppressionIdentityPreserved({
    sourceMemoryId: "suppressed-source-id",
    destinationMemoryId: "new-random-id",
    activeSuppressionIds
  }), /記憶IDを別IDへ割り当てる必要があります/);
  assert.doesNotThrow(() => assertSuppressionIdentityPreserved({
    sourceMemoryId: "ordinary-source-id",
    destinationMemoryId: "new-random-id",
    activeSuppressionIds
  }));
});

test("suppression state permits one active pointer and preserves an inactive state", () => {
  const active = createMemorySuppressionStateRecord({
    uid: "u", targetMemoryId: "m1", activeSuppressionId: "event-1", status: "active"
  });
  assert.deepEqual(active, {
    ownerUid: "u", targetMemoryId: "m1", activeSuppressionId: "event-1",
    status: "active", schemaVersion: 1
  });
  const restored = createMemorySuppressionStateRecord({
    uid: "u", targetMemoryId: "m1", activeSuppressionId: null, status: "restored"
  });
  assert.equal(restored.activeSuppressionId, null);
  assert.equal(restored.status, "restored");
  assert.throws(() => createMemorySuppressionStateRecord({
    uid: "u", targetMemoryId: "m1", activeSuppressionId: null, status: "active"
  }));
  assert.throws(() => createMemorySuppressionStateRecord({
    uid: "u", targetMemoryId: "m1", activeSuppressionId: "event-1", status: "restored"
  }));
});
