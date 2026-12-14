import test from "node:test";
import assert from "node:assert/strict";
import {
  chunkPdfText,
  createPdfDocumentRecord,
  validatePdfFileMetadata
} from "../src/pdf-schema.js";

test("PDF validation accepts a bounded PDF file and chunks extracted text", () => {
  assert.deepEqual(validatePdfFileMetadata({
    name: "manual.pdf", type: "application/pdf", size: 1024
  }), { originalName: "manual.pdf", originalSize: 1024, mimeType: "application/pdf" });
  const chunks = chunkPdfText("x".repeat(17000));
  assert.deepEqual(chunks.map((chunk) => chunk.length), [8000, 8000, 1000]);
});

test("PDF validation rejects invalid files, blank text and oversized text", () => {
  assert.throws(() => validatePdfFileMetadata({ name: "image.png", type: "image/png", size: 10 }));
  assert.throws(() => validatePdfFileMetadata({ name: "large.pdf", type: "application/pdf", size: 11 * 1024 * 1024 }));
  assert.throws(() => chunkPdfText("   "));
  assert.throws(() => chunkPdfText("x".repeat(200001)));
});

test("PDF metadata stores provenance and explicit personal or band scope", () => {
  const record = createPdfDocumentRecord({
    uid: "member-1", title: "PA manual", originalName: "manual.pdf", originalSize: 1024,
    pageCount: 5, textLength: 3000, chunkCount: 1, source: "Teacher uploaded",
    scope: "band", bandId: "band-a", certainty: "confirmed", validity: "current"
  });
  assert.equal(record.ownerUid, "member-1");
  assert.equal(record.scope, "band");
  assert.equal(record.bandId, "band-a");
  assert.equal(record.status, "ready");
  assert.throws(() => createPdfDocumentRecord({
    uid: "u", title: "x", originalName: "x.pdf", originalSize: 1,
    pageCount: 1, textLength: 10, chunkCount: 1, source: "", scope: "personal"
  }));
});
