import {
  LOCAL_AI_DIAGNOSTIC_PROMPT,
  LOCAL_AI_ENGINE_VERSION,
  LOCAL_AI_MAX_GENERATION_TOKENS,
  LOCAL_AI_MODEL_ID_F16,
  LOCAL_AI_MODEL_ID_F32,
  normalizeLocalAiProgress,
  summarizeLocalAiCapability,
  validateLocalAiTestPrompt
} from "./local-ai-schema.js";

const WEBLLM_IMPORT_URL = "https://esm.run/@mlc-ai/web-llm@" + LOCAL_AI_ENGINE_VERSION;
let engine = null;
let activeModelId = "";
let loadingPromise = null;

export async function inspectLocalAiCapability() {
  const nav = globalThis.navigator;
  const secureContext = Boolean(globalThis.isSecureContext);
  if (!nav || !nav.gpu) {
    return summarizeLocalAiCapability({
      secureContext,
      webGpuAvailable: false,
      adapterAvailable: false,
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
    const loadedEngine = await webllm.CreateMLCEngine(modelId, {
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

export function getLoadedLocalAiModelId() {
  return activeModelId;
}

export async function runLocalAiTest(prompt = LOCAL_AI_DIAGNOSTIC_PROMPT) {
  const safePrompt = validateLocalAiTestPrompt(prompt);
  if (!engine) throw new Error("先に端末内モデルを読み込んでください。");
  const startedAt = performance.now();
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
}
