import test from "node:test";
import assert from "node:assert/strict";
import { handleRequest } from "../src/index.js";

test("health endpoint reports that AI remains disabled", async () => {
  const response = await handleRequest(new Request("https://gateway.example/health"), {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok", aiEnabled: false });
});

test("gateway rejects unapproved browser origins", async () => {
  const response = await handleRequest(new Request("https://gateway.example/v1/chat", {
    method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json" },
    body: JSON.stringify({ conversationId: "c1", message: "hello" })
  }), { ALLOWED_ORIGINS: "https://raimei.example", FIREBASE_PROJECT_ID: "raimei-test" });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error.code, "ORIGIN_NOT_ALLOWED");
});

test("gateway does not accept chat requests without server configuration", async () => {
  const response = await handleRequest(new Request("https://gateway.example/v1/chat", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ conversationId: "c1", message: "hello" })
  }), {});
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error.code, "SERVER_NOT_CONFIGURED");
});

test("gateway rejects invalid and oversized request bodies before authentication", async () => {
  const invalid = await handleRequest(new Request("https://gateway.example/v1/chat", {
    method: "POST", headers: { "content-type": "application/json" }, body: "{"
  }), { FIREBASE_PROJECT_ID: "raimei-test" });
  assert.equal(invalid.status, 400);
  const oversized = await handleRequest(new Request("https://gateway.example/v1/chat", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ conversationId: "c1", message: "x".repeat(31000) })
  }), { FIREBASE_PROJECT_ID: "raimei-test" });
  assert.equal(oversized.status, 413);
});

test("gateway rejects malformed chat payloads", async () => {
  const response = await handleRequest(new Request("https://gateway.example/v1/chat", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ conversationId: "", message: "hello" })
  }), { FIREBASE_PROJECT_ID: "raimei-test" });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, "INVALID_REQUEST");
});
