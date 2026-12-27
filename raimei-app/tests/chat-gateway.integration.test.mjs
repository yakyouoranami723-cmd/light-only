import test from "node:test";
import assert from "node:assert/strict";
import { requestRaimeiChatReply } from "../src/chat-gateway.js";
import { handleRequest } from "../../raimei-gateway/src/index.js";

const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const USER_TEXT = "ミキサーのゲイン設定を確認したい";
const USER_ID_TOKEN = "synthetic-firebase-id-token-for-contract-test";
const ALLOWED_ORIGIN = "https://raimei.example";

function createSyntheticGateway() {
  const calls = {
    verifiedToken: 0,
    receivedToken: null,
    loadedContext: 0,
    generated: 0,
    saved: 0,
    rateLimited: 0,
    completedLock: 0
  };
  const aiBinding = Object.freeze({ synthetic: true });
  const env = {
    AI_ENABLED: "true",
    FIREBASE_PROJECT_ID: "raimei-test",
    RAIMEI_CLUB_ID: "light-music-club",
    FIREBASE_SERVICE_ACCOUNT_EMAIL: "raimei-test@example.invalid",
    FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY: "synthetic-test-only-private-key",
    PSEUDONYMIZATION_HMAC_SECRET: "synthetic-test-secret-with-more-than-thirty-two-bytes",
    ALLOWED_ORIGINS: ALLOWED_ORIGIN,
    AI: aiBinding,
    RATE_LIMITER: {
      async limit({ key }) {
        calls.rateLimited += 1;
        assert.equal(key, "raimei-chat:synthetic-uid");
        return { success: true };
      }
    },
    CHAT_REQUEST_LOCKS: {
      idFromName(uid) { return uid; },
      get() { return { fetch: async () => Response.json({ state: "acquired" }) }; }
    }
  };
  const dependencies = {
    fetcher: async () => new Response("unexpected network request", { status: 500 }),
    verifyToken: async (token) => {
      calls.verifiedToken += 1;
      calls.receivedToken = token;
      return { uid: "synthetic-uid", claims: {} };
    },
    loadContext: async ({ uid, conversationId, clientMessageId }) => {
      calls.loadedContext += 1;
      assert.equal(uid, "synthetic-uid");
      assert.equal(conversationId, "conversation-1");
      assert.equal(clientMessageId, "message-1");
      return {
        uid,
        conversationId,
        conversationMode: "auto",
        conversationUpdateTime: "2026-12-27T09:00:00.000000Z",
        assistantMessageId: "assistant_message-1",
        history: [{ role: "user", content: USER_TEXT }]
      };
    },
    loadCompletionContext: async ({ uid, conversationId, clientMessageId }) => {
      assert.equal(uid, "synthetic-uid");
      assert.equal(conversationId, "conversation-1");
      assert.equal(clientMessageId, "message-1");
      return {
        assistantMessageId: "assistant_message-1",
        conversationUpdateTime: "2026-12-27T09:00:00.000000Z"
      };
    },
    acquireRequestLock: async () => ({ state: "acquired", token: "synthetic-lock-token" }),
    completeRequestLock: async () => { calls.completedLock += 1; },
    releaseRequestLock: async () => {},
    warmServiceAccountToken: async () => {},
    generateReply: async (binding, history, persona, evidence) => {
      calls.generated += 1;
      assert.strictEqual(binding, aiBinding);
      assert.deepEqual(history, [{ role: "user", content: USER_TEXT }]);
      assert.equal(persona, "oto");
      assert.equal(evidence, null);
      return "入力ゲインは、音割れしない範囲で適正レベルに調整します。";
    },
    saveReply: async (reply) => {
      calls.saved += 1;
      assert.equal(reply.model, MODEL);
      assert.equal(reply.persona, "oto");
      assert.equal(reply.text, "入力ゲインは、音割れしない範囲で適正レベルに調整します。");
      assert.equal(reply.replyToMessageId, "message-1");
      return {
        text: reply.text,
        persona: reply.persona,
        references: [],
        reused: false
      };
    }
  };

  return { calls, env, dependencies };
}

test("PWA chat client completes a synthetic CORS-enabled roundtrip through the Gateway handler", async () => {
  const synthetic = createSyntheticGateway();
  let preflightResponse;
  let postResponse;
  let gatewayPayload;
  let result;
  let clientError = null;
  try {
    result = await requestRaimeiChatReply({
    gatewayUrl: "https://raimei-gateway.example",
    getIdToken: async () => USER_ID_TOKEN,
    conversationId: "conversation-1",
    clientMessageId: "message-1",
    persona: "oto",
    fetcher: async (url, init) => {
      assert.equal(url, "https://raimei-gateway.example/v1/chat");

      // A browser performs an OPTIONS preflight for the Authorization header
      // and JSON content type before the cross-origin POST.
      preflightResponse = await handleRequest(new Request(url, {
        method: "OPTIONS",
        headers: {
          origin: ALLOWED_ORIGIN,
          "access-control-request-method": "POST",
          "access-control-request-headers": "authorization, content-type"
        }
      }), synthetic.env, synthetic.dependencies);
      assert.equal(preflightResponse.status, 204);
      assert.equal(preflightResponse.headers.get("access-control-allow-origin"), ALLOWED_ORIGIN);
      assert.equal(preflightResponse.headers.get("access-control-allow-methods"), "POST, GET, OPTIONS");
      assert.equal(preflightResponse.headers.get("access-control-allow-headers"), "authorization, content-type");

      const headers = new Headers(init.headers);
      headers.set("origin", ALLOWED_ORIGIN);
      const gatewayRequest = new Request(url, { ...init, headers });
      assert.equal(gatewayRequest.headers.get("authorization"), "Bearer " + USER_ID_TOKEN);
      postResponse = await handleRequest(gatewayRequest, synthetic.env, synthetic.dependencies);
      gatewayPayload = await postResponse.clone().json();
      assert.equal(postResponse.headers.get("access-control-allow-origin"), ALLOWED_ORIGIN);
      return postResponse;
    }
  });
  } catch (error) {
    clientError = error;
  }

  assert.equal(preflightResponse.status, 204);
  assert.equal(postResponse.status, 200, "Gateway response: " + JSON.stringify(gatewayPayload) + "; client error: " + String(clientError));
  assert.equal(clientError, null, String(clientError));
  assert.deepEqual(result, {
    text: "入力ゲインは、音割れしない範囲で適正レベルに調整します。",
    persona: "oto",
    model: MODEL,
    cached: false,
    references: []
  });
  assert.deepEqual(synthetic.calls, {
    verifiedToken: 1,
    receivedToken: USER_ID_TOKEN,
    loadedContext: 1,
    generated: 1,
    saved: 1,
    rateLimited: 1,
    completedLock: 1
  });
});


test("PWA receives a Gateway membership rejection before model inference", async () => {
  const synthetic = createSyntheticGateway();
  const loadContext = synthetic.dependencies.loadContext;
  synthetic.dependencies.loadContext = async (input) => {
    await loadContext(input);
    throw new Error("NOT_ACTIVE_MEMBER");
  };

  let gatewayResponse;
  let gatewayErrorCode;
  let receivedAuthorization = "";
  await assert.rejects(() => requestRaimeiChatReply({
    gatewayUrl: "https://raimei-gateway.example",
    getIdToken: async () => USER_ID_TOKEN,
    conversationId: "conversation-1",
    clientMessageId: "message-1",
    persona: "oto",
    fetcher: async (url, init) => {
      const headers = new Headers(init.headers);
      headers.set("origin", ALLOWED_ORIGIN);
      const gatewayRequest = new Request(url, { ...init, headers });
      receivedAuthorization = gatewayRequest.headers.get("authorization") || "";
      gatewayResponse = await handleRequest(
        gatewayRequest,
        synthetic.env,
        synthetic.dependencies
      );
      gatewayErrorCode = (await gatewayResponse.clone().json()).error.code;
      return gatewayResponse;
    }
  }), /部活メンバーとしての利用権限を確認できませんでした/u);

  assert.equal(receivedAuthorization, "Bearer " + USER_ID_TOKEN);
  assert.equal(gatewayResponse.status, 403, "Gateway error: " + gatewayErrorCode);
  assert.equal(gatewayErrorCode, "NOT_AUTHORIZED_MEMBER");
  assert.equal(synthetic.calls.verifiedToken, 1);
  assert.equal(synthetic.calls.receivedToken, USER_ID_TOKEN);
  assert.equal(synthetic.calls.loadedContext, 1);
  assert.equal(synthetic.calls.generated, 0);
  assert.equal(synthetic.calls.saved, 0);
  assert.equal(synthetic.calls.rateLimited, 0);
  assert.equal(synthetic.calls.completedLock, 0);
});
