import { RAIMEI_MODEL } from "../src/chat-engine.js";

const PATH = "/__local_gemma_smoke";
const CONFIRMATION = "local-only-one-request";

// Each handler instance owns its one-request latch. The default export is one
// instance per Worker isolate; tests can create independent instances.

function textFromResult(result) {
  const content = result?.choices?.[0]?.message?.content;
  if (typeof content === "string" && content.trim()) return content.trim();
  if (Array.isArray(content)) {
    const joined = content
      .filter((part) => part?.type === "text" && typeof part.text === "string")
      .map((part) => part.text)
      .join("")
      .trim();
    if (joined) return joined;
  }
  return typeof result?.response === "string" ? result.response.trim() : "";
}

export function createGemmaSmokeHandler() {
  let smokeRequestClaimed = false;
  return async function handleGemmaSmokeRequest(request, env) {
  const url = new URL(request.url);
  if (url.hostname !== "127.0.0.1" && url.hostname !== "localhost") {
    return Response.json({ error: "LOCALHOST_ONLY" }, { status: 403 });
  }
  if (url.pathname !== PATH) return new Response("Not found", { status: 404 });
  if (request.method !== "POST") {
    return Response.json({ error: "METHOD_NOT_ALLOWED" }, { status: 405 });
  }
  if (request.headers.get("x-raimei-smoke-confirm") !== CONFIRMATION) {
    return Response.json({ error: "EXPLICIT_LOCAL_CONFIRMATION_REQUIRED" }, { status: 403 });
  }
  if (!env?.AI || typeof env.AI.run !== "function") {
    return Response.json({ error: "WORKERS_AI_BINDING_UNAVAILABLE" }, { status: 503 });
  }
  if (smokeRequestClaimed) {
    return Response.json({ error: "SMOKE_REQUEST_ALREADY_USED" }, { status: 409 });
  }

  // Claim synchronously before the first await so concurrent requests cannot both infer.
  smokeRequestClaimed = true;
  const startedAt = Date.now();
  try {
    const result = await env.AI.run(
      RAIMEI_MODEL,
      {
        messages: [{
          role: "user",
          content: "これは合成データによる接続確認です。「接続確認OK」と日本語で短く返してください。個人情報や外部情報は使わないでください。"
        }],
        max_completion_tokens: 128
      },
      { rejectIfBusy: true }
    );

    // Require provider-reported identity; a missing model field is not proof of the requested model.
    if (result?.model !== RAIMEI_MODEL) {
      return Response.json({
        error: "MODEL_ID_MISMATCH",
        requestedModel: RAIMEI_MODEL,
        reportedModel: typeof result?.model === "string" ? result.model.slice(0, 160) : null
      }, { status: 502 });
    }

    const answer = textFromResult(result);
    if (!answer) {
      return Response.json({
        error: "EMPTY_MODEL_RESPONSE",
        requestedModel: RAIMEI_MODEL,
        elapsedMs: Date.now() - startedAt
      }, { status: 502 });
    }
    return Response.json({
      status: "ok",
      requestedModel: RAIMEI_MODEL,
      reportedModel: result.model,
      answer,
      elapsedMs: Date.now() - startedAt
    });
  } catch (error) {
    const capacityBusy = String(error?.code ?? error?.error?.code ?? "") === "3040" ||
      /capacity temporarily exceeded/i.test(String(error?.message ?? ""));
    return Response.json({
      error: capacityBusy ? "AI_CAPACITY_BUSY" : "AI_INFERENCE_FAILED",
      requestedModel: RAIMEI_MODEL
    }, { status: capacityBusy ? 503 : 502 });
  }
  };
}

export const handleGemmaSmokeRequest = createGemmaSmokeHandler();

export default {
  fetch(request, env) {
    return handleGemmaSmokeRequest(request, env);
  }
};
