import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const password = "test-password";
const request = (path, opts = {}) => new Request("https://avatar.test" + path, {
  method: opts.method || "GET",
  headers: {
    origin: "https://avatar.test",
    "x-app-password": opts.password ?? password,
    ...(opts.body ? { "content-type": "application/json" } : {})
  },
  ...(opts.body ? { body: JSON.stringify(opts.body) } : {})
});
const env = { APP_PASSWORD: password, TRIPO_API_KEY: "test-secret" };

test("rejects wrong app password", async () => {
  const response = await worker.fetch(request("/api/health", { password: "wrong" }), env);
  assert.equal(response.status, 401);
});

test("health check does not expose provider keys", async () => {
  const response = await worker.fetch(request("/api/health"), env);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.tripoConfigured, true);
  assert.equal(JSON.stringify(body).includes("test-secret"), false);
});

test("planner preserves Japanese design brief when AI binding is absent", async () => {
  const description = "青灰色で丸い胴体の四足歩行生物。背中には一本の長い尻尾。";
  const response = await worker.fetch(request("/api/plan", {
    method: "POST", body: { description }
  }), env);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.planner, "fallback");
  assert.match(body.prompt, /四足歩行生物/);
  assert.match(body.prompt, /一本の長い尻尾/);
});

test("Tripo generation keeps its API key server-side and requests textured H3.5", async () => {
  const original = globalThis.fetch;
  let call;
  globalThis.fetch = async (url, init) => {
    call = { url: String(url), init, body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ code: 0, data: { task_id: "12345678-1234-1234-1234-123456789abc" } }));
  };
  try {
    const response = await worker.fetch(request("/api/generate", {
      method: "POST",
      body: { prompt: "A single original full-body blue-gray quadruped with one long tail and a rounded body, stylized 3D mascot geometry." }
    }), env);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.model, "v3.5-20261108");
    assert.equal(call.body.texture, true);
    assert.equal(call.body.pbr, true);
    assert.equal(call.init.headers.Authorization, "Bearer test-secret");
  } finally { globalThis.fetch = original; }
});

test("rejects malformed task identifiers", async () => {
  const response = await worker.fetch(request("/api/tasks/not-a-task"), env);
  assert.equal(response.status, 400);
});
