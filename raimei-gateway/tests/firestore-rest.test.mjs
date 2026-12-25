import test from "node:test";
import assert from "node:assert/strict";
import {
  getStringField,
  loadAuthorizedChatContext
} from "../src/firestore-rest.js";

const projectId = "raimei-test";
const clubId = "light-music-club";
const uid = "uid-123";
const conversationId = "conversation-1";
const clientMessageId = "message-2";

function document(name, fields) {
  return { name, fields: Object.fromEntries(Object.entries(fields).map(([key, value]) => [
    key, { stringValue: value }
  ])) };
}

function createFetcher({ memberStatus = "active", conversationStatus = "active", latestMessageId = clientMessageId, messageDocuments = null } = {}) {
  return async (input) => {
    const url = String(input);
    if (url.includes("/documents/clubs/")) {
      return new Response(JSON.stringify(document("member", {
        status: memberStatus,
        role: "member"
      })), { status: 200 });
    }
    if (url.includes("/documents/users/") && url.includes("/conversations/") && !url.includes("/messages")) {
      return new Response(JSON.stringify(document("conversation", {
        ownerUid: uid,
        status: conversationStatus,
        mode: "auto"
      })), { status: 200 });
    }
    if (url.includes("/messages?")) {
      const documents = messageDocuments || [
        document("projects/raimei-test/databases/(default)/documents/users/uid-123/conversations/conversation-1/messages/" + latestMessageId, {
          role: "user", text: "今の質問"
        }),
        document("projects/raimei-test/databases/(default)/documents/users/uid-123/conversations/conversation-1/messages/message-1", {
          role: "user", text: "前の質問"
        })
      ];
      return new Response(JSON.stringify({ documents }), { status: 200 });
    }
    return new Response("not found", { status: 404 });
  };
}

const baseArgs = {
  projectId,
  clubId,
  uid,
  idToken: "signed.firebase.id.token",
  conversationId,
  clientMessageId
};

test("Firestore string field reader returns only actual string values", () => {
  assert.equal(getStringField({ fields: { status: { stringValue: "active" } } }, "status"), "active");
  assert.equal(getStringField({ fields: { status: { booleanValue: true } } }, "status"), "");
});

test("only an active club member can load their active conversation context", async () => {
  const context = await loadAuthorizedChatContext({
    ...baseArgs,
    fetcher: createFetcher()
  });
  assert.equal(context.uid, uid);
  assert.equal(context.conversationId, conversationId);
  assert.equal(context.conversationMode, "auto");
  assert.equal(context.assistantMessageId, "assistant_" + clientMessageId);
  assert.deepEqual(context.history, [
    { role: "user", content: "前の質問" },
    { role: "user", content: "今の質問" }
  ]);
});

test("retry after a deterministic assistant reply reloads the original user turn for idempotency", async () => {
  const path = "projects/raimei-test/databases/(default)/documents/users/uid-123/conversations/conversation-1/messages/";
  const messageDocuments = [
    document(path + "assistant_" + clientMessageId, {
      role: "assistant",
      text: "保存済みの返答です。",
      replyToMessageId: clientMessageId
    }),
    document(path + clientMessageId, {
      role: "user",
      text: "今の質問"
    }),
    document(path + "assistant_message-1", {
      role: "assistant",
      text: "前の返答です。",
      replyToMessageId: "message-1"
    }),
    document(path + "message-1", {
      role: "user",
      text: "前の質問"
    })
  ];
  const context = await loadAuthorizedChatContext({
    ...baseArgs,
    fetcher: createFetcher({ messageDocuments })
  });
  assert.equal(context.assistantMessageId, "assistant_" + clientMessageId);
  assert.deepEqual(context.history, [
    { role: "user", content: "前の質問" },
    { role: "assistant", content: "前の返答です。" },
    { role: "user", content: "今の質問" }
  ]);
  assert.ok(!context.history.some((item) => item.content === "保存済みの返答です。"));
});

test("a latest assistant message for a different user turn is not treated as an idempotent retry", async () => {
  const path = "projects/raimei-test/databases/(default)/documents/users/uid-123/conversations/conversation-1/messages/";
  const messageDocuments = [
    document(path + "assistant_" + clientMessageId, {
      role: "assistant",
      text: "別の質問への返答",
      replyToMessageId: "some-other-message"
    }),
    document(path + clientMessageId, {
      role: "user",
      text: "今の質問"
    })
  ];
  await assert.rejects(() => loadAuthorizedChatContext({
    ...baseArgs,
    fetcher: createFetcher({ messageDocuments })
  }), /MESSAGE_NOT_LATEST/);
});

test("inactive members are rejected before reading conversation messages", async () => {
  await assert.rejects(() => loadAuthorizedChatContext({
    ...baseArgs,
    fetcher: createFetcher({ memberStatus: "pending" })
  }), /NOT_ACTIVE_MEMBER/);
});

test("archived or missing conversations are not available for chat", async () => {
  await assert.rejects(() => loadAuthorizedChatContext({
    ...baseArgs,
    fetcher: createFetcher({ conversationStatus: "archived" })
  }), /CONVERSATION_NOT_AVAILABLE/);
});

test("a stale or non-latest user message cannot trigger a second reply", async () => {
  await assert.rejects(() => loadAuthorizedChatContext({
    ...baseArgs,
    fetcher: createFetcher({ latestMessageId: "another-message" })
  }), /MESSAGE_NOT_LATEST/);
});

 
test("context keeps latest message whole and drops older messages that do not fit", async () => {
  const latestText = "氏名：佐々木太郎。" + "あ".repeat(14990);
  const olderText = "古いメモ".repeat(2000);
  const path = "projects/raimei-test/databases/(default)/documents/users/uid-123/conversations/conversation-1/messages/";
  const messageDocuments = [
    document(path + clientMessageId, { role: "user", text: latestText }),
    document(path + "message-1", { role: "assistant", text: olderText })
  ];
  const context = await loadAuthorizedChatContext({
    ...baseArgs,
    fetcher: createFetcher({ messageDocuments })
  });
  assert.deepEqual(context.history, [{ role: "user", content: latestText }]);
  assert.equal(context.history[0].content.length, latestText.length);
});

test("a latest message above the 20,000-character limit fails closed instead of being cut", async () => {
  const path = "projects/raimei-test/databases/(default)/documents/users/uid-123/conversations/conversation-1/messages/";
  const messageDocuments = [
    document(path + clientMessageId, { role: "user", text: "あ".repeat(20001) })
  ];
  await assert.rejects(() => loadAuthorizedChatContext({
    ...baseArgs,
    fetcher: createFetcher({ messageDocuments })
  }), /MESSAGE_TOO_LONG/);
});
