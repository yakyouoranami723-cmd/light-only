import {
  LOCAL_VISION_LIBRARY_VERSION,
  LOCAL_VISION_MAX_GENERATION_TOKENS,
  LOCAL_VISION_MODEL_ID,
  LOCAL_VISION_PROMPT,
  normalizeLocalVisionProgress,
  summarizeLocalVisionCapability,
  validateLocalVisionCanvas
} from "./local-vision-schema.js";

const TRANSFORMERS_IMPORT_URL =
  "https://cdn.jsdelivr.net/npm/@huggingface/transformers@" + LOCAL_VISION_LIBRARY_VERSION;

let model = null;
let processor = null;
let rawImageClass = null;
let loadingPromise = null;
let analysisInProgress = false;

export async function inspectLocalVisionCapability() {
  const nav = globalThis.navigator;
  const secureContext = Boolean(globalThis.isSecureContext);
  if (!nav?.gpu) {
    return summarizeLocalVisionCapability({
      secureContext,
      webGpuAvailable: false,
      adapterAvailable: false,
      availableFeatures: []
    });
  }
  let adapter = null;
  try {
    adapter = await nav.gpu.requestAdapter({ powerPreference: "high-performance" });
  } catch {
    adapter = null;
  }
  const features = adapter?.features ? [...adapter.features] : [];
  return summarizeLocalVisionCapability({
    secureContext,
    webGpuAvailable: true,
    adapterAvailable: Boolean(adapter),
    shaderF16: features.includes("shader-f16"),
    maxStorageBufferBindingSize: Number(adapter?.limits?.maxStorageBufferBindingSize),
    availableFeatures: features
  });
}

function progressText(info) {
  return normalizeLocalVisionProgress(info);
}

export async function loadLocalVisionModel(onProgress = () => {}) {
  if (model && processor) return { modelId: LOCAL_VISION_MODEL_ID, alreadyLoaded: true };
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const capability = await inspectLocalVisionCapability();
    if (!capability.canAttemptLocalVision) {
      throw new Error(capability.reasons.join(" ") || "この端末では視覚モデルを起動できません。");
    }

    onProgress({ progress: null, text: "Transformers.js " + LOCAL_VISION_LIBRARY_VERSION + " を読み込み中..." });
    const transformers = await import(TRANSFORMERS_IMPORT_URL);
    const { AutoModelForImageTextToText, AutoProcessor, RawImage, env } = transformers;
    if (!AutoModelForImageTextToText || !AutoProcessor || !RawImage || !env) {
      throw new Error("Transformers.jsの視覚モデルAPIを取得できませんでした。");
    }

    // Weights are downloaded from Hugging Face and cached by the browser.
    // PDF pixels and generated analysis stay on this device.
    env.useBrowserCache = true;
    env.useWasmCache = true;

    onProgress({ progress: null, text: "日本語対応の視覚モデルの前処理器を準備中..." });
    const loadedProcessor = await AutoProcessor.from_pretrained(LOCAL_VISION_MODEL_ID, {
      progress_callback: (info) => onProgress(progressText(info))
    });

    onProgress({ progress: null, text: "視覚モデル本体を取得・初期化中（初回は約770MBが目安）..." });
    const loadedModel = await AutoModelForImageTextToText.from_pretrained(LOCAL_VISION_MODEL_ID, {
      device: "webgpu",
      dtype: {
        vision_encoder: "fp16",
        embed_tokens: "fp16",
        decoder_model_merged: "q4"
      },
      progress_callback: (info) => onProgress(progressText(info))
    });

    processor = loadedProcessor;
    rawImageClass = RawImage;
    model = loadedModel;
    onProgress({ progress: 100, text: "端末内の視覚モデルを準備できました。" });
    return { modelId: LOCAL_VISION_MODEL_ID, alreadyLoaded: false };
  })();

  try {
    return await loadingPromise;
  } catch (error) {
    processor = null;
    rawImageClass = null;
    if (model?.dispose) {
      await model.dispose().catch(() => {});
    }
    model = null;
    throw error;
  } finally {
    loadingPromise = null;
  }
}

export function isLocalVisionModelLoaded() {
  return Boolean(model && processor);
}

export async function analyzePdfPageLocally(canvas) {
  validateLocalVisionCanvas(canvas);
  if (!model || !processor) throw new Error("先に端末内の視覚モデルを読み込んでください。");
  if (analysisInProgress) throw new Error("別のページを解析中です。完了してから実行してください。");
  analysisInProgress = true;
  try {
    if (!rawImageClass) throw new Error("画像読み込み機能が初期化されていません。");
    const image = rawImageClass.fromCanvas(canvas);
    const messages = [{
      role: "user",
      content: [
        { type: "image" },
        { type: "text", text: LOCAL_VISION_PROMPT }
      ]
    }];
    const prompt = processor.apply_chat_template(messages, { add_generation_prompt: true });
    const inputs = await processor(image, prompt, { add_special_tokens: false });
    const outputs = await model.generate({
      ...inputs,
      do_sample: false,
      max_new_tokens: LOCAL_VISION_MAX_GENERATION_TOKENS
    });
    const inputLength = inputs.input_ids.dims.at(-1);
    const generated = outputs.slice(null, [inputLength, null]);
    const decoded = processor.batch_decode(generated, { skip_special_tokens: true })[0] || "";
    const text = String(decoded).trim();
    if (!text) throw new Error("視覚モデルから説明を取得できませんでした。");
    return {
      text,
      modelId: LOCAL_VISION_MODEL_ID,
      width: canvas.width,
      height: canvas.height
    };
  } finally {
    analysisInProgress = false;
  }
}

export async function unloadLocalVisionModel() {
  if (loadingPromise) throw new Error("モデルの読み込み中は解放できません。");
  if (analysisInProgress) throw new Error("ページの解析中はモデルを解放できません。");
  if (!model) return false;
  const current = model;
  await current.dispose();
  if (model === current) {
    model = null;
    processor = null;
    rawImageClass = null;
  }
  return true;
}
