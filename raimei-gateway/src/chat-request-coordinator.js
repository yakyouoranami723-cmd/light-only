export const CHAT_REQUEST_LEASE_MS = 5 * 60 * 1000;
export const CHAT_REQUEST_COMPLETED_TTL_MS = 10 * 60 * 1000;

const STORAGE_PREFIX = "raimei-chat-request:";
const MAX_BODY_BYTES = 1024;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

function validRequestKey(value) {
  return typeof value === "string" &&
    value.length >= 3 &&
    value.length <= 260 &&
    /^[A-Za-z0-9_-]+:[A-Za-z0-9_-]+$/.test(value);
}

function validToken(value) {
  return typeof value === "string" &&
    value.length >= 16 &&
    value.length <= 128 &&
    /^[A-Za-z0-9_-]+$/.test(value);
}

/**
 * One SQLite-backed Durable Object coordinates request IDs for one Firebase
 * user. It stores only conversation/message identifiers, a random owner
 * token, a state and an expiry. It never receives prompt or message content.
 *
 * Each method uses short synchronous storage transactions only. Model
 * inference stays in the Gateway Worker and never runs while this object is
 * occupied by a network operation.
 */
export class ChatRequestCoordinatorCore {
  constructor(ctx) {
    if (!ctx?.storage?.transactionSync || !ctx?.storage?.kv) {
      throw new TypeError("CHAT_COORDINATOR_SQLITE_STORAGE_REQUIRED");
    }
    this.ctx = ctx;
  }

  async fetch(request) {
    if (request.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);

    const action = new URL(request.url).pathname;
    if (!["/claim", "/complete", "/release"].includes(action)) {
      return json({ error: "NOT_FOUND" }, 404);
    }

    if (Number(request.headers.get("content-length") || 0) > MAX_BODY_BYTES) {
      return json({ error: "PAYLOAD_TOO_LARGE" }, 413);
    }

    let body;
    try {
      const raw = await request.text();
      if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
        return json({ error: "PAYLOAD_TOO_LARGE" }, 413);
      }
      body = JSON.parse(raw);
    } catch {
      return json({ error: "INVALID_JSON" }, 400);
    }

    if (!validRequestKey(body?.requestKey) || !validToken(body?.token)) {
      return json({ error: "INVALID_REQUEST" }, 400);
    }

    const key = STORAGE_PREFIX + body.requestKey;
    const now = Date.now();

    if (action === "/claim") {
      const result = this.ctx.storage.transactionSync(() => {
        // Prune abandoned rows on the next claim. A Worker termination can
        // therefore leave only a temporary lease, never a permanent lock.
        for (const [storedKey, lease] of this.ctx.storage.kv.list({ prefix: STORAGE_PREFIX })) {
          if (!lease || !Number.isFinite(lease.expiresAt) || lease.expiresAt <= now) {
            this.ctx.storage.kv.delete(storedKey);
          }
        }

        const current = this.ctx.storage.kv.get(key);
        if (current && current.expiresAt > now) {
          if (current.state === "completed") {
            return { state: "completed", retryAfterMs: current.expiresAt - now };
          }
          return { state: "busy", retryAfterMs: current.expiresAt - now };
        }

        const expiresAt = now + CHAT_REQUEST_LEASE_MS;
        this.ctx.storage.kv.put(key, {
          token: body.token,
          state: "active",
          expiresAt
        });
        return { state: "acquired", expiresAt };
      });
      return json(result);
    }

    if (action === "/complete") {
      const completed = this.ctx.storage.transactionSync(() => {
        const current = this.ctx.storage.kv.get(key);
        if (!current || current.state !== "active" || current.token !== body.token) return false;
        this.ctx.storage.kv.put(key, {
          token: body.token,
          state: "completed",
          expiresAt: now + CHAT_REQUEST_COMPLETED_TTL_MS
        });
        return true;
      });
      return json({ completed });
    }

    const released = this.ctx.storage.transactionSync(() => {
      const current = this.ctx.storage.kv.get(key);
      if (!current || current.state !== "active" || current.token !== body.token) return false;
      this.ctx.storage.kv.delete(key);
      return true;
    });
    return json({ released });
  }
}
