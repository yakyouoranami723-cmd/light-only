import test from "node:test";
import assert from "node:assert/strict";
import {
  runLocalAiTest,
  unloadLocalAiModel,
  isLocalAiModelLoaded
} from "../src/local-ai-runtime.js";

test("local AI runtime accepts no caller-supplied prompt and remains disconnected before load", async () => {
  assert.equal(runLocalAiTest.length, 0);
  assert.equal(isLocalAiModelLoaded(), false);
  await assert.rejects(
    () => runLocalAiTest("PRIVATE USER CONTENT MUST NEVER BE USED"),
    /先に端末内モデルを読み込んでください/
  );
});

test("unloading an inactive local AI runtime is safe and idempotent", async () => {
  assert.equal(await unloadLocalAiModel(), false);
  assert.equal(isLocalAiModelLoaded(), false);
});
