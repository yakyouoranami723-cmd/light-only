import { readBearerToken, verifyFirebaseIdToken } from "./auth.js";
import {
  getStringField,
  getUserScopedDocument,
  loadAuthorizedChatContext,
  loadAuthorizedChatSnapshot,
  searchClubKnowledgeRecords
} from "./firestore-rest.js";
import {
  choosePersona,
  generateRaimeiReply,
  isWorkersAiCapacityError,
  RAIMEI_MODEL
} from "./chat-engine.js";
import { getServiceAccountAccessToken, saveAssistantMessage } from "./service-account.js";
import { maskConversationHistory, maskReferenceMetadata, maskAssistantText } from "./pii-mask.js";
import { selectContextRecords, formatRetrievedEvidence } from "./context-retrieval.js";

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

  const scopedFetch = async function requestScopedFetch(input, init = {}) {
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
  // Per-request abort wrappers share caches only when they use the same
  // underlying transport; cancellation scopes remain request-local.
  scopedFetch.cacheKey = fetchImpl;
  return scopedFetch;
}

function json(body, status, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders }
  });
}

function buildServerTimingHeaders(phaseTimings, requestStartedAt) {
  const metrics = Object.entries(phaseTimings)
    .filter(([, duration]) => Number.isFinite(duration) && duration >= 0)
    .map(([name, duration]) => name + ";dur=" + duration.toFixed(1));
  metrics.push("total;dur=" + Math.max(0, performance.now() - requestStartedAt).toFixed(1));
  return {
    "server-timing": metrics.join(", "),
    "access-control-expose-headers": "server-timing"
  };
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
    "access-control-expose-headers": "server-timing",
    "vary": "Origin"
  };
}

function validId(value) {
  return typeof value === "string" &&
    value.length >= 1 &&
    value.length <= 128 &&
    /^[A-Za-z0-9_-]+$/.test(value);
}

async function coordinatorAction(lock, action) {
  const response = await lock.stub.fetch("https://raimei-chat-coordinator/" + action, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      requestKey: lock.requestKey,
      token: lock.token
    })
  });
  if (!response?.ok) throw new Error("CHAT_COORDINATOR_UNAVAILABLE");
  return response.json();
}

export async function acquireChatRequestLock(env, uid, conversationId, messageId, signal = null) {
  const namespace = env?.CHAT_REQUEST_LOCKS;
  if (!namespace || typeof namespace.idFromName !== "function" ||
      typeof namespace.get !== "function" || typeof uid !== "string" || !uid) {
    throw new Error("CHAT_COORDINATOR_UNAVAILABLE");
  }
  const stub = namespace.get(namespace.idFromName(uid));
  const lock = {
    stub,
    requestKey: conversationId + ":" + messageId,
    token: crypto.randomUUID()
  };
  const response = await stub.fetch("https://raimei-chat-coordinator/claim", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      requestKey: lock.requestKey,
      token: lock.token
    }),
    ...(signal ? { signal } : {})
  });
  if (!response?.ok) throw new Error("CHAT_COORDINATOR_UNAVAILABLE");
  const result = await response.json();
  if (!["acquired", "busy", "completed"].includes(result?.state)) {
    throw new Error("CHAT_COORDINATOR_UNAVAILABLE");
  }
  return { ...lock, state: result.state, retryAfterMs: result.retryAfterMs || 0 };
}

export async function completeChatRequestLock(lock) {
  return coordinatorAction(lock, "complete");
}

export async function releaseChatRequestLock(lock) {
  return coordinatorAction(lock, "release");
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

function getStoredReferences(document) {
  const values = document?.fields?.references?.arrayValue?.values;
  if (!Array.isArray(values)) return [];
  return values.slice(0, 8).map((item) => {
    const fields = item?.mapValue?.fields || {};
    const result = {};
    for (const key of ["id", "scope", "title", "source", "certainty", "validity", "bandId"]) {
      const value = fields[key]?.stringValue;
      if (typeof value === "string") result[key] = value;
    }
    return result;
  }).filter((item) => item.id && item.title && ["club", "band", "personal"].includes(item.scope));
}

export function inferTemporalIntent(text) {
  const value = String(text || "").normalize("NFKC");
  // Comparison questions need both historical and current records. A
  // historical-only filter would hide the current side of the comparison.
  const comparesTimeframes =
    /(?:現行|現在|今|新旧|変更前後).{0,24}(?:旧|過去|以前|昔|違い|比較)|(?:旧|過去|以前|昔).{0,24}(?:現行|現在|今|違い|比較)|旧版と現行版|現行版と旧版|新旧比較|変更前後/u.test(value);
  if (comparesTimeframes) return "any";
  return /(以前|過去|昔|昨年|去年|旧版|当時|前の設定|過去の記録|履歴)/u.test(value)
    ? "past"
    : "current";
}

async function getPreviouslySavedReply({
  projectId,
  uid,
  conversationId,
  messageId,
  replyToMessageId,
  idToken,
  fetcher,
  history,
  pseudonymizationSecret,
  savedDocument = null
}) {
  const document = savedDocument || await getUserScopedDocument({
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
  const protectedHistory = await maskConversationHistory(history, {
    secret: pseudonymizationSecret,
    scope: uid + "\\u0000" + conversationId
  });
  const safeText = protectedHistory.restoreText(
    await maskAssistantText(text, protectedHistory.maskText)
  );
  const references = await maskReferenceMetadata(getStoredReferences(document), {
    maskText: protectedHistory.maskText
  });
  return {
    text: safeText,
    persona: ["light", "oto"].includes(storedPersona) ? storedPersona : "light",
    references
  };
}

export async function handleRequest(request, env, dependencies = {}) {
  const requestStartedAt = performance.now();
  const phaseTimings = {};
  const fetchImpl = dependencies.fetcher || fetch;
  const fetcher = createRequestScopedFetcher(fetchImpl, request.signal);
  // Long-lived credential-cache work must not inherit an individual browser
  // request's cancellation signal. Otherwise one disconnected client can
  // abort a shared JWKS/OAuth refresh awaited by other requests.
  const cacheFetcher = createRequestScopedFetcher(fetchImpl);
  const verifyToken = dependencies.verifyToken || verifyFirebaseIdToken;
  const loadContext = dependencies.loadContext || loadAuthorizedChatContext;
  const loadCompletionContext = dependencies.loadCompletionContext ||
    (dependencies.loadContext ? loadContext : loadAuthorizedChatSnapshot);
  const generateReply = dependencies.generateReply || generateRaimeiReply;
  const saveReply = dependencies.saveReply || saveAssistantMessage;
  const warmServiceAccountToken = dependencies.warmServiceAccountToken || getServiceAccountAccessToken;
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
      !env.PSEUDONYMIZATION_HMAC_SECRET ||
      !env.CHAT_REQUEST_LOCKS || typeof env.CHAT_REQUEST_LOCKS.idFromName !== "function" ||
      typeof env.CHAT_REQUEST_LOCKS.get !== "function") {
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

  const authStartedAt = performance.now();
  let identity;
  try {
    identity = await verifyToken(idToken, env.FIREBASE_PROJECT_ID, cacheFetcher);
  } catch (error) {
    const code = error?.message === "AUTH_KEY_UNAVAILABLE"
      ? "AUTH_UNAVAILABLE"
      : "UNAUTHENTICATED";
    return json({ error: { code } }, code === "AUTH_UNAVAILABLE" ? 503 : 401, cors);
  }

  phaseTimings.auth = performance.now() - authStartedAt;
  const contextStartedAt = performance.now();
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

  phaseTimings.context = performance.now() - contextStartedAt;

  // The latest-message query already contains the exact assistant document
  // on a completed retry. Reuse it directly; ordinary new turns avoid an
  // additional Firestore GET that could only return 404.
  if (context.completedAssistantMessage) {
    try {
      const previousReply = await getPreviouslySavedReply({
        projectId: env.FIREBASE_PROJECT_ID,
        uid: identity.uid,
        conversationId: context.conversationId,
        messageId: context.assistantMessageId,
        replyToMessageId: body.clientMessageId,
        idToken,
        fetcher,
        history: context.history,
        pseudonymizationSecret: env.PSEUDONYMIZATION_HMAC_SECRET,
        savedDocument: context.completedAssistantMessage
      });
      if (previousReply) {
        return json({
          text: previousReply.text,
          persona: previousReply.persona,
          model: RAIMEI_MODEL,
          cached: true,
          references: previousReply.references
        }, 200, { ...cors, ...buildServerTimingHeaders(phaseTimings, requestStartedAt) });
      }
    } catch {
      return json({ error: { code: "CHAT_STATE_UNAVAILABLE" } }, 503, cors);
    }
  }

  // Claim a per-user/per-message lease before retrieval and model inference.
  // The completed marker closes the race where the first saved-reply lookup
  // happened immediately before a concurrent request persisted its answer.
  let requestLock;
  try {
    const acquire = dependencies.acquireRequestLock || acquireChatRequestLock;
    requestLock = await acquire(
      env, identity.uid, context.conversationId, body.clientMessageId, request.signal
    );
  } catch {
    return json({ error: { code: "CHAT_COORDINATOR_UNAVAILABLE" } }, 503, cors);
  }

  if (requestLock.state === "busy") {
    return json(
      { error: { code: "CHAT_REPLY_IN_PROGRESS" } },
      409,
      { ...cors, "retry-after": "2" }
    );
  }

  if (requestLock.state === "completed") {
    try {
      const completedReply = await getPreviouslySavedReply({
        projectId: env.FIREBASE_PROJECT_ID,
        uid: identity.uid,
        conversationId: context.conversationId,
        messageId: context.assistantMessageId,
        replyToMessageId: body.clientMessageId,
        idToken,
        fetcher,
        history: context.history,
        pseudonymizationSecret: env.PSEUDONYMIZATION_HMAC_SECRET
      });
      if (completedReply) {
        return json({
          text: completedReply.text,
          persona: completedReply.persona,
          model: RAIMEI_MODEL,
          cached: true,
          references: completedReply.references
        }, 200, { ...cors, ...buildServerTimingHeaders(phaseTimings, requestStartedAt) });
      }
    } catch {
      return json({ error: { code: "CHAT_STATE_UNAVAILABLE" } }, 503, cors);
    }
    return json(
      { error: { code: "CHAT_REPLY_IN_PROGRESS" } },
      409,
      { ...cors, "retry-after": "2" }
    );
  }

  if (requestLock.state !== "acquired") {
    return json({ error: { code: "CHAT_COORDINATOR_UNAVAILABLE" } }, 503, cors);
  }

  let assistantSaved = false;
  try {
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
  
    // Persistent knowledge is read only when this independent server flag is
    // explicitly enabled. Personal and band scopes are never requested here.
    const knowledgeStartedAt = performance.now();
    let retrievedEvidence = { text: "", references: [], includedCount: 0, omittedCount: 0 };
    if (env.RAIMEI_CLUB_KNOWLEDGE_RETRIEVAL === "true") {
      try {
        const records = await searchClubKnowledgeRecords({
          projectId: env.FIREBASE_PROJECT_ID,
          clubId: env.RAIMEI_CLUB_ID,
          idToken,
          queryText: latestText,
          fetcher,
          maxResults: 25
        });
        const selected = selectContextRecords({
          query: latestText,
          records,
          policy: { enabledScopes: ["club"] },
          viewerIsActiveClubMember: true,
          temporalIntent: inferTemporalIntent(latestText),
          topK: 5,
          includeUncertain: false
        });
        const conversationCharacters = context.history.reduce((total, item) => total + item.content.length, 0);
        const remainingEvidenceCharacters = Math.max(0, Math.min(8000, 20000 - conversationCharacters));
        retrievedEvidence = formatRetrievedEvidence(selected, {
          maxCharacters: remainingEvidenceCharacters
        });
      } catch {
        return json({ error: { code: "CONTEXT_RETRIEVAL_UNAVAILABLE" } }, 503, cors);
      }
    }
  
    phaseTimings.knowledge = performance.now() - knowledgeStartedAt;

    // Pseudonymize the transcript and retrieved source text in one request scope
    // so matching people receive the same token in both places.
    const privacyStartedAt = performance.now();
    let protectedContext;
    let maskedEvidence = null;
    let safeReferences = [];
    try {
      protectedContext = await maskConversationHistory(context.history, {
        secret: env.PSEUDONYMIZATION_HMAC_SECRET,
        scope: identity.uid + "\\u0000" + context.conversationId
      });
      if (retrievedEvidence.text) {
        // Source-only PII uses the same pseudonym IDs but is not eligible for
        // restoration into the reply unless the user also supplied that value.
        maskedEvidence = await protectedContext.maskText(retrievedEvidence.text);
      }
      safeReferences = await maskReferenceMetadata(retrievedEvidence.references, {
        maskText: protectedContext.maskText
      });
    } catch {
      return json({ error: { code: "PRIVACY_PROCESSING_UNAVAILABLE" } }, 503, cors);
    }
    phaseTimings.privacy = performance.now() - privacyStartedAt;
    const maskedHistory = protectedContext.history;

    // Start the service-account token request before model inference. The
    // save path uses the same isolate cache and in-flight promise, so a cold
    // Worker can overlap OAuth latency with generation without delaying it.
    // A failed warmup is intentionally non-fatal; saveAssistantMessage retries
    // through its normal error path if the credential endpoint is unavailable.
    try {
      const warmup = warmServiceAccountToken({
        clientEmail: env.FIREBASE_SERVICE_ACCOUNT_EMAIL,
        privateKey: env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY,
        fetcher: cacheFetcher
      });
      void Promise.resolve(warmup).catch(() => null);
    } catch {
      // Synchronous test adapters or unexpected wrappers are non-fatal too.
    }

    const inferenceStartedAt = performance.now();
    let replyText;
    try {
      const maskedReply = await generateReply(env.AI, maskedHistory, persona, maskedEvidence);
      // Defense in depth: the model can still emit an identifier even when the
      // request context was masked. Mask new output before restoring only
      // user-authored identifiers.
      const privacyCheckedReply = await maskAssistantText(maskedReply, protectedContext.maskText);
      replyText = protectedContext.restoreText(privacyCheckedReply);
    } catch (error) {
      if (isWorkersAiCapacityError(error)) {
        return json({ error: { code: "AI_CAPACITY_BUSY" } }, 503, cors);
      }
      if (error?.message === "AI_OUTPUT_TRUNCATED") {
        return json({ error: { code: "AI_OUTPUT_TRUNCATED" } }, 502, cors);
      }
      return json({ error: { code: "AI_INFERENCE_FAILED" } }, 503, cors);
    }
  
    phaseTimings.inference = performance.now() - inferenceStartedAt;

    // Workers AI binding inference does not expose a documented AbortSignal
    // option. If the client disconnects while inference is running, the model
    // work may still finish. Use a fresh bounded fetch scope for the final
    // authorization re-check and deterministic save so a completed answer is
    // not discarded solely because the response socket closed. A later retry
    // can then read the saved assistant message without another inference.
    const completionFetcher = createRequestScopedFetcher(dependencies.fetcher || fetch);
  
    // Re-check membership, conversation ownership/state, and latest message
    // after inference so a revoked member or archived conversation is not saved.
    const revalidationStartedAt = performance.now();
    let completionConversationUpdateTime = "";
    try {
      const refreshed = await loadCompletionContext({
        projectId: env.FIREBASE_PROJECT_ID,
        clubId: env.RAIMEI_CLUB_ID,
        uid: identity.uid,
        idToken,
        conversationId: body.conversationId,
        clientMessageId: body.clientMessageId,
        fetcher: completionFetcher
      });
      if (refreshed.assistantMessageId !== context.assistantMessageId) {
        throw new Error("MESSAGE_NOT_LATEST");
      }
      if (typeof refreshed.conversationUpdateTime !== "string" || !refreshed.conversationUpdateTime) {
        throw new Error("CONVERSATION_VERSION_UNAVAILABLE");
      }
      completionConversationUpdateTime = refreshed.conversationUpdateTime;
    } catch (error) {
      return json({ error: { code: publicErrorCode(error) } }, errorStatus(error), cors);
    }
  
    phaseTimings.revalidate = performance.now() - revalidationStartedAt;
    const persistenceStartedAt = performance.now();
    let saved;
    try {
      saved = await saveReply({
        projectId: env.FIREBASE_PROJECT_ID,
        uid: identity.uid,
        conversationId: context.conversationId,
        messageId: context.assistantMessageId,
        replyToMessageId: body.clientMessageId,
        conversationUpdateTime: completionConversationUpdateTime,
        text: replyText,
        model: RAIMEI_MODEL,
        persona,
        references: safeReferences,
        clientEmail: env.FIREBASE_SERVICE_ACCOUNT_EMAIL,
        privateKey: env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY,
        fetcher: completionFetcher
      });
    } catch {
      return json({ error: { code: "ASSISTANT_SAVE_FAILED" } }, 503, cors);
    }
  
    // The assistant reply is durable now. Mark completion before returning so
    // late retries re-read Firestore rather than starting another inference.
    assistantSaved = true;
    try {
      const complete = dependencies.completeRequestLock || completeChatRequestLock;
      await complete(requestLock);
    } catch {
      // If the completion marker cannot be stored, preserve the active lease
      // until expiry rather than opening an immediate duplicate-inference gap.
    }
  
    phaseTimings.persist = performance.now() - persistenceStartedAt;
    const outputStartedAt = performance.now();
    let responseText = replyText;
    let responseReferences = safeReferences;
    try {
      // A create-only conflict can return an already-stored assistant message.
      // Re-mask that value too: it may have been created by an older code path
      // before the current output-redaction boundary was deployed.
      if (typeof saved?.text === "string") {
        responseText = protectedContext.restoreText(
          await maskAssistantText(saved.text, protectedContext.maskText)
        );
      }
      if (Array.isArray(saved?.references)) {
        responseReferences = await maskReferenceMetadata(saved.references, {
          maskText: protectedContext.maskText
        });
      }
    } catch {
      return json({ error: { code: "PRIVACY_PROCESSING_UNAVAILABLE" } }, 503, cors);
    }
  
    phaseTimings.output = performance.now() - outputStartedAt;
    return json({
      text: responseText,
      persona: ["light", "oto"].includes(saved?.persona) ? saved.persona : persona,
      model: RAIMEI_MODEL,
      cached: saved?.reused === true,
      references: responseReferences
    }, 200, { ...cors, ...buildServerTimingHeaders(phaseTimings, requestStartedAt) });
  } finally {
    if (!assistantSaved) {
      try {
        const release = dependencies.releaseRequestLock || releaseChatRequestLock;
        await release(requestLock);
      } catch {
        // A failed release is recovered by the bounded lease expiry.
      }
    }
  }
}

export default {
  fetch(request, env) {
    return handleRequest(request, env);
  }
};
