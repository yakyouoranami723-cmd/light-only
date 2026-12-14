export const LOCAL_VISION_LIBRARY_VERSION = "4.3.2";
export const LOCAL_VISION_MODEL_ID = "LiquidAI/LFM2.5-VL-450M-ONNX";
export const LOCAL_VISION_ESTIMATED_DOWNLOAD_BYTES = 770 * 1024 * 1024;
export const LOCAL_VISION_MAX_PAGE_PIXELS = 4200000;
export const LOCAL_VISION_MAX_GENERATION_TOKENS = 160;
export const LOCAL_VISION_PROMPT =
  "日本語で回答してください。あなたはPDFページ画像を観察する補助モデルです。画像に実際に見える範囲だけを説明してください。\\n" +
  "図、表、写真、矢印、線のつながり、凡例、配置、見出し、注記の関係を整理してください。\\n" +
  "小さすぎる文字や判別できない数値は「読み取れない」と明記し、決して推測で補わないでください。\\n" +
  "観察できた事実と、不確かな解釈を分けてください。\\n" +
  "配線・電気・機材・工具などの危険を伴う作業手順や修理指示は出さず、図の見た目の説明だけに留めてください。\\n" +
  "画像が不鮮明、欠けている、または情報不足なら、その限界を先に説明してください。";

export function summarizeLocalVisionCapability({
  secureContext = false,
  webGpuAvailable = false,
  adapterAvailable = false,
  shaderF16 = false,
  maxStorageBufferBindingSize = null,
  availableFeatures = []
} = {}) {
  const reasons = [];
  if (!secureContext) reasons.push("HTTPSなどの安全なコンテキストではありません。");
  if (!webGpuAvailable) reasons.push("このブラウザではWebGPU APIが利用できません。");
  else if (!adapterAvailable) reasons.push("WebGPUアダプターを取得できませんでした。");
  if (adapterAvailable && !shaderF16) reasons.push("このモデル構成に必要なshader-f16機能がGPUにありません。");
  return {
    canAttemptLocalVision: secureContext && webGpuAvailable && adapterAvailable && shaderF16,
    webGpuAvailable: Boolean(webGpuAvailable),
    adapterAvailable: Boolean(adapterAvailable),
    shaderF16: Boolean(shaderF16),
    maxStorageBufferBindingSize: Number.isFinite(maxStorageBufferBindingSize)
      ? maxStorageBufferBindingSize
      : null,
    availableFeatures: Array.isArray(availableFeatures) ? [...availableFeatures] : [],
    reasons
  };
}

export function validateLocalVisionCanvas(canvas) {
  if (!canvas || !Number.isInteger(canvas.width) || !Number.isInteger(canvas.height) ||
      canvas.width < 1 || canvas.height < 1) {
    throw new Error("表示中のPDFページ画像がありません。先にページを開いてください。");
  }
  const pixels = canvas.width * canvas.height;
  if (pixels > LOCAL_VISION_MAX_PAGE_PIXELS) {
    throw new Error("ページ画像のサイズが上限を超えています。表示倍率を下げてください。");
  }
  return { width: canvas.width, height: canvas.height, pixels };
}

export function normalizeLocalVisionProgress(progress) {
  const state = String(progress?.status || "");
  if (state === "progress_total") {
    const ratio = Number(progress.progress);
    const file = progress.files && typeof progress.files === "object"
      ? Object.keys(progress.files).length + "ファイル"
      : "";
    return {
      progress: Number.isFinite(ratio) ? Math.max(0, Math.min(100, ratio)) : null,
      text: "視覚モデルを取得中: " +
        (Number.isFinite(ratio) ? Math.round(ratio) + "%" : "進行中") +
        (file ? " / " + file : "")
    };
  }
  if (state === "progress") {
    const ratio = Number(progress.progress);
    return {
      progress: Number.isFinite(ratio) ? Math.max(0, Math.min(100, ratio)) : null,
      text: "モデルファイル取得中: " +
        (Number.isFinite(ratio) ? Math.round(ratio) + "%" : "進行中") +
        " / " + String(progress.file || "").slice(0, 100)
    };
  }
  return {
    progress: null,
    text: String(progress?.file || progress?.status || "視覚モデルを準備しています。").slice(0, 180)
  };
}
