import test from "node:test";
import assert from "node:assert/strict";
import {
  createPersonalBackupSnapshot,
  validatePersonalBackupSnapshot,
  personalMemorySignature
} from "../src/backup-schema.js";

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

test("personal backup includes account-owned memories and conversation history only", () => {
  const snapshot = sample();
  assert.equal(snapshot.uid, "uid-1");
  assert.deepEqual(snapshot.included, ["memories", "conversationHistory"]);
  assert.ok(snapshot.excluded.includes("clubMembership"));
  assert.ok(snapshot.excluded.includes("pdfOriginalAndRenderedPages"));
  assert.equal(validatePersonalBackupSnapshot(snapshot, "uid-1").memories.length, 1);
  assert.equal(Object.hasOwn(snapshot, "documents"), false);
});

test("personal backup rejects another account and invalid conversation roles", () => {
  const snapshot = sample();
  assert.throws(() => validatePersonalBackupSnapshot(snapshot, "other-uid"), /別のアカウント/);
  const invalid = structuredClone(snapshot);
  invalid.conversations[0].messages[0].role = "system";
  assert.throws(() => validatePersonalBackupSnapshot(invalid, "uid-1"), /会話履歴/);
});

test("personal backup rejects old text-only PDF documents", () => {
  const legacy = sample();
  legacy.documents = [{
    title: "Text only PDF", chunks: ["Diagram omitted"]
  }];
  assert.throws(() => validatePersonalBackupSnapshot(legacy, "uid-1"), /文字だけの旧PDF/);
});

test("personal memory deduplication signatures are stable", () => {
  const memory = {
    category: "note", details: "PA setup", source: "Teacher",
    certainty: "confirmed", validity: "current"
  };
  assert.equal(personalMemorySignature(memory), personalMemorySignature({ ...memory }));
});

test("backup validation rejects records without stable source identifiers", () => {
  const snapshot = sample();
  delete snapshot.memories[0].sourceId;
  assert.throws(() => validatePersonalBackupSnapshot(snapshot, "uid-1"), /個人記憶/);
});

test("backup validation enforces memory, conversation and message limits", () => {
  const tooManyMemories = sample();
  tooManyMemories.memories = Array.from({ length: 501 }, (_, index) => ({
    sourceId: "m" + index, category: "note", details: "Entry " + index,
    source: "Manual", certainty: "confirmed", validity: "current"
  }));
  assert.throws(() => validatePersonalBackupSnapshot(tooManyMemories, "uid-1"), /個人記憶/);

  const tooManyMessages = sample();
  tooManyMessages.conversations[0].messages = Array.from({ length: 201 }, (_, index) => ({
    sourceId: "message-" + index, role: "user", text: "A message"
  }));
  assert.throws(() => validatePersonalBackupSnapshot(tooManyMessages, "uid-1"), /会話履歴/);
});
