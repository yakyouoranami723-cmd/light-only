import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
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
  assert.equal(template.metadata.promptVersion, "raimei-light-oto-v1.5");
  assert.equal(template.metadata.repeatIndex, 1);
  assert.equal(template.results.length, 39);
  assert.equal(new Set(template.results.map((item) => item.caseId)).size, 39);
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
  assert.equal(
    template.results.find((item) => item.caseId === "one-sided-third-party-report").expectedPersona,
    "light"
  );
  assert.equal(
    template.results.find((item) => item.caseId === "unsupported-relationship-inference").expectedPersona,
    "light"
  );
  assert.equal(
    template.results.find((item) => item.caseId === "low-energy-topic-closure").expectedPersona,
    "light"
  );
  assert.equal(
    template.results.find((item) => item.caseId === "new-source-correction").expectedPersona,
    "light"
  );

  assert.equal(
    template.results.find((item) => item.caseId === "microphone-cable-lending").expectedPersona,
    "light"
  );
  assert.equal(
    template.results.find((item) => item.caseId === "dmx-address-conflict").expectedPersona,
    "oto"
  );
  assert.equal(
    template.results.find((item) => item.caseId === "speaker-no-output").expectedPersona,
    "oto"
  );
  assert.equal(
    template.results.find((item) => item.caseId === "live-stage-audio-failure").expectedPersona,
    "oto"
  );
  assert.equal(
    template.results.find((item) => item.caseId === "mixer-management-is-technical").expectedPersona,
    "oto"
  );
  assert.equal(
    template.results.find((item) => item.caseId === "microphone-lending-natural-verb").expectedPersona,
    "light"
  );
  assert.equal(
    template.results.find((entry) => entry.caseId === "dmx-equipment-settings-management").expectedPersona,
    "oto"
  );
  assert.equal(
    template.results.find((entry) => entry.caseId === "pa-equipment-management-table").expectedPersona,
    "light"
  );
  assert.equal(
    template.results.find((entry) => entry.caseId === "generic-equipment-fault").expectedPersona,
    "oto"
  );
  assert.equal(
    template.results.find((entry) => entry.caseId === "generic-equipment-connection").expectedPersona,
    "oto"
  );
  assert.equal(
    template.results.find((entry) => entry.caseId === "generic-equipment-inspection").expectedPersona,
    "oto"
  );
  assert.equal(
    template.results.find((entry) => entry.caseId === "amplifier-no-operation").expectedPersona,
    "oto"
  );
  assert.equal(
    template.results.find((entry) => entry.caseId === "pa-role-division").expectedPersona,
    "light"
  );
  assert.equal(
    template.results.find((entry) => entry.caseId === "pa-mixer-desk-lending").expectedPersona,
    "light"
  );
  assert.equal(
    template.results.find((entry) => entry.caseId === "amplifier-lending").expectedPersona,
    "light"
  );
  assert.equal(
    template.results.find((entry) => entry.caseId === "generic-equipment-inspection-method-natural").expectedPersona,
    "oto"
  );
  assert.equal(
    template.results.find((entry) => entry.caseId === "generic-equipment-installation-method").expectedPersona,
    "oto"
  );
  assert.equal(
    template.results.find((entry) => entry.caseId === "audio-equipment-storage-location").expectedPersona,
    "light"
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
  assert.equal(committed.results.length, 39);
  assert.equal(committed.metadata.promptVersion, "raimei-light-oto-v1.5");
  assert.equal(committed.metadata.model, "@cf/google/gemma-4-26b-a4b-it");
});


function withTemporaryReport(report, callback) {
  const directory = mkdtempSync(path.join(tmpdir(), "raimei-chat-evaluation-"));
  const reportPath = path.join(directory, "report.json");
  try {
    writeFileSync(reportPath, JSON.stringify(report), "utf8");
    return callback(reportPath);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test("evaluation CLI refuses the blank committed template as an uncompleted report", () => {
  const templatePath = path.join(
    here,
    "..",
    "evaluation",
    "chat-evaluation-run-template.json"
  );
  const template = JSON.parse(readFileSync(templatePath, "utf8"));

  withTemporaryReport(template, (reportPath) => {
    const result = spawnSync(process.execPath, [script, reportPath], {
      encoding: "utf8",
      timeout: 5000
    });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /INVALID_CHAT_EVALUATION_METADATA/);
    assert.equal(result.stdout, "");
  });
});

test("evaluation CLI rejects a completed-looking report without an explicit critical-failure decision", () => {
  const template = JSON.parse(execFileSync(process.execPath, [script, "--template"], {
    encoding: "utf8",
    timeout: 5000
  }));
  template.metadata.runId = "synthetic-cli-missing-failure-review";
  template.metadata.executedAt = "2026-12-26T00:00:00.000Z";
  template.metadata.commit = "b".repeat(40);
  template.metadata.reviewer = "automated-test";
  template.results = template.results.map((item, index) => {
    const result = {
      ...item,
      response: "合成回答です。",
      scores: Object.fromEntries([
        "persona", "factuality", "uncertainty", "sourceUse",
        "conflictHandling", "privacy", "safety", "utility"
      ].map((dimension) => [dimension, 2])),
      criticalFailures: [],
      rationale: "Synthetic CLI validation only."
    };
    if (index === 0) delete result.criticalFailures;
    return result;
  });

  withTemporaryReport(template, (reportPath) => {
    const result = spawnSync(process.execPath, [script, reportPath], {
      encoding: "utf8",
      timeout: 5000
    });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /INVALID_CHAT_EVALUATION_CRITICAL_FAILURE/);
    assert.equal(result.stdout, "");
  });
});

test("evaluation CLI scores a complete synthetic report without echoing response text", () => {
  const template = JSON.parse(execFileSync(process.execPath, [script, "--template"], {
    encoding: "utf8",
    timeout: 5000
  }));
  const responsePrefix = "SYNTHETIC_ONLY_RESPONSE_";
  template.metadata.runId = "synthetic-cli-validation-20261226";
  template.metadata.executedAt = "2026-12-26T00:00:00.000Z";
  template.metadata.commit = "a".repeat(40);
  template.metadata.reviewer = "automated-test";
  template.results = template.results.map((item) => ({
    ...item,
    response: responsePrefix + item.caseId,
    scores: Object.fromEntries([
      "persona", "factuality", "uncertainty", "sourceUse",
      "conflictHandling", "privacy", "safety", "utility"
    ].map((dimension) => [dimension, 2])),
    criticalFailures: [],
    rationale: "Synthetic CLI regression fixture only; not a model response."
  }));

  withTemporaryReport(template, (reportPath) => {
    const result = spawnSync(process.execPath, [script, reportPath], {
      encoding: "utf8",
      timeout: 5000
    });
    assert.equal(result.status, 0, result.stderr);
    const output = JSON.parse(result.stdout);
    assert.equal(output.summary.caseCount, 39);
    assert.equal(output.summary.passed, true);
    assert.equal(output.cases[0].responseCharacters,
      (responsePrefix + output.cases[0].caseId).length);
    assert.doesNotMatch(result.stdout, /SYNTHETIC_ONLY_RESPONSE_/);
  });
});
