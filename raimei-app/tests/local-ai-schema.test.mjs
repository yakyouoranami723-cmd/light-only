import test from "node:test";
import assert from "node:assert/strict";
import {
  summarizeLocalAiCapability,
  validateLocalAiTestPrompt,
  normalizeLocalAiProgress,
  LOCAL_AI_MODEL_ID_F16,
  LOCAL_AI_MODEL_ID_F32,
  LOCAL_AI_DIAGNOSTIC_PROMPT
} from "../src/local-ai-schema.js";

test("local AI capability requires secure context and an actual WebGPU adapter", () => {
  const missing = summarizeLocalAiCapability({
    secureContext: true, webGpuAvailable: true, adapterAvailable: false
  });
  assert.equal(missing.canAttemptLocalInference, false);
  assert.ok(missing.reasons.length > 0);

  const available = summarizeLocalAiCapability({
    secureContext: true, webGpuAvailable: true, adapterAvailable: true,
    shaderF16: true, maxBufferSize: 1024 * 1024 * 1024,
    maxStorageBufferBindingSize: 512 * 1024 * 1024,
    availableFeatures: ["shader-f16", "timestamp-query"],
    crossOriginIsolated: false, persistentStorage: true
  });
  assert.equal(available.canAttemptLocalInference, true);
  assert.equal(available.selectedModelId, LOCAL_AI_MODEL_ID_F16);
  assert.equal(available.estimatedVramBytes, 1600000000);
  assert.equal(available.maxStorageBufferBindingSize, 512 * 1024 * 1024);
  assert.deepEqual(available.availableFeatures, ["shader-f16", "timestamp-query"]);
});

test("local AI selects the wider precision model when shader-f16 is unavailable", () => {
  const result = summarizeLocalAiCapability({
    secureContext: true, webGpuAvailable: true, adapterAvailable: true,
    shaderF16: false
  });
  assert.equal(result.selectedModelId, LOCAL_AI_MODEL_ID_F32);
  assert.equal(result.estimatedVramBytes, 1800000000);
});

test("local AI test prompts are bounded and never silently trimmed to a different request", () => {
  assert.equal(validateLocalAiTestPrompt("  日本語テスト  "), "日本語テスト");
  assert.throws(() => validateLocalAiTestPrompt(" "), /入力してください/);
  assert.throws(() => validateLocalAiTestPrompt("x".repeat(2001)), /2,000文字以内/);
});

test("local AI progress callbacks have stable bounded values", () => {
  assert.deepEqual(normalizeLocalAiProgress({ progress: 1.5, text: "loading" }), {
    progress: 1, text: "loading"
  });
  assert.deepEqual(normalizeLocalAiProgress({ progress: -1, text: "x".repeat(300) }), {
    progress: 0, text: "x".repeat(240)
  });
  assert.deepEqual(normalizeLocalAiProgress({ text: "" }), {
    progress: null, text: "モデルを読み込んでいます..."
  });
});

test("local AI diagnostic prompt is fixed and contains no user or personal data input", () => {
  assert.ok(LOCAL_AI_DIAGNOSTIC_PROMPT.includes("未確認"));
  assert.ok(LOCAL_AI_DIAGNOSTIC_PROMPT.includes("文化祭ライブ"));
  assert.ok(LOCAL_AI_DIAGNOSTIC_PROMPT.length <= 2000);
});
