const OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const FIRESTORE_ROOT = "https://firestore.googleapis.com/v1";
const serviceTokenCache = new WeakMap();
const TOKEN_REFRESH_SKEW_MS = 60000;
const MAX_CACHED_CREDENTIALS = 4;
function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function encodeJson(value) {
  return base64Url(new TextEncoder().encode(JSON.stringify(value)));
}

function decodePem(privateKey) {
  const base64 = String(privateKey || "")
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  if (!base64 || !/^[A-Za-z0-9+/=]+$/.test(base64)) {
    throw new Error("INVALID_SERVICE_ACCOUNT_KEY");
  }
  const binary = atob(base64);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function createSignedAssertion(clientEmail, privateKey, nowSeconds) {
  const header = encodeJson({ alg: "RS256", typ: "JWT" });
  const claims = encodeJson({
    iss: clientEmail,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: OAUTH_TOKEN_URL,
    iat: nowSeconds,
    exp: nowSeconds + 3600
  });
  const unsigned = header + "." + claims;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    decodePem(privateKey),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(unsigned)
  );
  return unsigned + "." + base64Url(new Uint8Array(signature));
}

function tokenCacheIdentity(fetcher) {
  const candidate = fetcher?.cacheKey;
  return candidate && (typeof candidate === "function" || typeof candidate === "object")
    ? candidate
    : fetcher;
}

async function credentialFingerprint(clientEmail, privateKey) {
  const input = new TextEncoder().encode(JSON.stringify([clientEmail, privateKey]));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", input));
  return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function getTokenCache(fetcher) {
  const identity = tokenCacheIdentity(fetcher);
  let cache = serviceTokenCache.get(identity);
  if (!cache) {
    cache = { tokens: new Map(), inFlight: new Map() };
    serviceTokenCache.set(identity, cache);
  }
  return cache;
}

function trimTokenCache(cache, nowMs) {
  for (const [key, value] of cache.tokens) {
    if (!value || value.expiresAt <= nowMs) cache.tokens.delete(key);
  }
  while (cache.tokens.size > MAX_CACHED_CREDENTIALS) {
    cache.tokens.delete(cache.tokens.keys().next().value);
  }
}

export async function getServiceAccountAccessToken({
  clientEmail,
  privateKey,
  fetcher = fetch,
  nowMs = Date.now()
}) {
  if (typeof clientEmail !== "string" || !clientEmail.includes("@") ||
      typeof privateKey !== "string" || privateKey.length < 100 ||
      typeof fetcher !== "function") {
    throw new Error("SERVICE_ACCOUNT_NOT_CONFIGURED");
  }

  const effectiveNowMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const cache = getTokenCache(fetcher);
  const fingerprint = await credentialFingerprint(clientEmail, privateKey);
  trimTokenCache(cache, effectiveNowMs);
  const cached = cache.tokens.get(fingerprint);
  if (cached && cached.expiresAt > effectiveNowMs) return cached.accessToken;
  const activeRequest = cache.inFlight.get(fingerprint);
  if (activeRequest) return activeRequest;

  const pending = (async () => {
    const assertion = await createSignedAssertion(
      clientEmail,
      privateKey,
      Math.floor(effectiveNowMs / 1000)
    );
    const response = await fetcher(OAUTH_TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion
      }).toString()
    });
    if (!response.ok) throw new Error("SERVICE_ACCOUNT_TOKEN_FAILED");
    const payload = await response.json();
    if (typeof payload?.access_token !== "string" || !payload.access_token ||
        !Number.isFinite(payload?.expires_in) || payload.expires_in <= 0) {
      throw new Error("SERVICE_ACCOUNT_TOKEN_INVALID");
    }

    // Cache by a SHA-256 fingerprint, not plaintext secrets. A rotated
    // Cloudflare secret selects a different entry immediately.
    const expiresAt = effectiveNowMs +
      Math.max(0, payload.expires_in * 1000 - TOKEN_REFRESH_SKEW_MS);
    if (expiresAt > effectiveNowMs) {
      cache.tokens.set(fingerprint, { accessToken: payload.access_token, expiresAt });
      trimTokenCache(cache, effectiveNowMs);
    }
    return payload.access_token;
  })();

  cache.inFlight.set(fingerprint, pending);
  try {
    return await pending;
  } finally {
    if (cache.inFlight.get(fingerprint) === pending) cache.inFlight.delete(fingerprint);
  }
}

function encodeDocumentPath(path) {
  const segments = String(path || "").split("/");
  if (!segments.length || segments.some((segment) =>
    !segment || segment.includes("/") || segment === "." || segment === ".."
  )) {
    throw new Error("INVALID_DOCUMENT_PATH");
  }
  return segments.map(encodeURIComponent).join("/");
}

export async function saveAssistantMessage({
  projectId,
  uid,
  conversationId,
  messageId,
  replyToMessageId,
  conversationUpdateTime,
  text,
  model,
  persona = "light",
  references = [],
  clientEmail,
  privateKey,
  fetcher = fetch,
  nowMs = Date.now()
}) {
  const accessToken = await getServiceAccountAccessToken({
    clientEmail,
    privateKey,
    fetcher,
    nowMs
  });
  const path = "users/" + uid + "/conversations/" + conversationId + "/messages/" + messageId;
  const parentPath = "users/" + uid + "/conversations/" + conversationId;
  const messageName = FIRESTORE_ROOT + "/projects/" + encodeURIComponent(projectId) +
    "/databases/(default)/documents/" + encodeDocumentPath(path);
  const parentName = FIRESTORE_ROOT + "/projects/" + encodeURIComponent(projectId) +
    "/databases/(default)/documents/" + encodeDocumentPath(parentPath);
  const commitUrl = FIRESTORE_ROOT + "/projects/" + encodeURIComponent(projectId) +
    "/databases/(default)/documents:commit";
  if (typeof conversationUpdateTime !== "string" || !conversationUpdateTime) {
    throw new Error("CONVERSATION_VERSION_UNAVAILABLE");
  }

  // Save the deterministic assistant message and touch the parent conversation
  // in one atomic commit. This keeps conversation recency accurate and lets
  // backup export detect an assistant reply added during snapshot capture.
  const response = await fetcher(commitUrl, {
    method: "POST",
    headers: {
      authorization: "Bearer " + accessToken,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: messageName,
            fields: {
              role: { stringValue: "assistant" },
              text: { stringValue: text },
              model: { stringValue: model },
              persona: { stringValue: persona },
              replyToMessageId: { stringValue: replyToMessageId },
              references: {
                arrayValue: {
                  values: (Array.isArray(references) ? references : []).slice(0, 8).map((reference) => ({
                    mapValue: {
                      fields: Object.fromEntries(
                        ["id", "scope", "title", "source", "certainty", "validity", "bandId"]
                          .filter((key) => typeof reference?.[key] === "string")
                          .map((key) => [key, { stringValue: reference[key].slice(0, key === "title" ? 120 : 500) }])
                      )
                    }
                  }))
                }
              },
              createdAt: { timestampValue: new Date(nowMs).toISOString() }
            }
          },
          currentDocument: { exists: false }
        },
        {
          transform: {
            document: parentName,
            fieldTransforms: [{ fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }]
          },
          currentDocument: { updateTime: conversationUpdateTime }
        }
      ]
    })
  });

  if (response.status === 409 || response.status === 400) {
    // A retry may have reached the Worker after the first response was stored.
    // Read the deterministic response document rather than creating a duplicate.
    const existingResponse = await fetcher(
      FIRESTORE_ROOT + "/projects/" + encodeURIComponent(projectId) +
      "/databases/(default)/documents/" + encodeDocumentPath(path),
      { headers: { authorization: "Bearer " + accessToken, accept: "application/json" } }
    );
    if (existingResponse.ok) {
      const [existing, existingConversationResponse] = await Promise.all([
        existingResponse.json(),
        fetcher(parentName, {
          headers: { authorization: "Bearer " + accessToken, accept: "application/json" }
        })
      ]);
      if (!existingConversationResponse.ok) throw new Error("ASSISTANT_MESSAGE_WRITE_FAILED");
      const existingConversation = await existingConversationResponse.json();
      const existingText = existing?.fields?.text?.stringValue;
      const existingPersona = existing?.fields?.persona?.stringValue;
      const existingReferences = (existing?.fields?.references?.arrayValue?.values || [])
        .slice(0, 8)
        .map((item) => item?.mapValue?.fields || {})
        .map((fields) => Object.fromEntries(
          ["id", "scope", "title", "source", "certainty", "validity", "bandId"]
            .map((key) => [key, fields[key]?.stringValue || ""])
        ))
        .filter((item) => item.id && item.title);
      if (existing?.fields?.role?.stringValue === "assistant" &&
          existing?.fields?.replyToMessageId?.stringValue === replyToMessageId &&
          typeof existingText === "string" && existingText.trim() &&
          existingConversation?.fields?.ownerUid?.stringValue === uid &&
          existingConversation?.fields?.status?.stringValue === "active") {
        return {
          messageId,
          text: existingText,
          persona: ["light", "oto"].includes(existingPersona) ? existingPersona : persona,
          references: existingReferences,
          reused: true
        };
      }
    }
    throw new Error("ASSISTANT_MESSAGE_WRITE_FAILED");
  }

  if (!response.ok) throw new Error("ASSISTANT_MESSAGE_WRITE_FAILED");
  return {
    messageId,
    text,
    persona,
    references: Array.isArray(references) ? references.slice(0, 8) : [],
    reused: false
  };
}
