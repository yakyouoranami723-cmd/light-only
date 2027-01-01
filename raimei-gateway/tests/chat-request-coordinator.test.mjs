import test from "node:test";
import assert from "node:assert/strict";
import {
  ChatRequestCoordinatorCore,
  CHAT_REQUEST_LEASE_MS,
  CHAT_REQUEST_COMPLETED_TTL_MS
} from "../src/chat-request-coordinator.js";

function createStorage() {
  const data = new Map();
  return {
    data,
    transactionSync(callback) { return callback(); },
    kv: {
      get(key) { return data.get(key); },
      put(key, value) { data.set(key, structuredClone(value)); },
      delete(key) { return data.delete(key); },
      list({ prefix = "" } = {}) {
        return new Map([...data.entries()].filter(([key]) => key.startsWith(prefix)));
      }
    }
  };
}

function request(action, requestKey, token) {
  return new Request("https://coordinator.test/" + action, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ requestKey, token })
  });
}

async function call(object, action, requestKey, token) {
  const response = await object.fetch(request(action, requestKey, token));
  return { status: response.status, body: await response.json() };
}

test("concurrent claims for the same message admit exactly one owner", async () => {
  const object = new ChatRequestCoordinatorCore({ storage: createStorage() });
  const [first, second] = await Promise.all([
    call(object, "claim", "conversation-1:message-1", "owner-token-00000001"),
    call(object, "claim", "conversation-1:message-1", "owner-token-00000002")
  ]);
  assert.equal([first.body.state, second.body.state].filter((state) => state === "acquired").length, 1);
  assert.equal([first.body.state, second.body.state].filter((state) => state === "busy").length, 1);
});

test("different messages can run independently under the same user object", async () => {
  const object = new ChatRequestCoordinatorCore({ storage: createStorage() });
  const first = await call(object, "claim", "conversation-1:message-1", "owner-token-00000001");
  const second = await call(object, "claim", "conversation-2:message-1", "owner-token-00000002");
  assert.equal(first.body.state, "acquired");
  assert.equal(second.body.state, "acquired");
});

test("completed marker blocks a late retry and expires for recovery", async () => {
  const object = new ChatRequestCoordinatorCore({ storage: createStorage() });
  const realNow = Date.now;
  let now = 1_900_000_000_000;
  Date.now = () => now;
  try {
    const claimed = await call(object, "claim", "conversation-1:message-1", "owner-token-00000001");
    assert.equal(claimed.body.state, "acquired");
    const completed = await call(object, "complete", "conversation-1:message-1", "owner-token-00000001");
    assert.equal(completed.body.completed, true);
    const lateRetry = await call(object, "claim", "conversation-1:message-1", "owner-token-00000002");
    assert.equal(lateRetry.body.state, "completed");

    now += CHAT_REQUEST_COMPLETED_TTL_MS + 1;
    const afterExpiry = await call(object, "claim", "conversation-1:message-1", "owner-token-00000003");
    assert.equal(afterExpiry.body.state, "acquired");
  } finally {
    Date.now = realNow;
  }
});

test("only current owner can complete or release a lease", async () => {
  const object = new ChatRequestCoordinatorCore({ storage: createStorage() });
  await call(object, "claim", "conversation-1:message-1", "owner-token-00000001");
  const wrongComplete = await call(object, "complete", "conversation-1:message-1", "owner-token-00000002");
  const wrongRelease = await call(object, "release", "conversation-1:message-1", "owner-token-00000002");
  assert.equal(wrongComplete.body.completed, false);
  assert.equal(wrongRelease.body.released, false);
  assert.equal((await call(object, "claim", "conversation-1:message-1", "owner-token-00000003")).body.state, "busy");

  const release = await call(object, "release", "conversation-1:message-1", "owner-token-00000001");
  assert.equal(release.body.released, true);
  assert.equal((await call(object, "claim", "conversation-1:message-1", "owner-token-00000004")).body.state, "acquired");
});

test("expired lease can be replaced and stale owner cannot release the replacement", async () => {
  const object = new ChatRequestCoordinatorCore({ storage: createStorage() });
  const realNow = Date.now;
  let now = 1_900_000_000_000;
  Date.now = () => now;
  try {
    await call(object, "claim", "conversation-1:message-1", "owner-token-00000001");
    now += CHAT_REQUEST_LEASE_MS + 1;
    assert.equal((await call(object, "claim", "conversation-1:message-1", "owner-token-00000002")).body.state, "acquired");
    assert.equal((await call(object, "release", "conversation-1:message-1", "owner-token-00000001")).body.released, false);
    assert.equal((await call(object, "claim", "conversation-1:message-1", "owner-token-00000003")).body.state, "busy");
  } finally {
    Date.now = realNow;
  }
});

test("malformed request IDs and oversized payloads fail closed", async () => {
  const object = new ChatRequestCoordinatorCore({ storage: createStorage() });
  const invalid = await object.fetch(request("claim", "../owner:message-1", "owner-token-00000001"));
  assert.equal(invalid.status, 400);
  const oversized = await object.fetch(new Request("https://coordinator.test/claim", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      requestKey: "conversation-1:message-1",
      token: "owner-token-00000001",
      extra: "x".repeat(2048)
    })
  }));
  assert.equal(oversized.status, 413);
});
