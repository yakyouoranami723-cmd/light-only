import { readBearerToken, verifyFirebaseIdToken } from "./auth.js";
import {
  getStringField,
  getUserScopedDocument,
  loadAuthorizedChatContext
} from "./firestore-rest.js";
import { choosePersona, generateRaimeiReply, RAIMEI_MODEL } from "./chat-engine.js";
import { saveAssistantMessage } from "./service-account.js";
import { maskConversationHistory } from "./pii-mask.js";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store"
};

/**
 * Give each upstream HTTP request its own abort scope. The caller's signal
 * (the incoming Worker request) is propagated, and each fetch is bounded by
 * a timeout. Workers AI binding inference is not a fetch and is not covered.
 */
export function createRequestScopedFetcher(fetchImpl = fetch, parentSignal = null, timeoutMs = 10000) {
  if (typeof fetchImpl !== "function") throw new TypeError("FETCH_IMPL_REQUIRED");
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new RangeError("FETCH_TIMEOUT_MUST_BE_POSITIVE");
  }

  return async function requestScopedFetch(input, init = {}) {
    const controller = new AbortController();
    const inputSignal = typeof Request !== "undefined" && input instanceof Request
      ? input.signal
      : null;
    const signals = [...new Set([parentSignal, init.signal, inputSignal].filter(Boolean))];
    const listeners = [];

    const abortFrom = (signal) => {
      if (controller.signal.aborted) return;
      const reason = signal.reason;
      controller.abort(reason instanceof Error
        ? reason
        : new DOMException("The upstream request was aborted", "AbortError"));
    };

    for (const signal of signals) {
      if (typeof signal.addEventListener !== "function") continue;
      if (signal.aborted) {
        abortFrom(signal);
        break;
      }
      const listener = () => abortFrom(signal);
      signal.addEventListener("abort", listener, { once: true });
      listeners.push([signal, listener]);
    }

    const timeout = setTimeout(() => {
      if (!controller.signal.aborted) {
        controller.abort(new DOMException("The upstream request timed out", "TimeoutError"));
      }
    }, timeoutMs);

    try {
      const response = await fetchImpl(input, { ...init, signal: controller.signal });
      // Keep the timeout and disconnect listener active until the complete
      // upstream body has arrived, not just until response headers are ready.
      if (!response || response.status === 0 || !response.body) return response || null;

      const reader = response.body.getReader();
      const chunks = [];
      let totalBytes = 0;
      const abortReader = () => {
        void reader.cancel(controller.signal.reason).catch(() => {});
      };
      controller.signal.addEventListener("abort", abortReader, { once: true });
      let bodyBytes;
      try {
        while (true) {
          if (controller.signal.aborted) throw controller.signal.reason;
          const { done, value } = await reader.read();
          if (controller.signal.aborted) throw controller.signal.reason;
          if (done) break;
          const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
          totalBytes += chunk.byteLength;
          if (totalBytes > 1_000_000) {
            await reader.cancel(new Error("UPSTREAM_RESPONSE_TOO_LARGE")).catch(() => {});
            throw new Error("UPSTREAM_RESPONSE_TOO_LARGE");
          }
          chunks.push(chunk);
        }
        bodyBytes = new Uint8Array(totalBytes);
        let offset = 0;
        for (const chunk of chunks) {
          bodyBytes.set(chunk, offset);
          offset += chunk.byteLength;
        }
      } finally {
        controller.signal.removeEventListener("abort", abortReader);
        try { reader.releaseLock(); } catch {}
      }

      // Fetch has already decoded content-encoding. These headers no longer
      // describe the re-materialized body, so remove them before constructing
      // the Response consumed by the JSON-only Gateway clients.
      const headers = new Headers(response.headers);
      headers.delete("content-encoding");
      headers.delete("content-length");
      return new Response(bodyBytes, {
        status: response.status,
        statusText: response.statusText,
        headers
      });
    } finally {
      clearTimeout(timeout);
      for (const [signal, listener] of listeners) {
        signal.removeEventListener("abort", listener);
      }
    }
  };
}

function json(body, status, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders }
  });
}

function allowedOrigin(origin, env) {
  const allowed = String(env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return Boolean(origin && allowed.includes(origin));
}

function corsHeaders(origin) {
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "POST, GET, OPTIONS",
    "access-control-allow-headers": "authorization, content-type",
    "vary": "Origin"
  };
}

function validId(value) {
  return typeof value === "string" &&
    value.length >= 1 &&
    value.length <= 128 &&
    /^[A-Za-z0-9_-]+$/.test(value);
}

function errorStatus(error) {
  switch (error?.message) {
    case "NOT_ACTIVE_MEMBER": return 403;
    case "CONVERSATION_NOT_AVAILABLE": return 404;
    case "MESSAGE_NOT_LATEST": return 409;
    case "MESSAGE_TOO_LONG": return 413;
    case "INVALID_DOCUMENT_PATH": return 400;
    default: return 503;
  }
}

function publicErrorCode(error) {
  switch (error?.message) {
    case "NOT_ACTIVE_MEMBER": return "NOT_AUTHORIZED_MEMBER";
    case "CONVERSATION_NOT_AVAILABLE": return "CONVERSATION_NOT_AVAILABLE";
    case "MESSAGE_NOT_LATEST": return "MESSAGE_NOT_LATEST";
    case "MESSAGE_TOO_LONG": return "MESSAGE_TOO_LONG";
    case "INVALID_DOCUMENT_PATH": return "INVALID_REQUEST";
    default: return "AUTHORIZATION_UNAVAILABLE";
  }
}

async function getPreviouslySavedReply({
  projectId,
  uid,
  conversationId,
  messageId,
  replyToMessageId,
  idToken,
  fetcher
}) {
  const document = await getUserScopedDocument({
    projectId,
    path: "users/" + uid + "/conversations/" + conversationId + "/messages/" + messageId,
    idToken,
    fetcher
  });
  if (!document) return null;
  if (
    getStringField(document, "role") !== "assistant" ||
    getStringField(document, "replyToMessageId") !== replyToMessageId
  ) {
    throw new Error("ASSISTANT_MESSAGE_CONFLICT");
  }
  const text = getStringField(document, "text");
  if (!text) return null;
  const storedPersona = getStringField(document, "persona");
  return {
    text,
    persona: ["light", "oto"].includes(storedPersona) ? storedPersona : "light"
  };
}

export async function handleRequest(request, env, dependencies = {}) {
  const fetcher = createRequestScopedFetcher(dependencies.fetcher || fetch, request.signal);
  const verifyToken = dependencies.verifyToken || verifyFirebaseIdToken;
  const loadContext = dependencies.loadContext || loadAuthorizedChatContext;
  const generateReply = dependencies.generateReply || generateRaimeiReply;
  const saveReply = dependencies.saveReply || saveAssistantMessage;
  const url = new URL(request.url);
  const origin = request.headers.get("origin") || "";

  if (origin && !allowedOrigin(origin, env)) {
    return json({ error: { code: "ORIGIN_NOT_ALLOWED" } }, 403);
  }
  const cors = origin ? corsHeaders(origin) : {};

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }
  if (url.pathname === "/health" && request.method === "GET") {
    return json({
      status: "ok",
      aiEnabled: env.AI_ENABLED === "true",
      model: RAIMEI_MODEL
    }, 200, cors);
  }
  if (url.pathname !== "/v1/chat" || request.method !== "POST") {
    return json({ error: { code: "NOT_FOUND" } }, 404, cors);
  }

  // This feature flag is intentionally off by default. Enabling it is a
  // separate deployment gate after provider terms, privacy, school approval,
  // retention, and abuse controls have been reviewed.
  if (env.AI_ENABLED !== "true") {
    return json({ error: { code: "AI_DISABLED" } }, 503, cors);
  }

  if (!env.FIREBASE_PROJECT_ID || !env.RAIMEI_CLUB_ID || !env.AI ||
      !env.RATE_LIMITER || typeof env.RATE_LIMITER.limit !== "function" ||
      !env.FIREBASE_SERVICE_ACCOUNT_EMAIL || !env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY ||
      !env.PSEUDONYMIZATION_HMAC_SECRET) {
    return json({ error: { code: "SERVER_NOT_CONFIGURED" } }, 503, cors);
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 30000) {
    return json({ error: { code: "PAYLOAD_TOO_LARGE" } }, 413, cors);
  }

  let body;
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > 30000) {
      return json({ error: { code: "PAYLOAD_TOO_LARGE" } }, 413, cors);
    }
    body = JSON.parse(rawBody);
  } catch {
    return json({ error: { code: "INVALID_JSON" } }, 400, cors);
  }

  if (
    !body ||
    !validId(body.conversationId) ||
    !validId(body.clientMessageId) ||
    (body.persona !== undefined && !["auto", "oto"].includes(body.persona))
  ) {
    return json({ error: { code: "INVALID_REQUEST" } }, 400, cors);
  }

  const idToken = readBearerToken(request);
  if (!idToken) return json({ error: { code: "UNAUTHENTICATED" } }, 401, cors);

  let identity;
  try {
    identity = await verifyToken(idToken, env.FIREBASE_PROJECT_ID, fetcher);
  } catch (error) {
    const code = error?.message === "AUTH_KEY_UNAVAILABLE"
      ? "AUTH_UNAVAILABLE"
      : "UNAUTHENTICATED";
    return json({ error: { code } }, code === "AUTH_UNAVAILABLE" ? 503 : 401, cors);
  }

  let context;
  try {
    context = await loadContext({
      projectId: env.FIREBASE_PROJECT_ID,
      clubId: env.RAIMEI_CLUB_ID,
      uid: identity.uid,
      idToken,
      conversationId: body.conversationId,
      clientMessageId: body.clientMessageId,
      fetcher
    });
  } catch (error) {
    return json({ error: { code: publicErrorCode(error) } }, errorStatus(error), cors);
  }

  // Idempotency: a client retry returns the existing assistant message rather
  // than spending model usage or adding another reply.
  try {
    const previousReply = await getPreviouslySavedReply({
      projectId: env.FIREBASE_PROJECT_ID,
      uid: identity.uid,
      conversationId: context.conversationId,
      messageId: context.assistantMessageId,
      replyToMessageId: body.clientMessageId,
      idToken,
      fetcher
    });
    if (previousReply) {
      return json({
        text: previousReply.text,
        persona: previousReply.persona,
        model: RAIMEI_MODEL,
        cached: true
      }, 200, cors);
    }
  } catch {
    return json({ error: { code: "CHAT_STATE_UNAVAILABLE" } }, 503, cors);
  }

  let rateLimit;
  try {
    rateLimit = await env.RATE_LIMITER.limit({ key: "raimei-chat:" + identity.uid });
  } catch {
    return json({ error: { code: "RATE_LIMIT_UNAVAILABLE" } }, 503, cors);
  }
  if (!rateLimit?.success) {
    return json({ error: { code: "RATE_LIMITED" } }, 429, cors);
  }

  const latestText = context.history[context.history.length - 1]?.content || "";
  const persona = choosePersona(
    body.persona || "auto",
    context.conversationMode,
    latestText
  );

  let protectedContext;
  try {
    protectedContext = await maskConversationHistory(context.history, {
      secret: env.PSEUDONYMIZATION_HMAC_SECRET,
      scope: identity.uid + "\u0000" + context.conversationId
    });
  } catch {
    return json({ error: { code: "PRIVACY_PROCESSING_UNAVAILABLE" } }, 503, cors);
  }

  let replyText;
  try {
    const maskedReply = await generateReply(env.AI, protectedContext.history, persona);
    replyText = protectedContext.restoreText(maskedReply);
  } catch {
    return json({ error: { code: "AI_INFERENCE_FAILED" } }, 503, cors);
  }

  // Re-check membership, conversation ownership/state, and latest message
  // after inference so a revoked member or archived conversation is not saved.
  try {
    const refreshed = await loadContext({
      projectId: env.FIREBASE_PROJECT_ID,
      clubId: env.RAIMEI_CLUB_ID,
      uid: identity.uid,
      idToken,
      conversationId: body.conversationId,
      clientMessageId: body.clientMessageId,
      fetcher
    });
    if (refreshed.assistantMessageId !== context.assistantMessageId) {
      throw new Error("MESSAGE_NOT_LATEST");
    }
  } catch (error) {
    return json({ error: { code: publicErrorCode(error) } }, errorStatus(error), cors);
  }

  let saved;
  try {
    saved = await saveReply({
      projectId: env.FIREBASE_PROJECT_ID,
      uid: identity.uid,
      conversationId: context.conversationId,
      messageId: context.assistantMessageId,
      replyToMessageId: body.clientMessageId,
      text: replyText,
      model: RAIMEI_MODEL,
      persona,
      clientEmail: env.FIREBASE_SERVICE_ACCOUNT_EMAIL,
      privateKey: env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY,
      fetcher
    });
  } catch {
    return json({ error: { code: "ASSISTANT_SAVE_FAILED" } }, 503, cors);
  }

  return json({
    text: typeof saved?.text === "string" ? saved.text : replyText,
    persona: ["light", "oto"].includes(saved?.persona) ? saved.persona : persona,
    model: RAIMEI_MODEL,
    cached: saved?.reused === true
  }, 200, cors);
}

export default {
  fetch(request, env) {
    return handleRequest(request, env);
  }
};
