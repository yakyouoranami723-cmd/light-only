import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const html = await readFile(path.join(here, "..", "index.html"), "utf8");
const app = await readFile(path.join(here, "..", "src", "app.js"), "utf8");

test("RAIMEI HTML contains no duplicate IDs", () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(ids.length, new Set(ids).size, "Duplicate id attributes found in index.html");
});

test("every static app.js element lookup exists in index.html", () => {
  const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
  const lookedUp = new Set([...app.matchAll(/\$\("([a-zA-Z0-9_-]+)"\)/g)].map((match) => match[1]));
  const missing = [...lookedUp].filter((id) => !htmlIds.has(id)).sort();
  assert.deepEqual(missing, [], "Missing HTML IDs referenced by app.js: " + missing.join(", "));
});

test("workspace tabs reference existing workspace views", () => {
  const views = new Set(
    [...html.matchAll(/<[^>]*class="[^"]*\\bworkspace-view\\b[^"]*"[^>]*>/g)]
      .map((match) => match[0].match(/\\bid="([^"]+)"/)?.[1])
      .filter(Boolean)
  );
  const tabs = [...html.matchAll(/class="workspace-tab"[^>]*data-view="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(tabs.length > 0, "No workspace tabs found");
  for (const view of tabs) assert.ok(views.has(view), "Missing workspace view: " + view);
});
