import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const testDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(testDirectory, "../..");
const gatewaySourceDirectory = resolve(repositoryRoot, "raimei-gateway/src");

async function listJavaScriptFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) return listJavaScriptFiles(path);
    return entry.isFile() && entry.name.endsWith(".js") ? [path] : [];
  }));
  return nested.flat();
}

function addStaticResponseErrorCodes(source, codes, includeGatewayPublicErrorReturns) {
  for (const match of source.matchAll(/\bcode\s*:\s*["']([A-Z][A-Z0-9_]*)["']/g)) {
    codes.add(match[1]);
  }

  // index.js converts internal errors into public response codes. Other
  // modules may return internal markers such as AUTH_KEY_UNAVAILABLE which
  // are deliberately translated before they reach the browser.
  if (includeGatewayPublicErrorReturns) {
    for (const match of source.matchAll(/\breturn\s+["']([A-Z][A-Z0-9_]*)["']/g)) {
      codes.add(match[1]);
    }
    for (const assignment of source.matchAll(/\b(?:const|let)\s+code\s*=\s*([\s\S]*?);/g)) {
      // Capture the public ternary branches, not internal error names in
      // the condition that is being translated.
      for (const match of assignment[1].matchAll(/[?:][ \t]*["']([A-Z][A-Z0-9_]*)["']/g)) {
        codes.add(match[1]);
      }
    }
  }
}

async function readGatewayErrorCodes() {
  const files = await listJavaScriptFiles(gatewaySourceDirectory);
  const sources = await Promise.all(files.map((path) => readFile(path, "utf8")));
  const codes = new Set();

  for (let index = 0; index < sources.length; index += 1) {
    addStaticResponseErrorCodes(
      sources[index],
      codes,
      files[index].endsWith("/index.js")
    );
  }
  return [...codes].sort();
}

async function readClientErrorMessages() {
  const source = await readFile(
    resolve(repositoryRoot, "raimei-app/src/chat-gateway.js"),
    "utf8"
  );
  const match = source.match(/const ERROR_MESSAGES = Object\.freeze\(\{([\s\S]*?)\n\}\);/);

  assert.ok(match, "PWA ERROR_MESSAGES map must remain discoverable");
  const messages = new Map();

  for (const entry of match[1].matchAll(/^\s{2}([A-Z][A-Z0-9_]+)\s*:\s*"([^"]*)"/gm)) {
    messages.set(entry[1], entry[2]);
  }

  return messages;
}

test("every static Gateway response error code has a non-empty PWA message", async () => {
  const [gatewayCodes, clientMessages] = await Promise.all([
    readGatewayErrorCodes(),
    readClientErrorMessages()
  ]);
  const missing = gatewayCodes.filter((code) => !clientMessages.get(code));

  assert.deepEqual(
    missing,
    [],
    "Add a user-safe Japanese ERROR_MESSAGES entry for each Gateway response error code"
  );
});
