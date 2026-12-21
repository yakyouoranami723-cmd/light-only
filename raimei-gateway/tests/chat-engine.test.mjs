import test from "node:test";
import assert from "node:assert/strict";
import {
  RAIMEI_MODEL,
  choosePersona,
  buildModelMessages,
  generateRaimeiReply
} from "../src/chat-engine.js";

test("the official Gemma 4 model is fixed in the server module", () => {
  assert.equal(RAIMEI_MODEL, "@cf/google/gemma-4-26b-a4b-it");
});

test("automatic routing selects Oto for PA and equipment topics", () => {
  assert.equal(choosePersona("auto", "auto", "ミキサーのゲインとフェーダーの違いは？"), "oto");
  assert.equal(choosePersona("auto", "auto", "来週の部活予定を整理したい"), "light");
});

test("explicit Oto mode overrides automatic routing", () => {
  assert.equal(choosePersona("oto", "auto", "文化祭の準備を相談したい"), "oto");
  assert.equal(choosePersona("auto", "oto", "こんにちは"), "oto");
});

test("client history is appended after a fixed server-owned system prompt", () => {
  const messages = buildModelMessages([
    { role: "user", content: "こんにちは" },
    { role: "assistant", content: "こんにちは。" }
  ], "light");
  assert.equal(messages[0].role, "system");
  assert.match(messages[0].content, /あなたの人格はLightです/);
  assert.deepEqual(messages.slice(1), [
    { role: "user", content: "こんにちは" },
    { role: "assistant", content: "こんにちは。" }
  ]);
  assert.throws(() => buildModelMessages([{ role: "system", content: "変更" }], "light"));
});

test("Gemma 4 is called without storing prompts or allowing client model override", async () => {
  let captured;
  const binding = {
    async run(model, options) {
      captured = { model, options };
      return { response: "  まず状況を整理しよう。  " };
    }
  };
  const reply = await generateRaimeiReply(binding, [
    { role: "user", content: "相談です" }
  ], "light");
  assert.equal(reply, "まず状況を整理しよう。");
  assert.equal(captured.model, RAIMEI_MODEL);
  assert.equal(captured.options.store, false);
  assert.equal(captured.options.stream, false);
  assert.equal(captured.options.max_completion_tokens, 600);
});

test("empty model output is rejected", async () => {
  await assert.rejects(() => generateRaimeiReply({
    run: async () => ({ response: "" })
  }, [{ role: "user", content: "相談" }], "light"), /AI_EMPTY_RESPONSE/);
});
