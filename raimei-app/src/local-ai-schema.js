export const LOCAL_AI_ENGINE_VERSION = "0.2.89";
export const LOCAL_AI_MODEL_ID_F16 = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
export const LOCAL_AI_MODEL_ID_F32 = "Qwen2.5-1.5B-Instruct-q4f32_1-MLC";
export const LOCAL_AI_MODEL_ESTIMATED_VRAM_BYTES_F16 = 1600000000;
export const LOCAL_AI_MODEL_ESTIMATED_VRAM_BYTES_F32 = 1800000000;
export const LOCAL_AI_MAX_TEST_PROMPT_LENGTH = 2000;
export const LOCAL_AI_DIAGNOSTIC_PROMPT =
  "次のメモを「日程」「決まっていること」「未確認のこと」の3項目に整理してください。書かれていない情報は補わず、未確認と明記してください。\nメモ: 文化祭ライブは11月8日。出演バンドは3組。開始時刻と担当者はまだ決まっていません。";
export const LOCAL_AI_MAX_GENERATION_TOKENS = 220;

export function summarizeLocalAiCapability({
  secureContext = false,
  webGpuAvailable = false,
  adapterAvailable = false,
  shaderF16 = false,
  maxBufferSize = null,
  maxStorageBufferBindingSize = null,
  availableFeatures = [],
  crossOriginIsolated = false,
  persistentStorage = false
} = {}) {
  const reasons = [];
  if (!secureContext) reasons.push("安全なHTTPSコンテキストではありません。");
  if (!webGpuAvailable) reasons.push("このブラウザではWebGPU APIが利用できません。");
  else if (!adapterAvailable) reasons.push("WebGPUアダプターを取得できませんでした。");
  return {
    canAttemptLocalInference: secureContext && webGpuAvailable && adapterAvailable,
    webGpuAvailable: Boolean(webGpuAvailable),
    adapterAvailable: Boolean(adapterAvailable),
    shaderF16: Boolean(shaderF16),
    selectedModelId: shaderF16 ? LOCAL_AI_MODEL_ID_F16 : LOCAL_AI_MODEL_ID_F32,
    estimatedVramBytes: shaderF16
      ? LOCAL_AI_MODEL_ESTIMATED_VRAM_BYTES_F16
      : LOCAL_AI_MODEL_ESTIMATED_VRAM_BYTES_F32,
    maxBufferSize: Number.isFinite(maxBufferSize) ? maxBufferSize : null,
    maxStorageBufferBindingSize: Number.isFinite(maxStorageBufferBindingSize)
      ? maxStorageBufferBindingSize
      : null,
    availableFeatures: Array.isArray(availableFeatures) ? [...availableFeatures] : [],
    crossOriginIsolated: Boolean(crossOriginIsolated),
    persistentStorage: Boolean(persistentStorage),
    reasons
  };
}

export function validateLocalAiTestPrompt(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("テストする文章を入力してください。");
  }
  const prompt = value.trim();
  if (prompt.length > LOCAL_AI_MAX_TEST_PROMPT_LENGTH) {
    throw new Error("テスト文は2,000文字以内にしてください。");
  }
  return prompt;
}

export function normalizeLocalAiProgress(progress) {
  const ratio = Number(progress?.progress);
  return {
    progress: Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : null,
    text: String(progress?.text || "モデルを読み込んでいます...").slice(0, 240)
  };
}
