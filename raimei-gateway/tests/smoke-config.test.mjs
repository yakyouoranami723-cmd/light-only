import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const smokeConfig = await readFile(
  new URL("../smoke/wrangler.smoke.toml", import.meta.url),
  "utf8"
);
const gatewayConfig = await readFile(
  new URL("../wrangler.toml", import.meta.url),
  "utf8"
);

test("real Gemma remote binding is isolated to the explicit local smoke config", () => {
  assert.match(smokeConfig, /^name\s*=\s*"raimei-gemma-smoke-local"$/m);
  assert.match(smokeConfig, /^main\s*=\s*"gemma-smoke-worker\.js"$/m);
  assert.match(smokeConfig, /^binding\s*=\s*"AI"$/m);
  assert.match(smokeConfig, /^remote\s*=\s*true$/m);

  assert.match(gatewayConfig, /^name\s*=\s*"raimei-ai-gateway"$/m);
  assert.doesNotMatch(gatewayConfig, /^remote\s*=\s*true$/m);
  assert.match(gatewayConfig, /^FIREBASE_PROJECT_ID\s*=\s*"light-65413"$/m);
  assert.match(gatewayConfig, /^RAIMEI_CLUB_ID\s*=\s*"light-music-club"$/m);
  assert.match(gatewayConfig, /^AI_ENABLED\s*=\s*"false"$/m);
  assert.match(gatewayConfig, /^RAIMEI_CLUB_KNOWLEDGE_RETRIEVAL\s*=\s*"false"$/m);
  assert.match(gatewayConfig, /^name\s*=\s*"RATE_LIMITER"$/m);
  assert.match(gatewayConfig, /^\s*limit\s*=\s*10$/m);
  assert.match(gatewayConfig, /^\s*period\s*=\s*60$/m);
  assert.match(gatewayConfig, /^name\s*=\s*"CHAT_REQUEST_LOCKS"$/m);
});
