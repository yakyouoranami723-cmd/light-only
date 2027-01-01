import test from "node:test";
import assert from "node:assert/strict";
import {
  createPersonalBackupSnapshot, validatePersonalBackupSnapshot,
  personalMemorySignature, BACKUP_SNAPSHOT_SCHEMA, BACKUP_MAX_MEMORIES,
  partitionSuppressionWriteGroups, BACKUP_MAX_SUPPRESSION_PAIR_GROUPS_PER_BATCH
} from "../src/backup-schema.js";
import { createMemoryRecord } from "../src/memory-schema.js";

function sample() {
  return createPersonalBackupSnapshot({
    uid: "uid-1",
    memories: [{
      sourceId: "memory-1", category: "note", details: "Keep the manual",
      source: "Manual entry", certainty: "confirmed", validity: "current"
    }],
    conversations: [{
      sourceId: "conversation-1", title: "PA setup", mode: "auto", status: "active",
      messages: [
        { sourceId: "m1", role: "user", text: "How to connect it?" },
        { sourceId: "m2", role: "assistant", text: "Check the signal path." }
      ]
    }]
  });
}

test("backup memory cap matches the manual memory and list cap", () => {
  assert.equal(BACKUP_MAX_MEMORIES, 500);
});

test("new backup envelope v3 includes suppression metadata without memory text", () => {
  const snapshot = sample();
  assert.equal(BACKUP_SNAPSHOT_SCHEMA, 3);
  assert.equal(snapshot.schemaVersion, 3);
  assert.deepEqual(snapshot.included, ["memories", "conversationHistory", "memorySuppressions"]);
  assert.deepEqual(snapshot.memorySuppressions, []);
});

test("personal backup contains account-owned memories, suppression references and conversation history only", () => {
  const snapshot = sample();
  assert.equal(snapshot.uid, "uid-1");
  assert.ok(snapshot.included.includes("memorySuppressions"));
  assert.ok(snapshot.excluded.includes("clubMembership"));
  assert.ok(snapshot.excluded.includes("pdfOriginalAndRenderedPages"));
  assert.equal(Object.hasOwn(snapshot, "documents"), false);
});

test("backup rejects other account IDs, invalid conversation roles and text-only PDFs", () => {
  const snapshot = sample();
  assert.throws(() => validatePersonalBackupSnapshot(snapshot, "other-uid"), /別のアカウント/);
  const invalid = structuredClone(snapshot);
  invalid.conversations[0].messages[0].role = "system";
  assert.throws(() => validatePersonalBackupSnapshot(invalid, "uid-1"), /会話履歴/);
  const pdf = structuredClone(snapshot);
  pdf.documents = [{ title: "Text only", chunks: ["No diagram"] }];
  assert.throws(() => validatePersonalBackupSnapshot(pdf, "uid-1"), /文字だけの旧PDF/);
});

test("memory signatures preserve v1 semantics and include v2 metadata", () => {
  const v1 = { category: "note", details: "PA setup", source: "Teacher", certainty: "confirmed", validity: "current" };
  assert.equal(personalMemorySignature(v1), personalMemorySignature({ ...v1 }));
  const v2 = createMemoryRecord({
    uid: "uid-1", category: "note", details: "PA setup", source: "Teacher", memoryPriority: 6
  });
  assert.notEqual(personalMemorySignature(v2), personalMemorySignature({ ...v2, memoryPriority: 5 }));
});

test("backup validation rejects missing IDs, duplicate stable IDs and excessive counts", () => {
  const missing = sample();
  delete missing.memories[0].sourceId;
  assert.throws(() => validatePersonalBackupSnapshot(missing, "uid-1"), /個人記憶/);
  const duplicate = sample();
  duplicate.memories.push({ ...duplicate.memories[0], details: "Different data, same source ID" });
  assert.throws(() => validatePersonalBackupSnapshot(duplicate, "uid-1"), /個人記憶/);
  const tooMany = sample();
  tooMany.memories = Array.from({ length: 501 }, (_, i) => ({
    sourceId: "m" + i, category: "note", details: "Entry " + i,
    source: "Manual", certainty: "confirmed", validity: "current"
  }));
  assert.throws(() => validatePersonalBackupSnapshot(tooMany, "uid-1"), /個人記憶/);
  const tooManyMsgs = sample();
  tooManyMsgs.conversations[0].messages = Array.from({ length: 201 }, (_, i) => ({
    sourceId: "x" + i, role: "user", text: "Message"
  }));
  assert.throws(() => validatePersonalBackupSnapshot(tooManyMsgs, "uid-1"), /会話履歴/);
});

test("legacy v1 and previous v2 envelopes remain readable with empty suppression lists", () => {
  const v1 = sample();
  v1.schemaVersion = 1;
  v1.included = ["memories", "conversationHistory"];
  delete v1.memorySuppressions;
  v1.memories[0].schemaVersion = 1;
  v1.memories[0].certainty = "historical";
  const restoredV1 = validatePersonalBackupSnapshot(v1, "uid-1");
  assert.equal(restoredV1.memories[0].certainty, "historical");
  assert.deepEqual(restoredV1.memorySuppressions, []);

  const v2 = sample();
  v2.schemaVersion = 2;
  v2.included = ["memories", "conversationHistory"];
  delete v2.memorySuppressions;
  const legacyV2Memory = createMemoryRecord({
    uid: "uid-1", category: "learning", details: "Legacy v2 memory",
    sourceType: "manual_entry", sourceId: "manual-note-2",
    assertionType: "user_statement", certainty: "user_stated",
    validity: "current", memoryPriority: 5, tags: []
  });
  v2.memories = [{ sourceRecordId: "legacy-v2-record", ...legacyV2Memory }];
  const restoredV2 = validatePersonalBackupSnapshot(v2, "uid-1");
  assert.equal(restoredV2.schemaVersion, 2);
  assert.equal(restoredV2.memories[0].sourceRecordId, "legacy-v2-record");
  assert.equal(restoredV2.memories[0].sourceId, "manual-note-2");
  assert.deepEqual(restoredV2.memorySuppressions, []);
});

test("v2 memory backups keep Firestore IDs separate from provenance source IDs", () => {
  const memory = createMemoryRecord({
    uid: "uid-1", category: "learning", details: "PA gain staging",
    sourceType: "official_document", sourceId: "manual-page-8",
    assertionType: "verified_fact", certainty: "confirmed", validity: "current",
    memoryPriority: 7, tags: ["PA", "基礎"]
  });
  const snapshot = createPersonalBackupSnapshot({
    uid: "uid-1", memories: [{ sourceRecordId: "memory-2", ...memory }], conversations: []
  });
  assert.equal(validatePersonalBackupSnapshot(snapshot, "uid-1").memories[0].sourceId, "manual-page-8");
  const bad = structuredClone(snapshot);
  bad.memories[0].memoryPriority = 99;
  assert.throws(() => validatePersonalBackupSnapshot(bad, "uid-1"), /個人記憶/);
});

test("suppression backups contain opaque IDs and validated states only", () => {
  const snapshot = sample();
  snapshot.memorySuppressions.push({
    sourceSuppressionId: "suppression-1", targetMemoryRecordId: "memory-1",
    targetSchemaVersion: 1, reasonCode: "user_request", status: "active",
    schemaVersion: 1, createdAt: "2026-12-24T00:00:00.000Z",
    updatedAt: "2026-12-24T00:00:00.000Z", restoredAt: null
  });
  const valid = validatePersonalBackupSnapshot(snapshot, "uid-1");
  assert.equal(valid.memorySuppressions[0].targetMemoryRecordId, "memory-1");
  assert.equal(Object.hasOwn(valid.memorySuppressions[0], "targetText"), false);
  const bad = structuredClone(snapshot);
  bad.memorySuppressions[0].targetMemoryRecordId = "../other-user/memory";
  assert.throws(() => validatePersonalBackupSnapshot(bad, "uid-1"), /参照抑制/);
  const leaking = structuredClone(snapshot);
  leaking.memorySuppressions[0].details = "private content";
  assert.throws(() => validatePersonalBackupSnapshot(leaking, "uid-1"), /参照抑制/);
});

test("suppression backups require created and updated timestamps", () => {
  const snapshot = sample();
  snapshot.memorySuppressions = [{
    sourceSuppressionId: "suppression-missing-timestamps",
    targetMemoryRecordId: "memory-1",
    targetSchemaVersion: 1,
    reasonCode: "user_request",
    status: "active",
    schemaVersion: 1
  }];
  assert.throws(() => validatePersonalBackupSnapshot(snapshot, "uid-1"), /参照抑制/);
});

test("restored suppression backups require a restoration timestamp", () => {
  const snapshot = sample();
  snapshot.memorySuppressions = [{
    sourceSuppressionId: "suppression-2", targetMemoryRecordId: "deleted-memory-1",
    targetSchemaVersion: 2, reasonCode: "user_request", status: "restored",
    schemaVersion: 1, createdAt: "2026-12-24T00:00:00.000Z",
    updatedAt: "2026-12-24T00:00:00.000Z", restoredAt: null
  }];
  assert.throws(() => validatePersonalBackupSnapshot(snapshot, "uid-1"), /参照抑制/);
});

test("suppression backup batches remain below Firestore cross-document Rules access budget", () => {
  const groups = [
    ...Array.from({ length: 11 }, (_, index) => ({
      requiresPairCheck: true,
      writes: [{ id: "event-" + index }, { id: "pointer-" + index }]
    })),
    ...Array.from({ length: 900 }, (_, index) => ({
      requiresPairCheck: false,
      writes: [{ id: "history-" + index }]
    }))
  ];
  const partitions = partitionSuppressionWriteGroups(groups);
  assert.ok(partitions.length > 1);
  for (const batch of partitions) {
    assert.ok(batch.filter((group) => group.requiresPairCheck).length <= BACKUP_MAX_SUPPRESSION_PAIR_GROUPS_PER_BATCH);
    assert.ok(batch.reduce((sum, group) => sum + group.writes.length, 0) <= 450);
  }
  assert.equal(partitions.flat().length, groups.length);
  assert.deepEqual(partitions.flat().map((group) => group.writes[0].id), groups.map((group) => group.writes[0].id));
});

test("suppression backup batch partition rejects malformed groups and unsafe settings", () => {
  assert.throws(() => partitionSuppressionWriteGroups([{ writes: [], requiresPairCheck: true }]));
  assert.throws(() => partitionSuppressionWriteGroups([{ writes: [{ id: "x" }], requiresPairCheck: "yes" }]));
  assert.throws(() => partitionSuppressionWriteGroups([], { maxPairGroups: 0 }));
});
