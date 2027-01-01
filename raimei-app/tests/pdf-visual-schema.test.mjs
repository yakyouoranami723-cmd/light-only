import test from "node:test";
import assert from "node:assert/strict";
import {
  validateLocalPdfFile,
  createLocalPdfRecord,
  LOCAL_PDF_MAX_BYTES
} from "../src/pdf-visual-schema.js";

function file(name = "pa-manual.pdf", size = 1024, type = "application/pdf") {
  return { name, size, type };
}

test("local PDF record keeps original file identity and device-only scope", () => {
  const metadata = validateLocalPdfFile(file());
  assert.deepEqual(metadata, {
    originalName: "pa-manual.pdf",
    originalSize: 1024,
    mimeType: "application/pdf"
  });
  const record = createLocalPdfRecord({
    uid: "uid-1",
    file: file(),
    title: "PA manual",
    source: "Teacher",
    pageCount: 12
  });
  assert.equal(record.ownerUid, "uid-1");
  assert.equal(record.representation, "original_pdf_binary");
  assert.equal(record.storageScope, "this_device_only");
  assert.equal(record.pageCount, 12);
});

test("local PDF validation rejects non-PDF, oversized and invalid page counts", () => {
  assert.throws(() => validateLocalPdfFile(file("image.png", 20, "image/png")), /PDFファイル/);
  assert.throws(() => validateLocalPdfFile(file("large.pdf", LOCAL_PDF_MAX_BYTES + 1)), /20MB以下/);
  assert.throws(() => createLocalPdfRecord({
    uid: "uid-1", file: file(), title: "Bad", source: "Manual", pageCount: 101
  }), /1〜100ページ/);
  assert.throws(() => createLocalPdfRecord({
    uid: "uid-1", file: file(), title: "Bad", source: "", pageCount: 1
  }), /出典/);
});
