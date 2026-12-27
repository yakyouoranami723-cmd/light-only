import test from "node:test";
import assert from "node:assert/strict";
import {
  getStringField,
  loadAuthorizedChatContext,
  loadAuthorizedChatSnapshot,
  searchClubKnowledgeRecords
} from "../src/firestore-rest.js";
import { selectFirestoreSearchTokens } from "../src/context-retrieval.js";
import { createKnowledgeSearchTokens } from "../../raimei-app/src/knowledge-search.js";

const projectId = "raimei-test";
const clubId = "light-music-club";
const uid = "uid-123";
const conversationId = "conversation-1";
const clientMessageId = "message-2";

function document(name, fields, updateTime = "2026-12-26T06:00:00.000000Z") {
  return {
    name,
    updateTime,
    fields: Object.fromEntries(Object.entries(fields).map(([key, value]) => [
      key, { stringValue: value }
    ]))
  };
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
  assert.equal(context.conversationUpdateTime, "2026-12-26T06:00:00.000000Z");
  assert.equal(context.assistantMessageId, "assistant_" + clientMessageId);
  assert.equal(context.completedAssistantMessage, null);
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
  assert.equal(context.completedAssistantMessage?.name, path + "assistant_" + clientMessageId);
  assert.equal(context.completedAssistantMessage?.fields?.text?.stringValue, "保存済みの返答です。");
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

test("Firestore search terms match the app's stored Japanese search-token index", () => {
  const queryTokens = selectFirestoreSearchTokens("ゲイン");
  const storedTokens = createKnowledgeSearchTokens({
    title: "ミキサーのゲイン基礎",
    details: "ゲインは入力段の信号レベルを調整する。",
    tags: ["PA", "ミキサー"]
  });
  assert.ok(queryTokens.length > 0);
  assert.ok(queryTokens.every((token) => storedTokens.includes(token)));
});

test("club knowledge search uses a bounded array-contains-any query with the caller ID token", async () => {
  let captured;
  const record = {
    name: "projects/raimei-test/databases/(default)/documents/clubs/light-music-club/knowledge/k1",
    fields: {
      title: { stringValue: "ミキサーのゲイン基礎" },
      details: { stringValue: "ゲインは入力段のレベル調整。" },
      tags: { arrayValue: { values: [{ stringValue: "PA" }, { stringValue: "ゲイン" }] } },
      source: { stringValue: "部内PA資料" },
      certainty: { stringValue: "confirmed" },
      validity: { stringValue: "current" },
      createdByUid: { stringValue: "teacher-uid" }
    }
  };
  const records = await searchClubKnowledgeRecords({
    projectId,
    clubId,
    idToken: "signed.firebase.id.token",
    queryText: "ミキサーのゲインについて",
    fetcher: async (url, init) => {
      captured = { url: String(url), init, body: JSON.parse(init.body) };
      return new Response(JSON.stringify([{ document: record }]), { status: 200 });
    }
  });
  assert.match(captured.url, /documents\/clubs\/light-music-club:runQuery$/);
  assert.equal(captured.init.method, "POST");
  assert.equal(captured.init.headers.authorization, "Bearer signed.firebase.id.token");
  assert.equal(captured.body.structuredQuery.from[0].collectionId, "knowledge");
  assert.equal(captured.body.structuredQuery.where.fieldFilter.field.fieldPath, "searchTokens");
  assert.equal(captured.body.structuredQuery.where.fieldFilter.op, "ARRAY_CONTAINS_ANY");
  assert.ok(captured.body.structuredQuery.where.fieldFilter.value.arrayValue.values.length <= 10);
  assert.equal(captured.body.structuredQuery.limit, 25);
  assert.deepEqual(records, [{
    id: "k1", scope: "club", title: "ミキサーのゲイン基礎",
    details: "ゲインは入力段のレベル調整。", tags: ["PA", "ゲイン"],
    source: "部内PA資料", certainty: "confirmed", validity: "current",
    sourceUid: "teacher-uid", sourceId: "k1"
  }]);
});

test("club knowledge search rejects invalid IDs, missing auth and provider failures", async () => {
  await assert.rejects(() => searchClubKnowledgeRecords({
    projectId, clubId: "../other", idToken: "signed.firebase.id.token",
    queryText: "PA", fetcher: async () => new Response("no", { status: 500 })
  }), /INVALID_DOCUMENT_PATH/);
  await assert.rejects(() => searchClubKnowledgeRecords({
    projectId, clubId, idToken: "", queryText: "PA"
  }), /MISSING_ID_TOKEN/);
  await assert.rejects(() => searchClubKnowledgeRecords({
    projectId, clubId, idToken: "signed.firebase.id.token", queryText: "PA",
    fetcher: async () => new Response("no", { status: 500 })
  }), /KNOWLEDGE_SEARCH_FAILED/);
});

test("empty club knowledge query performs no Firestore read", async () => {
  let called = false;
  const results = await searchClubKnowledgeRecords({
    projectId, clubId, idToken: "signed.firebase.id.token", queryText: " ",
    fetcher: async () => { called = true; return new Response("[]"); }
  });
  assert.deepEqual(results, []);
  assert.equal(called, false);
});

test("member and owner-only conversation checks start concurrently before message history", async () => {
  let memberReadPending = false;
  let conversationStartedDuringMemberRead = false;
  const fetcher = async (input) => {
    const url = String(input);
    if (url.includes("/documents/clubs/")) {
      memberReadPending = true;
      await Promise.resolve();
      memberReadPending = false;
      return new Response(JSON.stringify(document("member", {
        status: "active", role: "member"
      })), { status: 200 });
    }
    if (url.includes("/documents/users/") && url.includes("/conversations/") && !url.includes("/messages")) {
      conversationStartedDuringMemberRead = memberReadPending;
      return new Response(JSON.stringify({
        updateTime: "2026-12-26T06:00:00.000000Z",
        ...document("conversation", {
          ownerUid: uid, status: "active", mode: "auto"
        })
      }), { status: 200 });
    }
    if (url.includes("/messages?")) {
      return new Response(JSON.stringify({
        documents: [document("projects/raimei-test/databases/(default)/documents/users/uid-123/conversations/conversation-1/messages/" + clientMessageId, { role: "user", text: "今の質問" })]
      }), { status: 200 });
    }
    return new Response("not found", { status: 404 });
  };
  const context = await loadAuthorizedChatContext({ ...baseArgs, fetcher });
  assert.equal(conversationStartedDuringMemberRead, true);
  assert.equal(context.history[0].content, "今の質問");
});

test("post-inference snapshot reads only the latest message while preserving authorization checks", async () => {
  const messagePath = "projects/raimei-test/databases/(default)/documents/users/uid-123/conversations/conversation-1/messages/";
  let requestedPageSize = "";
  let requestedFieldPaths = [];
  const fetcher = async (input) => {
    const url = String(input);
    if (url.includes("/documents/clubs/")) {
      return new Response(JSON.stringify(document("member", { status: "active" })), { status: 200 });
    }
    if (url.includes("/documents/users/") && url.includes("/conversations/") && !url.includes("/messages")) {
      return new Response(JSON.stringify({
        updateTime: "2026-12-26T06:00:00.000000Z",
        ...document("conversation", { ownerUid: uid, status: "active", mode: "oto" })
      }), { status: 200 });
    }
    if (url.includes("/messages?")) {
      const query = new URL(url).searchParams;
      requestedPageSize = query.get("pageSize") || "";
      requestedFieldPaths = query.getAll("mask.fieldPaths");
      return new Response(JSON.stringify({
        documents: [document(messagePath + clientMessageId, { role: "user" })]
      }), { status: 200 });
    }
    return new Response("not found", { status: 404 });
  };
  const snapshot = await loadAuthorizedChatSnapshot({ ...baseArgs, fetcher });
  assert.equal(requestedPageSize, "1");
  assert.deepEqual(requestedFieldPaths, ["role", "replyToMessageId"]);
  assert.equal(snapshot.conversationMode, "oto");
  assert.equal(snapshot.conversationUpdateTime, "2026-12-26T06:00:00.000000Z");
  assert.equal(snapshot.assistantMessageId, "assistant_" + clientMessageId);
});

test("post-inference snapshot rejects a changed latest message", async () => {
  const fetcher = async (input) => {
    const url = String(input);
    if (url.includes("/documents/clubs/")) {
      return new Response(JSON.stringify(document("member", { status: "active" })), { status: 200 });
    }
    if (url.includes("/documents/users/") && url.includes("/conversations/") && !url.includes("/messages")) {
      return new Response(JSON.stringify({
        updateTime: "2026-12-26T06:00:00.000000Z",
        ...document("conversation", { ownerUid: uid, status: "active" })
      }), { status: 200 });
    }
    if (url.includes("/messages?")) {
      return new Response(JSON.stringify({
        documents: [document("another-message", { role: "user" })]
      }), { status: 200 });
    }
    return new Response("not found", { status: 404 });
  };
  await assert.rejects(() => loadAuthorizedChatSnapshot({ ...baseArgs, fetcher }), /MESSAGE_NOT_LATEST/);
});
