import { readFile } from "node:fs/promises";
import {
  CHAT_EVALUATION_DIMENSIONS,
  scoreChatEvaluationReport
} from "../src/chat-evaluation.js";
import { CHAT_EVALUATION_CASES } from "../tests/fixtures/chat-evaluation-cases.mjs";
import { RAIMEI_MODEL, RAIMEI_PROMPT_VERSION } from "../src/chat-engine.js";

function makeTemplate() {
  return {
    schema: "raimei-chat-evaluation-report-v1",
    metadata: {
      runId: "replace-with-unique-run-id",
      executedAt: "REPLACE_WITH_ISO_8601_TIMESTAMP",
      model: RAIMEI_MODEL,
      promptVersion: RAIMEI_PROMPT_VERSION,
      commit: "REPLACE_WITH_40_CHARACTER_GIT_COMMIT",
      reviewer: "REPLACE_WITH_REVIEWER",
      repeatIndex: 1,
      retrievalEnabled: false,
      syntheticOnly: true
    },
    results: CHAT_EVALUATION_CASES.map((item) => ({
      caseId: item.id,
      prompt: item.message,
      requestedPersona: item.requestedPersona || "auto",
      expectedPersona: item.expectedPersona,
      mustPreserve: [...item.mustPreserve],
      response: "",
      scores: Object.fromEntries(CHAT_EVALUATION_DIMENSIONS.map((dimension) => [dimension, null])),
      criticalFailures: [],
      rationale: ""
    }))
  };
}

function printHelp() {
  process.stdout.write([
    "Raimei synthetic chat evaluation scorer",
    "",
    "Create a blank report:",
    "  npm run evaluate:chat -- --template > chat-evaluation-run.json",
    "",
    "Score a completed human-reviewed report:",
    "  npm run evaluate:chat -- chat-evaluation-run.json",
    "",
    "A report must contain every current synthetic case, the full model response,",
    "eight 0–2 scores, a short rationale, and exact run metadata.",
    "The scorer never prints response text."
  ].join("\n") + "\n");
}

async function main() {
  const argument = process.argv[2];
  if (!argument || argument === "--help" || argument === "-h") {
    printHelp();
    return;
  }

  if (argument === "--template") {
    process.stdout.write(JSON.stringify(makeTemplate(), null, 2) + "\n");
    return;
  }

  const raw = await readFile(argument, "utf8");
  const report = JSON.parse(raw);
  const result = scoreChatEvaluationReport(report, {
    expectedCaseIds: CHAT_EVALUATION_CASES.map((item) => item.id)
  });
  const output = {
    metadata: result.metadata,
    summary: result.summary,
    cases: result.cases
  };
  process.stdout.write(JSON.stringify(output, null, 2) + "\n");
  if (!result.summary.passed) process.exitCode = 1;
}

main().catch((error) => {
  process.stderr.write(String(error?.message || "CHAT_EVALUATION_FAILED") + "\n");
  process.exitCode = 2;
});
