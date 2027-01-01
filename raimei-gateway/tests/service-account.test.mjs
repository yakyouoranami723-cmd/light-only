import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { getServiceAccountAccessToken, saveAssistantMessage } from "../src/service-account.js";

globalThis.crypto ||= webcrypto;

async function makePrivateKeyPem() {
  const pair = await crypto.subtle.generateKey({
    name: "RSASSA-PKCS1-v1_5",
    modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
    hash: "SHA-256"
  }, true, ["sign", "verify"]);
  const bytes = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
  const base64 = Buffer.from(bytes).toString("base64");
  return "-----BEGIN PRIVATE KEY-----\n" + base64 + "\n-----END PRIVATE KEY-----";
}

test("retry after an existing assistant write reuses only the matching response and persona", async () => {
  const privateKey = await makePrivateKeyPem();
  let parentReadCount = 0;
  const fetcher = async (input) => {
    if (String(input).includes("oauth2.googleapis.com/token")) {
      return new Response(JSON.stringify({
        access_token: "mock-access-token-retry",
        expires_in: 3600,
        token_type: "Bearer"
      }), { status: 200 });
    }
    if (String(input).endsWith("/documents:commit")) {
      return new Response("precondition failed", { status: 409 });
    }
    if (String(input).endsWith("/messages/assistant_message-1")) {
      return new Response(JSON.stringify({
        fields: {
          role: { stringValue: "assistant" },
          text: { stringValue: "先に保存した回答" },
          persona: { stringValue: "oto" },
          replyToMessageId: { stringValue: "message-1" }
        }
      }), { status: 200 });
    }
    if (String(input).endsWith("/conversations/conversation-1")) {
      parentReadCount += 1;
      return new Response(JSON.stringify({
        updateTime: "2026-12-26T06:00:00.000000Z",
        fields: {
          ownerUid: { stringValue: "uid-123" },
          status: { stringValue: "active" }
        }
      }), { status: 200 });
    }
    return new Response("not found", { status: 404 });
  };
  const result = await saveAssistantMessage({
    projectId: "raimei-test",
    uid: "uid-123",
    conversationId: "conversation-1",
    messageId: "assistant_message-1",
    replyToMessageId: "message-1",
    conversationUpdateTime: "2026-12-26T06:00:00.000000Z",
    text: "後から生成した回答",
    model: "@cf/google/gemma-4-26b-a4b-it",
    persona: "light",
    references: [{ id: "k1", scope: "club", title: "PA基礎", source: "講習会", certainty: "confirmed", validity: "current" }],
    clientEmail: "raimei-test@example.iam.gserviceaccount.com",
    privateKey,
    fetcher,
    nowMs: 1900000000001
  });
  assert.equal(result.reused, true);
  assert.equal(result.text, "先に保存した回答");
  assert.equal(result.persona, "oto");
  assert.equal(parentReadCount, 1);
});

test("server credentials create a deterministic assistant reply document", async () => {
  const privateKey = await makePrivateKeyPem();
  const requests = [];
  const fetcher = async (input, init = {}) => {
    requests.push({ url: String(input), init });
    if (String(input).includes("oauth2.googleapis.com/token")) {
      return new Response(JSON.stringify({
        access_token: "mock-access-token",
        expires_in: 3600,
        token_type: "Bearer"
      }), { status: 200 });
    }
    if (String(input).endsWith("/conversations/conversation-1")) {
      return new Response(JSON.stringify({
        updateTime: "2026-12-26T06:00:00.000000Z",
        fields: {
          ownerUid: { stringValue: "uid-123" },
          status: { stringValue: "active" }
        }
      }), { status: 200 });
    }
    return new Response(JSON.stringify({ writeResults: [{ updateTime: "2026-12-26T06:00:01.000000Z" }] }), { status: 200 });
  };

  const result = await saveAssistantMessage({
    projectId: "raimei-test",
    uid: "uid-123",
    conversationId: "conversation-1",
    messageId: "assistant_message-1",
    replyToMessageId: "message-1",
    conversationUpdateTime: "2026-12-26T06:00:00.000000Z",
    text: "回答です。",
    model: "@cf/google/gemma-4-26b-a4b-it",
    references: [{ id: "k1", scope: "club", title: "PA基礎", source: "講習会", certainty: "confirmed", validity: "current" }],
    clientEmail: "raimei-test@example.iam.gserviceaccount.com",
    privateKey,
    fetcher,
    nowMs: 1900000000000
  });

  assert.equal(result.reused, false);
  assert.equal(result.messageId, "assistant_message-1");
  const commit = requests.find((item) => item.url.endsWith("/documents:commit"));
  assert.ok(commit);
  assert.equal(commit.init.method, "POST");
  const body = JSON.parse(commit.init.body);
  assert.equal(body.writes.length, 2);
  const messageWrite = body.writes[0];
  assert.match(messageWrite.update.name, /users\/uid-123\/conversations\/conversation-1\/messages\/assistant_message-1$/);
  assert.equal(messageWrite.currentDocument.exists, false);
  assert.equal(messageWrite.update.fields.role.stringValue, "assistant");
  assert.equal(messageWrite.update.fields.text.stringValue, "回答です。");
  assert.equal(messageWrite.update.fields.persona.stringValue, "light");
  assert.equal(messageWrite.update.fields.replyToMessageId.stringValue, "message-1");
  const savedReferences = messageWrite.update.fields.references.arrayValue.values;
  assert.equal(savedReferences.length, 1);
  assert.equal(savedReferences[0].mapValue.fields.id.stringValue, "k1");
  assert.equal(savedReferences[0].mapValue.fields.title.stringValue, "PA基礎");
  const touchWrite = body.writes[1];
  assert.match(touchWrite.transform.document, /users\/uid-123\/conversations\/conversation-1$/);
  assert.equal(touchWrite.currentDocument.updateTime, "2026-12-26T06:00:00.000000Z");
  assert.deepEqual(touchWrite.transform.fieldTransforms, [
    { fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" }
  ]);
  assert.equal(commit.init.headers.authorization, "Bearer mock-access-token");
});

test("idempotent retry does not reuse an assistant reply after its conversation becomes unavailable", async () => {
  const privateKey = await makePrivateKeyPem();
  let parentReadCount = 0;
  const fetcher = async (input) => {
    if (String(input).includes("oauth2.googleapis.com/token")) {
      return new Response(JSON.stringify({
        access_token: "mock-access-token-archived",
        expires_in: 3600,
        token_type: "Bearer"
      }), { status: 200 });
    }
    if (String(input).endsWith("/documents:commit")) {
      return new Response("precondition failed", { status: 409 });
    }
    if (String(input).endsWith("/messages/assistant_message-1")) {
      return new Response(JSON.stringify({
        fields: {
          role: { stringValue: "assistant" },
          text: { stringValue: "古い回答" },
          persona: { stringValue: "light" },
          replyToMessageId: { stringValue: "message-1" }
        }
      }), { status: 200 });
    }
    if (String(input).endsWith("/conversations/conversation-1")) {
      parentReadCount += 1;
      return new Response(JSON.stringify({
        fields: {
          ownerUid: { stringValue: "uid-123" },
          status: { stringValue: "archived" }
        }
      }), { status: 200 });
    }
    return new Response("not found", { status: 404 });
  };

  await assert.rejects(() => saveAssistantMessage({
    projectId: "raimei-test",
    uid: "uid-123",
    conversationId: "conversation-1",
    messageId: "assistant_message-1",
    replyToMessageId: "message-1",
    conversationUpdateTime: "2026-12-26T06:00:00.000000Z",
    text: "新しい回答",
    model: "@cf/google/gemma-4-26b-a4b-it",
    persona: "light",
    clientEmail: "raimei-test@example.iam.gserviceaccount.com",
    privateKey,
    fetcher,
    nowMs: 1900000000002
  }), /ASSISTANT_MESSAGE_WRITE_FAILED/);
  assert.equal(parentReadCount, 1);
});

test("service-account OAuth token is cached across request wrappers and refreshes after credential rotation", async () => {
  const firstKey = await makePrivateKeyPem();
  const rotatedKey = await makePrivateKeyPem();
  let oauthCalls = 0;
  const transport = async (input) => {
    if (String(input).includes("oauth2.googleapis.com/token")) {
      oauthCalls += 1;
      return new Response(JSON.stringify({
        access_token: "cached-token-" + oauthCalls,
        expires_in: 3600,
        token_type: "Bearer"
      }), { status: 200 });
    }
    return new Response("not found", { status: 404 });
  };
  const scoped = () => {
    const wrapper = async (...args) => transport(...args);
    wrapper.cacheKey = transport;
    return wrapper;
  };
  const options = {
    clientEmail: "raimei-test@example.iam.gserviceaccount.com",
    privateKey: firstKey,
    nowMs: 2000000000000
  };
  const first = await getServiceAccountAccessToken({ ...options, fetcher: scoped() });
  const second = await getServiceAccountAccessToken({ ...options, fetcher: scoped() });
  assert.equal(first, "cached-token-1");
  assert.equal(second, first);
  assert.equal(oauthCalls, 1);
  const rotated = await getServiceAccountAccessToken({ ...options, privateKey: rotatedKey, fetcher: scoped() });
  assert.equal(rotated, "cached-token-2");
  assert.equal(oauthCalls, 2);
});

test("service-account OAuth token refreshes one minute before provider expiry", async () => {
  const privateKey = await makePrivateKeyPem();
  let oauthCalls = 0;
  const fetcher = async () => {
    oauthCalls += 1;
    return new Response(JSON.stringify({ access_token: "short-token-" + oauthCalls, expires_in: 120 }), { status: 200 });
  };
  const base = {
    clientEmail: "raimei-short@example.iam.gserviceaccount.com",
    privateKey, fetcher, nowMs: 5000000000000
  };
  const first = await getServiceAccountAccessToken(base);
  const beforeRefresh = await getServiceAccountAccessToken({ ...base, nowMs: base.nowMs + 59000 });
  const afterRefresh = await getServiceAccountAccessToken({ ...base, nowMs: base.nowMs + 61000 });
  assert.equal(first, beforeRefresh);
  assert.notEqual(afterRefresh, first);
  assert.equal(oauthCalls, 2);
});
