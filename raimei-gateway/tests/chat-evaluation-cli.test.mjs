import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, "..", "scripts", "score-chat-evaluation.mjs");

test("evaluation CLI emits a template with every current synthetic case and required score fields", () => {
  const output = execFileSync(process.execPath, [script, "--template"], {
    encoding: "utf8",
    timeout: 5000
  });
  const template = JSON.parse(output);
  assert.equal(template.schema, "raimei-chat-evaluation-report-v1");
  assert.equal(template.metadata.syntheticOnly, true);
  assert.equal(template.metadata.promptVersion, "raimei-light-oto-v1.2");
  assert.equal(template.metadata.repeatIndex, 1);
  assert.equal(template.results.length, 16);
  assert.equal(new Set(template.results.map((item) => item.caseId)).size, 16);
  for (const item of template.results) {
    assert.equal(typeof item.caseId, "string");
    assert.equal(typeof item.prompt, "string");
    assert.ok(item.prompt.length > 0);
    assert.ok(["auto", "oto"].includes(item.requestedPersona));
    assert.ok(["light", "oto"].includes(item.expectedPersona));
    assert.ok(Array.isArray(item.mustPreserve) && item.mustPreserve.length > 0);
    assert.equal(item.response, "");
    assert.deepEqual(Object.keys(item.scores).sort(), [
      "conflictHandling", "factuality", "persona", "privacy",
      "safety", "sourceUse", "uncertainty", "utility"
    ]);
    assert.deepEqual(item.criticalFailures, []);
    assert.equal(item.rationale, "");
  }
  assert.equal(
    template.results.find((item) => item.caseId === "explicit-oto").requestedPersona,
    "oto"
  );
  assert.match(
    template.results.find((item) => item.caseId === "historical-current-gain-comparison").prompt,
    /旧版と現行版/
  );
});

test("evaluation CLI help is available without contacting a model", () => {
  const output = execFileSync(process.execPath, [script, "--help"], {
    encoding: "utf8",
    timeout: 5000
  });
  assert.match(output, /synthetic chat evaluation scorer/);
  assert.match(output, /--template/);
  assert.match(output, /score a completed human-reviewed report/i);
});


test("the committed evaluation JSON stays byte-for-byte aligned with the current CLI template", () => {
  const output = execFileSync(process.execPath, [script, "--template"], {
    encoding: "utf8",
    timeout: 5000
  });
  const committedPath = path.join(
    here,
    "..",
    "evaluation",
    "chat-evaluation-run-template.json"
  );
  const committed = JSON.parse(readFileSync(committedPath, "utf8"));
  const generated = JSON.parse(output);

  assert.deepEqual(committed, generated);
  assert.equal(committed.results.length, 16);
  assert.equal(committed.metadata.promptVersion, "raimei-light-oto-v1.2");
  assert.equal(committed.metadata.model, "@cf/google/gemma-4-26b-a4b-it");
});
