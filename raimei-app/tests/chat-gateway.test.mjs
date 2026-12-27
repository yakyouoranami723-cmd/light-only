import test from "node:test";
import assert from "node:assert/strict";
import { requestRaimeiChatReply } from "../src/chat-gateway.js";

test("client sends only conversation identifiers and persona with a Firebase token", async () => {
  let captured;
  const result = await requestRaimeiChatReply({
    gatewayUrl: "https://raimei-gateway.example",
    getIdToken: async () => "a-realistic-firebase-id-token",
    conversationId: "conversation-1",
    clientMessageId: "message-1",
    persona: "oto",
    fetcher: async (url, init) => {
      captured = { url, init };
      return new Response(JSON.stringify({
        text: "確認したい条件を分けます。",
        persona: "oto",
        model: "@cf/google/gemma-4-26b-a4b-it",
        cached: false
      }), { status: 200 });
    }
  });

  assert.equal(captured.url, "https://raimei-gateway.example/v1/chat");
  assert.equal(captured.init.headers.authorization, "Bearer a-realistic-firebase-id-token");
  assert.deepEqual(JSON.parse(captured.init.body), {
    conversationId: "conversation-1",
    clientMessageId: "message-1",
    persona: "oto"
  });
  assert.equal(result.text, "確認したい条件を分けます。");
  assert.equal(result.persona, "oto");
  assert.equal(result.cached, false);
});

test("client rejects non-HTTPS endpoints and invalid identifiers", async () => {
  await assert.rejects(() => requestRaimeiChatReply({
    gatewayUrl: "http://raimei-gateway.example",
    getIdToken: async () => "a-realistic-firebase-id-token",
    conversationId: "conversation-1",
    clientMessageId: "message-1"
  }), /接続先設定が不正/);

  await assert.rejects(() => requestRaimeiChatReply({
    gatewayUrl: "https://raimei-gateway.example",
    getIdToken: async () => "a-realistic-firebase-id-token",
    conversationId: "../other-user",
    clientMessageId: "message-1"
  }), /情報が不足/);
});

test("client converts authorization and disabled errors to Japanese messages", async () => {
  await assert.rejects(() => requestRaimeiChatReply({
    gatewayUrl: "https://raimei-gateway.example",
    getIdToken: async () => "a-realistic-firebase-id-token",
    conversationId: "conversation-1",
    clientMessageId: "message-1",
    fetcher: async () => new Response(JSON.stringify({
      error: { code: "AI_DISABLED" }
    }), { status: 503 })
  }), /有効化されていません/);
});

test("client explains temporary Workers AI capacity rejection", async () => {
  await assert.rejects(() => requestRaimeiChatReply({
    gatewayUrl: "https://raimei-gateway.example",
    getIdToken: async () => "a-realistic-firebase-id-token",
    conversationId: "conversation-1",
    clientMessageId: "message-1",
    fetcher: async () => new Response(JSON.stringify({
      error: { code: "AI_CAPACITY_BUSY" }
    }), { status: 503 })
  }), /AIの処理が混み合っています/u);
});

test("client explains when the model output reached its length limit", async () => {
  await assert.rejects(() => requestRaimeiChatReply({
    gatewayUrl: "https://raimei-gateway.example",
    getIdToken: async () => "a-realistic-firebase-id-token",
    conversationId: "conversation-1",
    clientMessageId: "message-1",
    fetcher: async () => new Response(JSON.stringify({
      error: { code: "AI_OUTPUT_TRUNCATED" }
    }), { status: 502 })
  }), /回答が長さの上限で途中までになりました/u);
});

test("client explains when the same message is already being processed", async () => {
  await assert.rejects(() => requestRaimeiChatReply({
    gatewayUrl: "https://raimei-gateway.example",
    getIdToken: async () => "a-realistic-firebase-id-token",
    conversationId: "conversation-1",
    clientMessageId: "message-1",
    fetcher: async () => new Response(JSON.stringify({
      error: { code: "CHAT_REPLY_IN_PROGRESS" }
    }), { status: 409, headers: { "retry-after": "2" } })
  }), /このメッセージの返信を作成中です/u);
});

test("client explains coordinator failure without retrying as a generic inference error", async () => {
  await assert.rejects(() => requestRaimeiChatReply({
    gatewayUrl: "https://raimei-gateway.example",
    getIdToken: async () => "a-realistic-firebase-id-token",
    conversationId: "conversation-1",
    clientMessageId: "message-1",
    fetcher: async () => new Response(JSON.stringify({
      error: { code: "CHAT_COORDINATOR_UNAVAILABLE" }
    }), { status: 503 })
  }), /重複実行を確認できませんでした/u);
});

test("client does not expose a message body or user UID in the gateway request", async () => {
  let body;
  await requestRaimeiChatReply({
    gatewayUrl: "https://raimei-gateway.example",
    getIdToken: async () => "a-realistic-firebase-id-token",
    conversationId: "conversation-1",
    clientMessageId: "message-1",
    fetcher: async (_url, init) => {
      body = JSON.parse(init.body);
      return new Response(JSON.stringify({ text: "返信", persona: "light" }), { status: 200 });
    }
  });
  assert.equal(Object.hasOwn(body, "message"), false);
  assert.equal(Object.hasOwn(body, "uid"), false);
});

test("client explains fail-closed privacy masking errors", async () => {
  await assert.rejects(() => requestRaimeiChatReply({
    gatewayUrl: "https://raimei-gateway.example",
    getIdToken: async () => "a-realistic-firebase-id-token",
    conversationId: "conversation-1",
    clientMessageId: "message-1",
    fetcher: async () => new Response(JSON.stringify({
      error: { code: "PRIVACY_PROCESSING_UNAVAILABLE" }
    }), { status: 503 })
  }), /個人情報の保護処理を完了できなかったため/u);
});

test("client explains that overlong history was not sent to the model", async () => {
  await assert.rejects(() => requestRaimeiChatReply({
    gatewayUrl: "https://raimei-gateway.example",
    getIdToken: async () => "a-realistic-firebase-id-token",
    conversationId: "conversation-1",
    clientMessageId: "message-1",
    fetcher: async () => new Response(JSON.stringify({
      error: { code: "MESSAGE_TOO_LONG" }
    }), { status: 413 })
  }), /20,000文字を超えるため/u);
});

test("client accepts only bounded, typed source references from the Gateway", async () => {
  const result = await requestRaimeiChatReply({
    gatewayUrl: "https://raimei-gateway.example",
    getIdToken: async () => "a-realistic-firebase-id-token",
    conversationId: "conversation-1",
    clientMessageId: "message-1",
    fetcher: async () => new Response(JSON.stringify({
      text: "回答です。",
      persona: "light",
      references: [
        { id: "k1", scope: "club", title: "PA基礎", source: "講習会", certainty: "confirmed", validity: "current" },
        { id: "band-record", scope: "band", title: "バンド内資料" },
        { id: "personal-record", scope: "personal", title: "個人メモ" },
        { id: "x", scope: "unknown", title: "不正な範囲" },
        { id: "broken", scope: "club" }
      ]
    }), { status: 200 })
  });
  assert.equal(result.references.length, 1);
  assert.equal(result.references[0].id, "k1");
  assert.equal(result.references[0].scope, "club");
  assert.deepEqual(result.references.map((item) => item.scope), ["club"]);
});

test("client explains Gateway request rate limiting in Japanese", async () => {
  await assert.rejects(() => requestRaimeiChatReply({
    gatewayUrl: "https://raimei-gateway.example",
    getIdToken: async () => "a-realistic-firebase-id-token",
    conversationId: "conversation-1",
    clientMessageId: "message-1",
    fetcher: async () => new Response(JSON.stringify({
      error: { code: "RATE_LIMITED" }
    }), { status: 429 })
  }), /送信回数の上限に達しました/u);
});

test("client fails closed with a specific message when the Gateway rate limiter is unavailable", async () => {
  await assert.rejects(() => requestRaimeiChatReply({
    gatewayUrl: "https://raimei-gateway.example",
    getIdToken: async () => "a-realistic-firebase-id-token",
    conversationId: "conversation-1",
    clientMessageId: "message-1",
    fetcher: async () => new Response(JSON.stringify({
      error: { code: "RATE_LIMIT_UNAVAILABLE" }
    }), { status: 503 })
  }), /利用制限を確認できなかったため/u);
});

test("client gives specific guidance for malformed Gateway requests and endpoint configuration errors", async () => {
  const cases = [
    ["INVALID_JSON", 400, /データを読み取れませんでした/u],
    ["INVALID_REQUEST", 400, /AI送信の形式が正しくありません/u],
    ["NOT_FOUND", 404, /APIが見つかりません/u],
    ["ORIGIN_NOT_ALLOWED", 403, /接続元はAI Gatewayで許可されていません/u],
    ["PAYLOAD_TOO_LARGE", 413, /送信データが上限を超えています/u]
  ];

  for (const [code, status, message] of cases) {
    await assert.rejects(() => requestRaimeiChatReply({
      gatewayUrl: "https://raimei-gateway.example",
      getIdToken: async () => "a-realistic-firebase-id-token",
      conversationId: "conversation-1",
      clientMessageId: "message-1",
      fetcher: async () => new Response(JSON.stringify({
        error: { code }
      }), { status })
    }), message, code);
  }
});



test("client explains when Gateway cannot verify conversation authorization state", async () => {
  await assert.rejects(() => requestRaimeiChatReply({
    gatewayUrl: "https://raimei-gateway.example",
    getIdToken: async () => "a-realistic-firebase-id-token",
    conversationId: "conversation-1",
    clientMessageId: "message-1",
    fetcher: async () => new Response(JSON.stringify({
      error: { code: "AUTHORIZATION_UNAVAILABLE" }
    }), { status: 503 })
  }), /会話の利用状態を確認できませんでした/u);
});
