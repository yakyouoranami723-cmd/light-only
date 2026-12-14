import test from "node:test";
import assert from "node:assert/strict";
import {
  createPersonalBackupSnapshot,
  validatePersonalBackupSnapshot,
  personalMemorySignature,
  pdfDocumentMetadataMatches,
  pdfDocumentTextMatches
} from "../src/backup-schema.js";

function sample() {
  return createPersonalBackupSnapshot({
    uid: "uid-1",
    memories: [{
      sourceId: "memory-1", category: "note", details: "Keep the manual",
      source: "Manual entry", certainty: "confirmed", validity: "current"
    }],
    documents: [{
      sourceId: "pdf-1", title: "PA manual", originalName: "pa.pdf",
      originalSize: 1000, pageCount: 1, textLength: 11, chunkCount: 1,
      source: "Teacher", certainty: "confirmed", validity: "current",
      chunks: ["Hello world"]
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

test("personal backup snapshot includes only personal data scopes", () => {
  const snapshot = sample();
  assert.equal(snapshot.uid, "uid-1");
  assert.deepEqual(snapshot.included, ["memories", "personalPdfText", "conversationHistory"]);
  assert.ok(snapshot.excluded.includes("clubMembership"));
  assert.equal(validatePersonalBackupSnapshot(snapshot, "uid-1").documents.length, 1);
});

test("personal backup rejects another account and invalid conversation roles", () => {
  const snapshot = sample();
  assert.throws(() => validatePersonalBackupSnapshot(snapshot, "other-uid"), /別のアカウント/);
  const invalid = structuredClone(snapshot);
  invalid.conversations[0].messages[0].role = "system";
  assert.throws(() => validatePersonalBackupSnapshot(invalid, "uid-1"), /会話履歴/);
});

test("personal backup rejects invalid document chunks and oversized records", () => {
  const invalid = sample();
  invalid.documents[0].chunks[0] = "short";
  assert.throws(() => validatePersonalBackupSnapshot(invalid, "uid-1"), /PDF資料/);
  const tooMany = sample();
  tooMany.memories = Array.from({ length: 501 }, () => tooMany.memories[0]);
  assert.throws(() => validatePersonalBackupSnapshot(tooMany, "uid-1"), /個人記憶/);
});

test("backup deduplication signatures are stable and compare complete PDF text", () => {
  const memory = {
    category: "note", details: "PA setup", source: "Teacher",
    certainty: "confirmed", validity: "current"
  };
  assert.equal(personalMemorySignature(memory), personalMemorySignature({ ...memory }));
  const left = {
    title: "PA manual", originalName: "pa.pdf", originalSize: 1024,
    pageCount: 2, textLength: 12, source: "Teacher",
    certainty: "confirmed", validity: "current"
  };
  assert.equal(pdfDocumentMetadataMatches(left, { ...left }), true);
  assert.equal(pdfDocumentMetadataMatches(left, { ...left, source: "Other" }), false);
  assert.equal(pdfDocumentTextMatches(["one", "two"], ["one", "two"]), true);
  assert.equal(pdfDocumentTextMatches(["one", "two"], ["one", "changed"]), false);
});

test("backup validation rejects records without stable source identifiers", () => {
  const snapshot = sample();
  delete snapshot.memories[0].sourceId;
  assert.throws(() => validatePersonalBackupSnapshot(snapshot, "uid-1"), /個人記憶/);
});
