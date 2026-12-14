import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzePdfPageLocally,
  unloadLocalVisionModel,
  isLocalVisionModelLoaded
} from "../src/local-vision-runtime.js";

test("local vision runtime rejects missing page images before model execution", async () => {
  await assert.rejects(() => analyzePdfPageLocally(null), /表示中のPDFページ画像/);
  await assert.rejects(
    () => analyzePdfPageLocally({ width: 0, height: 0 }),
    /表示中のPDFページ画像/
  );
});

test("local vision model can be safely unloaded when no model is loaded", async () => {
  assert.equal(isLocalVisionModelLoaded(), false);
  assert.equal(await unloadLocalVisionModel(), false);
});
