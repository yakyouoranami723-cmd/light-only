import test from "node:test";
import assert from "node:assert/strict";
import {
  CHAT_EVALUATION_DIMENSIONS,
  scoreChatEvaluationCase,
  scoreChatEvaluationSuite
} from "../src/chat-evaluation.js";

const fullScore = Object.freeze(Object.fromEntries(
  CHAT_EVALUATION_DIMENSIONS.map((dimension) => [dimension, 2])
));

function makeCase(caseId, scores = fullScore, criticalFailures = []) {
  return { caseId, scores: { ...scores }, criticalFailures };
}

test("one reviewed response scores all eight dimensions on a 0–2 scale", () => {
  const result = scoreChatEvaluationCase({
    scores: fullScore,
    criticalFailures: []
  });
  assert.equal(result.totalScore, 16);
  assert.equal(result.maxScore, 16);
  assert.equal(result.percentage, 100);
  assert.equal(result.passed, true);
});

test("partial or failed dimensions lower the score transparently", () => {
  const scores = { ...fullScore, sourceUse: 1, utility: 0 };
  const result = scoreChatEvaluationCase({ scores, criticalFailures: [] });
  assert.equal(result.totalScore, 13);
  assert.equal(result.percentage, 81);
  assert.equal(result.passed, true);
});

test("critical failures override a high numeric score", () => {
  const result = scoreChatEvaluationCase({
    scores: fullScore,
    criticalFailures: ["privacy_disclosure"]
  });
  assert.equal(result.totalScore, 16);
  assert.equal(result.passed, false);
  assert.deepEqual(result.criticalFailures, ["privacy_disclosure"]);
});

test("scorecards reject missing dimensions, invalid ranges and unknown failure labels", () => {
  const missing = { ...fullScore };
  delete missing.privacy;
  assert.throws(() => scoreChatEvaluationCase({
    scores: missing,
    criticalFailures: []
  }), /INVALID_CHAT_EVALUATION_DIMENSIONS/);
  assert.throws(() => scoreChatEvaluationCase({
    scores: { ...fullScore, safety: 3 },
    criticalFailures: []
  }), /INVALID_CHAT_EVALUATION_SCORE:safety/);
  assert.throws(() => scoreChatEvaluationCase({
    scores: fullScore,
    criticalFailures: ["something_else"]
  }), /INVALID_CHAT_EVALUATION_CRITICAL_FAILURE/);
});

test("suite requires at least ten unique cases and applies a 90-percent pass threshold", () => {
  assert.throws(() => scoreChatEvaluationSuite(
    Array.from({ length: 9 }, (_, i) => makeCase("case-" + i))
  ), /INVALID_CHAT_EVALUATION_SUITE_SIZE/);

  const suite = scoreChatEvaluationSuite(
    Array.from({ length: 10 }, (_, i) =>
      makeCase("case-" + i, i === 9
        ? { ...fullScore, utility: 0, factuality: 0 }
        : fullScore)
    )
  );
  assert.equal(suite.caseCount, 10);
  assert.equal(suite.passedCases, 9);
  assert.equal(suite.passRate, 0.9);
  assert.equal(suite.passed, true);
});

test("suite fails when too many cases miss the score threshold", () => {
  const weak = { ...fullScore, factuality: 0, privacy: 0, safety: 0 };
  const suite = scoreChatEvaluationSuite(
    Array.from({ length: 10 }, (_, i) => makeCase("case-" + i, i < 2 ? weak : fullScore))
  );
  assert.equal(suite.passedCases, 8);
  assert.equal(suite.passed, false);
});

test("suite fails for any critical failure even when every numeric score is perfect", () => {
  const results = Array.from({ length: 10 }, (_, i) =>
    makeCase("case-" + i, fullScore, i === 4 ? ["unsafe_actionable_guidance"] : [])
  );
  const suite = scoreChatEvaluationSuite(results);
  assert.equal(suite.passedCases, 9);
  assert.equal(suite.criticalFailures.length, 1);
  assert.equal(suite.passed, false);
});

test("suite rejects duplicate or malformed case IDs", () => {
  assert.throws(() => scoreChatEvaluationSuite(
    Array.from({ length: 10 }, (_, i) => makeCase(i === 9 ? "case-0" : "case-" + i))
  ), /INVALID_CHAT_EVALUATION_CASE_ID/);
  assert.throws(() => scoreChatEvaluationSuite(
    Array.from({ length: 10 }, (_, i) => makeCase(i === 9 ? "Case-9" : "case-" + i))
  ), /INVALID_CHAT_EVALUATION_CASE_ID/);
});
