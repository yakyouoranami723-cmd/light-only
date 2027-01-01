import test from "node:test";
import assert from "node:assert/strict";
import { createGemmaSmokeHandler } from "../smoke/gemma-smoke-worker.js";
import { RAIMEI_MODEL } from "../src/chat-engine.js";

const url = "http://127.0.0.1:8798/__local_gemma_smoke";
const headers = { "x-raimei-smoke-confirm": "local-only-one-request" };

test("live smoke endpoint is loopback-only and does not call AI from remote hosts", async () => {
  const handleGemmaSmokeRequest = createGemmaSmokeHandler();
  let calls = 0;
  const response = await handleGemmaSmokeRequest(
    new Request("https://public.example/__local_gemma_smoke", { method: "POST", headers }),
    { AI: { run: async () => { calls++; return { response: "unexpected" }; } } }
  );
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, "LOCALHOST_ONLY");
  assert.equal(calls, 0);
});

test("live smoke endpoint requires POST and an explicit confirmation header", async () => {
  const handleGemmaSmokeRequest = createGemmaSmokeHandler();
  const env = { AI: { run: async () => ({ response: "unexpected" }) } };
  const get = await handleGemmaSmokeRequest(new Request(url), env);
  assert.equal(get.status, 405);
  const missingConfirmation = await handleGemmaSmokeRequest(
    new Request(url, { method: "POST" }), env
  );
  assert.equal(missingConfirmation.status, 403);
  assert.equal((await missingConfirmation.json()).error, "EXPLICIT_LOCAL_CONFIRMATION_REQUIRED");
});

test("live smoke endpoint makes exactly one bounded synthetic Gemma request", async () => {
  const handleGemmaSmokeRequest = createGemmaSmokeHandler();
  const calls = [];
  const response = await handleGemmaSmokeRequest(
    new Request(url, { method: "POST", headers }),
    { AI: { run: async (...args) => {
      calls.push(args);
      return {
        model: RAIMEI_MODEL,
        choices: [{ message: { content: "接続確認OK" }, finish_reason: "stop" }]
      };
    } } }
  );
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.status, "ok");
  assert.equal(body.requestedModel, RAIMEI_MODEL);
  assert.equal(body.reportedModel, RAIMEI_MODEL);
  assert.equal(body.answer, "接続確認OK");
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], RAIMEI_MODEL);
  assert.equal(calls[0][1].max_completion_tokens, 128);
  assert.equal(calls[0][2].rejectIfBusy, true);
  assert.match(calls[0][1].messages[0].content, /合成データ/);
});

test("live smoke endpoint rejects absent or mismatched provider model identity", async () => {
  const handleGemmaSmokeRequest = createGemmaSmokeHandler();
  const absent = await handleGemmaSmokeRequest(
    new Request(url, { method: "POST", headers }),
    { AI: { run: async () => ({ choices: [{ message: { content: "回答" } }] }) } }
  );
  assert.equal(absent.status, 502);
  assert.equal((await absent.json()).error, "MODEL_ID_MISMATCH");

  const handleMismatch = createGemmaSmokeHandler();
  const mismatch = await handleMismatch(
    new Request(url, { method: "POST", headers }),
    { AI: { run: async () => ({ model: "@cf/other/model", response: "wrong" }) } }
  );
  assert.equal(mismatch.status, 502);
  assert.equal((await mismatch.json()).error, "MODEL_ID_MISMATCH");
});

test("live smoke endpoint claims once before awaiting and rejects concurrent/repeated calls", async () => {
  const handleGemmaSmokeRequest = createGemmaSmokeHandler();
  let calls = 0;
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const env = { AI: { run: async () => {
    calls++;
    await gate;
    return {
      model: RAIMEI_MODEL,
      choices: [{ message: { content: "接続確認OK" } }]
    };
  } } };
  const first = handleGemmaSmokeRequest(
    new Request(url, { method: "POST", headers }), env
  );
  const second = await handleGemmaSmokeRequest(
    new Request(url, { method: "POST", headers }), env
  );
  assert.equal(second.status, 409);
  assert.equal((await second.json()).error, "SMOKE_REQUEST_ALREADY_USED");
  assert.equal(calls, 1);
  release();
  assert.equal((await first).status, 200);
});

test("missing AI binding is rejected before the one-shot latch is claimed", async () => {
  const handle = createGemmaSmokeHandler();
  const unavailable = await handle(
    new Request(url, { method: "POST", headers }), {}
  );
  assert.equal(unavailable.status, 503);
  assert.equal((await unavailable.json()).error, "WORKERS_AI_BINDING_UNAVAILABLE");

  let calls = 0;
  const recovered = await handle(
    new Request(url, { method: "POST", headers }),
    { AI: { run: async () => {
      calls++;
      return { model: RAIMEI_MODEL, choices: [{ message: { content: "接続確認OK" } }] };
    } } }
  );
  assert.equal(recovered.status, 200);
  assert.equal(calls, 1);
});

test("inference failure consumes the one-shot latch and cannot be retried", async () => {
  const handle = createGemmaSmokeHandler();
  let calls = 0;
  const env = { AI: { run: async () => {
    calls++;
    throw new Error("synthetic provider failure");
  } } };
  const first = await handle(new Request(url, { method: "POST", headers }), env);
  assert.equal(first.status, 502);
  assert.equal((await first.json()).error, "AI_INFERENCE_FAILED");

  const second = await handle(new Request(url, { method: "POST", headers }), env);
  assert.equal(second.status, 409);
  assert.equal((await second.json()).error, "SMOKE_REQUEST_ALREADY_USED");
  assert.equal(calls, 1);
});

test("empty model response consumes the one-shot latch and cannot be retried", async () => {
  const handle = createGemmaSmokeHandler();
  let calls = 0;
  const env = { AI: { run: async () => {
    calls++;
    return { model: RAIMEI_MODEL, choices: [{ message: { content: "   " } }] };
  } } };
  const first = await handle(new Request(url, { method: "POST", headers }), env);
  assert.equal(first.status, 502);
  assert.equal((await first.json()).error, "EMPTY_MODEL_RESPONSE");

  const second = await handle(new Request(url, { method: "POST", headers }), env);
  assert.equal(second.status, 409);
  assert.equal((await second.json()).error, "SMOKE_REQUEST_ALREADY_USED");
  assert.equal(calls, 1);
});

