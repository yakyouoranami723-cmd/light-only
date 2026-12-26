import {
  LOCAL_AI_DIAGNOSTIC_PROMPT,
  LOCAL_AI_ENGINE_VERSION,
  LOCAL_AI_MAX_GENERATION_TOKENS,
  normalizeLocalAiProgress,
  summarizeLocalAiCapability,
  validateLocalAiTestPrompt
} from "./local-ai-schema.js";

const WEBLLM_IMPORT_URL = "https://esm.run/@mlc-ai/web-llm@" + LOCAL_AI_ENGINE_VERSION;
let engine = null;
let activeModelId = "";
let loadingPromise = null;
let generationInProgress = false;

export async function inspectLocalAiCapability() {
  const nav = globalThis.navigator;
  const secureContext = Boolean(globalThis.isSecureContext);
  if (!nav || !nav.gpu) {
    return summarizeLocalAiCapability({
      secureContext,
      webGpuAvailable: false,
      adapterAvailable: false,
      availableFeatures: [],
      crossOriginIsolated: Boolean(globalThis.crossOriginIsolated)
    });
  }

  let adapter = null;
  try {
    adapter = await nav.gpu.requestAdapter({ powerPreference: "low-power" });
  } catch {
    adapter = null;
  }

  const features = adapter?.features ? [...adapter.features] : [];
  const limits = adapter?.limits || {};
  let persistentStorage = false;
  try {
    persistentStorage = nav.storage?.persisted
      ? await nav.storage.persisted()
      : false;
  } catch {
    persistentStorage = false;
  }

  return summarizeLocalAiCapability({
    secureContext,
    webGpuAvailable: true,
    adapterAvailable: Boolean(adapter),
    shaderF16: features.includes("shader-f16"),
    maxBufferSize: Number(limits.maxBufferSize),
    maxStorageBufferBindingSize: Number(limits.maxStorageBufferBindingSize),
    availableFeatures: features,
    crossOriginIsolated: Boolean(globalThis.crossOriginIsolated),
    persistentStorage
  });
}

export async function loadLocalAiModel(onProgress = () => {}) {
  if (engine) return { modelId: activeModelId, alreadyLoaded: true };
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const capability = await inspectLocalAiCapability();
    if (!capability.canAttemptLocalInference) {
      throw new Error(capability.reasons.join(" ") || "この端末ではローカルAIを起動できません。");
    }

    onProgress({
      progress: 0,
      text: "WebLLM " + LOCAL_AI_ENGINE_VERSION + " を読み込み中..."
    });
    const webllm = await import(WEBLLM_IMPORT_URL);
    if (typeof webllm.CreateMLCEngine !== "function") {
      throw new Error("WebLLMエンジンを初期化できませんでした。");
    }

    const modelId = capability.selectedModelId;
    if (!Array.isArray(webllm.prebuiltAppConfig?.model_list)) {
      throw new Error("WebLLMのプリセットモデル一覧を取得できませんでした。");
    }
    const modelRecord = webllm.prebuiltAppConfig.model_list.find((item) => item.model_id === modelId);
    if (!modelRecord) {
      throw new Error("選択したモデルはこのWebLLMバージョンに含まれていません: " + modelId);
    }
    if (Array.isArray(modelRecord.required_features)) {
      const missingFeatures = modelRecord.required_features.filter(
        (feature) => !capability.availableFeatures.includes(feature)
      );
      if (missingFeatures.length) {
        throw new Error("このGPUに必要な機能がありません: " + missingFeatures.join(", "));
      }
    }
    if (Number.isFinite(modelRecord.buffer_size_required_bytes) &&
        Number.isFinite(capability.maxStorageBufferBindingSize) &&
        capability.maxStorageBufferBindingSize < modelRecord.buffer_size_required_bytes) {
      throw new Error(
        "GPUの最大ストレージバッファが不足しています。必要: " +
        Math.ceil(modelRecord.buffer_size_required_bytes / 1024 / 1024) +
        "MB / この端末: " +
        Math.floor(capability.maxStorageBufferBindingSize / 1024 / 1024) + "MB"
      );
    }
    const appConfig = {
      ...webllm.prebuiltAppConfig,
      cacheBackend: "indexeddb"
    };
    const loadedEngine = await webllm.CreateMLCEngine(modelId, {
      appConfig,
      initProgressCallback: (value) => onProgress(normalizeLocalAiProgress(value))
    });
    engine = loadedEngine;
    activeModelId = modelId;
    onProgress({ progress: 1, text: "端末内モデルの準備が完了しました。" });
    return { modelId, alreadyLoaded: false };
  })();

  try {
    return await loadingPromise;
  } catch (error) {
    engine = null;
    activeModelId = "";
    throw error;
  } finally {
    loadingPromise = null;
  }
}

export function isLocalAiModelLoaded() {
  return Boolean(engine);
}

export async function unloadLocalAiModel() {
  if (loadingPromise) {
    throw new Error("モデルの読み込み中は解放できません。");
  }
  if (generationInProgress) {
    throw new Error("試験生成中はモデルを解放できません。");
  }
  if (!engine) return false;
  const currentEngine = engine;
  await currentEngine.unload();
  if (engine === currentEngine) {
    engine = null;
    activeModelId = "";
  }
  return true;
}

export function getLoadedLocalAiModelId() {
  return activeModelId;
}

export async function runLocalAiTest() {
  const safePrompt = validateLocalAiTestPrompt(LOCAL_AI_DIAGNOSTIC_PROMPT);
  if (!engine) throw new Error("先に端末内モデルを読み込んでください。");
  if (generationInProgress) throw new Error("すでに試験生成を実行しています。");
  generationInProgress = true;
  const startedAt = performance.now();
  try {
    const result = await engine.chat.completions.create({
      messages: [
      {
        role: "system",
        content: [
          "あなたはRAIMEIの端末内AI動作確認用モデルです。",
          "日本語で簡潔に答えてください。",
          "確実でない情報は断定せず、不明点を明示してください。",
          "危険な作業や安全に関わる具体的な操作は案内せず、安全側の一般的な説明に留めてください。",
          "このテストの回答は通常の会話履歴に保存しません。"
        ].join("\n")
      },
      { role: "user", content: safePrompt }
      ],
      temperature: 0.25,
      max_tokens: LOCAL_AI_MAX_GENERATION_TOKENS
    });

    const text = String(result?.choices?.[0]?.message?.content || "").trim();
    if (!text) throw new Error("モデルから回答を取得できませんでした。");
    return {
      text,
      elapsedMs: Math.round(performance.now() - startedAt),
      modelId: activeModelId,
      usage: result?.usage || null
    };
  } finally {
    generationInProgress = false;
  }
}
