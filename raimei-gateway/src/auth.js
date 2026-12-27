const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const CLOCK_SKEW_SECONDS = 60;
const UNKNOWN_KID_REFRESH_MS = 5000;
const jwksCache = new WeakMap();

function fetcherCacheIdentity(fetcher) {
  const candidate = fetcher?.cacheKey;
  return candidate && (typeof candidate === "function" || typeof candidate === "object")
    ? candidate
    : fetcher;
}

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function decodeJsonSegment(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

async function getJwksEntry(fetcher, kid) {
  const identity = fetcherCacheIdentity(fetcher);
  let entry = jwksCache.get(identity);
  if (!entry) {
    entry = {
      keys: [],
      expiresAt: 0,
      importedKeys: new Map(),
      refreshPromise: null,
      lastUnknownKidRefreshAt: 0
    };
    jwksCache.set(identity, entry);
  }

  const now = Date.now();
  const hasRequestedKey = entry.keys.some((key) => key?.kid === kid);
  const expired = entry.expiresAt <= now;
  const unknownKidRefreshAllowed =
    !hasRequestedKey && now - entry.lastUnknownKidRefreshAt >= UNKNOWN_KID_REFRESH_MS;

  if (expired || (!hasRequestedKey && unknownKidRefreshAllowed)) {
    if (!hasRequestedKey) entry.lastUnknownKidRefreshAt = now;
    if (!entry.refreshPromise) {
      entry.refreshPromise = (async () => {
        const response = await fetcher(JWKS_URL, { headers: { Accept: "application/json" } });
        if (!response.ok) throw new Error("AUTH_KEY_UNAVAILABLE");
        const keySet = await response.json();
        const cacheControl = response.headers?.get?.("cache-control") || "";
        const maxAge = Number(/max-age=(\\d+)/i.exec(cacheControl)?.[1] || 3600);
        entry.keys = Array.isArray(keySet.keys) ? keySet.keys : [];
        entry.expiresAt = Date.now() + Math.max(60, maxAge) * 1000;
        entry.importedKeys.clear();
      })();
    }
    const pending = entry.refreshPromise;
    try {
      await pending;
    } finally {
      if (entry.refreshPromise === pending) entry.refreshPromise = null;
    }
  } else if (entry.refreshPromise) {
    await entry.refreshPromise;
  }

  return entry;
}

async function getImportedKey(entry, jwk) {
  const cached = entry.importedKeys.get(jwk.kid);
  if (cached) return cached;
  const pending = crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
  entry.importedKeys.set(jwk.kid, pending);
  try {
    const key = await pending;
    entry.importedKeys.set(jwk.kid, key);
    return key;
  } catch (error) {
    if (entry.importedKeys.get(jwk.kid) === pending) entry.importedKeys.delete(jwk.kid);
    throw error;
  }
}

export async function verifyFirebaseIdToken(token, projectId, fetcher = fetch, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (typeof token !== "string" || token.length > 10000 || !projectId ||
      typeof fetcher !== "function") {
    throw new Error("INVALID_TOKEN");
  }
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("INVALID_TOKEN");

  let header;
  let claims;
  try {
    header = decodeJsonSegment(parts[0]);
    claims = decodeJsonSegment(parts[1]);
  } catch {
    throw new Error("INVALID_TOKEN");
  }
  if (header.alg !== "RS256" || typeof header.kid !== "string") {
    throw new Error("INVALID_TOKEN");
  }

  const cached = await getJwksEntry(fetcher, header.kid);
  const jwk = cached.keys.find((key) =>
    key?.kid === header.kid && key.alg === "RS256" && key.use === "sig"
  );
  if (!jwk) throw new Error("INVALID_TOKEN");

  const key = await getImportedKey(cached, jwk);
  const data = new TextEncoder().encode(parts[0] + "." + parts[1]);
  const validSignature = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    decodeBase64Url(parts[2]),
    data
  );
  if (!validSignature) throw new Error("INVALID_TOKEN");

  const issuer = "https://securetoken.google.com/" + projectId;
  if (
    claims.aud !== projectId ||
    claims.iss !== issuer ||
    typeof claims.sub !== "string" ||
    claims.sub.length === 0 ||
    claims.sub.length > 128 ||
    !Number.isFinite(claims.exp) ||
    !Number.isFinite(claims.iat) ||
    !Number.isFinite(claims.auth_time) ||
    claims.exp <= nowSeconds - CLOCK_SKEW_SECONDS ||
    claims.iat > nowSeconds + CLOCK_SKEW_SECONDS ||
    claims.auth_time > nowSeconds + CLOCK_SKEW_SECONDS
  ) {
    throw new Error("INVALID_TOKEN");
  }
  return { uid: claims.sub, claims };
}

export function readBearerToken(request) {
  const value = request.headers.get("authorization") || "";
  const match = /^Bearer\\s+(.+)$/i.exec(value);
  return match?.[1] || "";
}
