import test from "node:test";
import assert from "node:assert/strict";
import {
  conversationPath,
  messagesPath,
  createConversationRecord,
  createMessageRecord,
  normalizeConversationTitle,
  validateConversationMode,
  validateMessageText
} from "../src/conversation-schema.js";

test("conversation paths are always nested under the authenticated user's namespace", () => {
  assert.deepEqual(conversationPath("uid-a", "conv-1"), ["users", "uid-a", "conversations", "conv-1"]);
  assert.deepEqual(messagesPath("uid-a", "conv-1"), ["users", "uid-a", "conversations", "conv-1", "messages"]);
  assert.throws(() => conversationPath("", "conv-1"));
});

test("conversation records accept only supported modes and owner identity", () => {
  assert.equal(validateConversationMode("auto"), true);
  assert.equal(validateConversationMode("oto"), true);
  assert.equal(validateConversationMode("light"), false);
  assert.deepEqual(createConversationRecord({ uid: "uid-a", mode: "oto" }), {
    ownerUid: "uid-a", mode: "oto", title: "新しい会話", summary: "", status: "active", schemaVersion: 1
  });
  assert.throws(() => createConversationRecord({ uid: "uid-a", mode: "admin" }));
});

test("conversation titles are normalized and capped", () => {
  assert.equal(normalizeConversationTitle("  PA   の   相談 "), "PA の 相談");
  assert.equal(normalizeConversationTitle(""), "新しい会話");
  assert.equal(normalizeConversationTitle("x".repeat(140)).length, 120);
});

test("messages reject empty or oversized text and invalid roles", () => {
  assert.equal(validateMessageText("  hello  "), true);
  assert.equal(validateMessageText("  "), false);
  assert.equal(validateMessageText("x".repeat(20001)), false);
  assert.deepEqual(createMessageRecord({ text: "  hello  " }), { role: "user", text: "hello" });
  assert.throws(() => createMessageRecord({ role: "system", text: "no" }));
});
