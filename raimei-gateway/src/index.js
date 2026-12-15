import { readBearerToken, verifyFirebaseIdToken } from "./auth.js";

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };

function json(body, status, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders }
  });
}

function allowedOrigin(origin, env) {
  const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map((item) => item.trim()).filter(Boolean);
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

export async function handleRequest(request, env) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin") || "";
  if (origin && !allowedOrigin(origin, env)) return json({ error: { code: "ORIGIN_NOT_ALLOWED" } }, 403);
  const cors = origin ? corsHeaders(origin) : {};

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }
  if (url.pathname === "/health" && request.method === "GET") {
    return json({ status: "ok", aiEnabled: false }, 200, cors);
  }
  if (url.pathname !== "/v1/chat" || request.method !== "POST") {
    return json({ error: { code: "NOT_FOUND" } }, 404, cors);
  }
  if (!env.FIREBASE_PROJECT_ID) {
    return json({ error: { code: "SERVER_NOT_CONFIGURED" } }, 503, cors);
  }
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 30000) return json({ error: { code: "PAYLOAD_TOO_LARGE" } }, 413, cors);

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
    typeof body.conversationId !== "string" ||
    body.conversationId.length < 1 ||
    body.conversationId.length > 128 ||
    typeof body.message !== "string" ||
    body.message.trim().length < 1 ||
    body.message.length > 20000
  ) {
    return json({ error: { code: "INVALID_REQUEST" } }, 400, cors);
  }

  let identity;
  try {
    identity = await verifyFirebaseIdToken(readBearerToken(request), env.FIREBASE_PROJECT_ID);
  } catch (error) {
    const code = error?.message === "AUTH_KEY_UNAVAILABLE" ? "AUTH_UNAVAILABLE" : "UNAUTHENTICATED";
    return json({ error: { code } }, code === "AUTH_UNAVAILABLE" ? 503 : 401, cors);
  }

  // AI is intentionally disabled until provider, privacy, retention, and teen-use
  // requirements are reviewed. Never forward or log the submitted message here.
  return json({
    error: { code: "AI_DISABLED", message: "AI接続はまだ有効化されていません。" },
    requestId: crypto.randomUUID(),
    authenticated: true
  }, 503, cors);
}

export default {
  fetch(request, env) {
    return handleRequest(request, env);
  }
};
