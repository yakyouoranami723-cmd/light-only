import test from "node:test";
import assert from "node:assert/strict";
import { inspectPdfFile, renderPdfPageToCanvas } from "../src/pdf-visual.js";

test("PDF inspection checks page metadata without flattening content to extracted text", async () => {
  let textExtractionCalled = false;
  let destroyed = false;
  globalThis.pdfjsLib = {
    GlobalWorkerOptions: {},
    getDocument: () => ({
      promise: Promise.resolve({
        numPages: 4,
        getMetadata: async () => ({ info: { Title: "Patch diagram" } }),
        getPage: async () => ({
          getTextContent: async () => { textExtractionCalled = true; throw new Error("must not extract text"); }
        }),
        destroy: async () => { destroyed = true; }
      })
    })
  };
  try {
    const result = await inspectPdfFile({
      name: "patch.pdf",
      type: "application/pdf",
      size: 2048,
      arrayBuffer: async () => new ArrayBuffer(16)
    });
    assert.deepEqual(result, { pageCount: 4, metadataTitle: "Patch diagram" });
    assert.equal(textExtractionCalled, false);
    assert.equal(destroyed, true);
  } finally {
    delete globalThis.pdfjsLib;
  }
});

test("PDF page renderer preserves a visual canvas page and caps raster pixels", async () => {
  let renderOptions = null;
  let cleaned = false;
  globalThis.pdfjsLib = {
    GlobalWorkerOptions: {},
    getDocument: () => ({})
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({})
  };
  const pdf = {
    numPages: 2,
    getPage: async (pageNumber) => ({
      getViewport: ({ scale }) => ({ width: 1000 * scale, height: 2000 * scale }),
      render: (options) => {
        renderOptions = options;
        return { promise: Promise.resolve() };
      },
      cleanup: () => { cleaned = true; }
    })
  };
  try {
    const result = await renderPdfPageToCanvas(pdf, 2, canvas, 1000000);
    assert.equal(result.pageNumber, 2);
    assert.equal(result.pageCount, 2);
    assert.ok(canvas.width * canvas.height <= 1000000 + 10);
    assert.equal(Math.ceil(renderOptions.viewport.width), canvas.width);
    assert.equal(Math.ceil(renderOptions.viewport.height), canvas.height);
    assert.equal(cleaned, true);
  } finally {
    delete globalThis.pdfjsLib;
  }
});

test("PDF page renderer rejects invalid page indices", async () => {
  await assert.rejects(
    () => renderPdfPageToCanvas({ numPages: 2 }, 3, { getContext: () => ({}) }),
    /ページ番号/
  );
});
