import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const testDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(testDirectory, "../..");

const gatewaySourceFiles = [
  "raimei-gateway/src/index.js",
  "raimei-gateway/src/auth.js",
  "raimei-gateway/src/firestore-rest.js",
  "raimei-gateway/src/service-account.js",
  "raimei-gateway/src/chat-engine.js",
  "raimei-gateway/src/context-retrieval.js",
  "raimei-gateway/src/pii-mask.js",
  "raimei-gateway/src/chat-request-coordinator.js",
  "raimei-gateway/src/worker-entry.js"
];

async function readGatewayErrorCodes() {
  const sources = await Promise.all(gatewaySourceFiles.map((path) =>
    readFile(resolve(repositoryRoot, path), "utf8")
  ));
  const codes = new Set();

  for (const source of sources) {
    for (const match of source.matchAll(/\\bcode\\s*:\\s*["']([A-Z][A-Z0-9_]*)["']/g)) {
      codes.add(match[1]);
    }
  }

  return [...codes].sort();
}

async function readClientErrorMessages() {
  const source = await readFile(
    resolve(repositoryRoot, "raimei-app/src/chat-gateway.js"),
    "utf8"
  );
  const match = source.match(/const ERROR_MESSAGES = Object\\.freeze\\(\\{([\\s\\S]*?)\\n\\}\\);/);

  assert.ok(match, "PWA ERROR_MESSAGES map must remain discoverable");
  const messages = new Map();

  for (const entry of match[1].matchAll(/^\\s{2}([A-Z][A-Z0-9_]+)\\s*:\\s*"([^"]*)"/gm)) {
    messages.set(entry[1], entry[2]);
  }

  return messages;
}

test("every statically emitted Gateway error code has a non-empty PWA message", async () => {
  const [gatewayCodes, clientMessages] = await Promise.all([
    readGatewayErrorCodes(),
    readClientErrorMessages()
  ]);
  const missing = gatewayCodes.filter((code) => !clientMessages.get(code));

  assert.deepEqual(
    missing,
    [],
    "Add a user-safe Japanese ERROR_MESSAGES entry for each new Gateway error code"
  );
});
