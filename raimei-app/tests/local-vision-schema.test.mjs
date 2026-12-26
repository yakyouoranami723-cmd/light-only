import test from "node:test";
import assert from "node:assert/strict";
import {
  LOCAL_VISION_MODEL_ID,
  LOCAL_VISION_ESTIMATED_DOWNLOAD_BYTES,
  LOCAL_VISION_PROMPT,
  summarizeLocalVisionCapability,
  validateLocalVisionCanvas,
  normalizeLocalVisionProgress
} from "../src/local-vision-schema.js";

test("local visual model remains disabled without secure WebGPU and shader-f16", () => {
  assert.equal(summarizeLocalVisionCapability({
    secureContext: true, webGpuAvailable: true, adapterAvailable: true, shaderF16: false
  }).canAttemptLocalVision, false);

  const available = summarizeLocalVisionCapability({
    secureContext: true, webGpuAvailable: true, adapterAvailable: true, shaderF16: true,
    maxStorageBufferBindingSize: 512 * 1024 * 1024,
    availableFeatures: ["shader-f16"]
  });
  assert.equal(available.canAttemptLocalVision, true);
  assert.equal(available.maxStorageBufferBindingSize, 512 * 1024 * 1024);
});

test("local visual model is pinned to the Japanese-capable LFM2.5-VL ONNX checkpoint", () => {
  assert.equal(LOCAL_VISION_MODEL_ID, "LiquidAI/LFM2.5-VL-450M-ONNX");
  assert.equal(LOCAL_VISION_ESTIMATED_DOWNLOAD_BYTES, 770 * 1024 * 1024);
  assert.ok(LOCAL_VISION_PROMPT.includes("日本語で回答してください"));
  assert.ok(LOCAL_VISION_PROMPT.includes("日本語で回答してください"));
  assert.ok(LOCAL_VISION_PROMPT.includes("推測で補わない"));
  assert.ok(LOCAL_VISION_PROMPT.includes("修理指示は出さず"));
});

test("local visual analysis accepts a displayed PDF canvas but rejects missing or oversized pages", () => {
  assert.deepEqual(validateLocalVisionCanvas({ width: 1000, height: 2000 }), {
    width: 1000, height: 2000, pixels: 2000000
  });
  assert.throws(() => validateLocalVisionCanvas(null), /表示中/);
  assert.throws(() => validateLocalVisionCanvas({ width: 0, height: 100 }), /表示中/);
  assert.throws(() => validateLocalVisionCanvas({ width: 3000, height: 2000 }), /上限/);
});

test("local visual model progress is normalized without inventing completion percentages", () => {
  assert.deepEqual(normalizeLocalVisionProgress({
    status: "progress_total", progress: 62.4, files: { a: { loaded: 5, total: 10 } }
  }), { progress: 62.4, text: "視覚モデルを取得中: 62% / 1ファイル" });
  assert.deepEqual(normalizeLocalVisionProgress({ status: "initiate", file: "config.json" }), {
    progress: null, text: "config.json"
  });
});
