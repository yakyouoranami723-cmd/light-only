const ERROR_MESSAGES = Object.freeze({
  AI_DISABLED: "AI応答はまだ有効化されていません。",
  NOT_AUTHORIZED_MEMBER: "部活メンバーとしての利用権限を確認できませんでした。",
  CONVERSATION_NOT_AVAILABLE: "この会話を利用できません。状態を更新してください。",
  MESSAGE_NOT_LATEST: "会話が更新されています。履歴を更新してから再試行してください。",
  MESSAGE_TOO_LONG: "最新の会話メッセージが20,000文字を超えるため、AIへの送信を停止しました。文章を分けて新しい会話で送信してください。",
  UNAUTHENTICATED: "ログイン状態を確認できません。再ログインしてください。",
  AUTH_UNAVAILABLE: "認証サーバーに接続できませんでした。",
  AUTHORIZATION_UNAVAILABLE: "会話の利用状態を確認できませんでした。時間をおいて再試行してください。",
  AI_INFERENCE_FAILED: "AIから応答を取得できませんでした。時間をおいて再試行してください。",
  AI_OUTPUT_TRUNCATED: "回答が長さの上限で途中までになりました。質問を分けるか、要点を絞って再送してください。",
  AI_CAPACITY_BUSY: "AIの処理が混み合っています。少し待ってから再試行してください。",
  CHAT_REPLY_IN_PROGRESS: "このメッセージの返信を作成中です。少し待ってから履歴を更新してください。",
  CHAT_COORDINATOR_UNAVAILABLE: "同じメッセージの重複実行を確認できませんでした。安全のため送信を停止しました。時間をおいて再試行してください。",
  INVALID_JSON: "AI Gatewayに送ったデータを読み取れませんでした。アプリを再読み込みして再試行してください。",
  INVALID_REQUEST: "AI送信の形式が正しくありません。アプリを再読み込みして再試行してください。",
  NOT_FOUND: "AI GatewayのAPIが見つかりません。接続先URLの設定を確認してください。",
  ORIGIN_NOT_ALLOWED: "このアプリの接続元はAI Gatewayで許可されていません。接続設定を確認してください。",
  PAYLOAD_TOO_LARGE: "送信データが上限を超えています。会話を分けて再試行してください。",
  RATE_LIMITED: "送信回数の上限に達しました。少し時間をおいて再試行してください。",
  RATE_LIMIT_UNAVAILABLE: "利用制限を確認できなかったため、安全のためAI送信を停止しました。時間をおいて再試行してください。",
  PRIVACY_PROCESSING_UNAVAILABLE: "個人情報の保護処理を完了できなかったため、AIへの送信を停止しました。内容を確認してから再試行してください。",
  ASSISTANT_SAVE_FAILED: "AIの応答を保存できませんでした。再試行してください。",
  CHAT_STATE_UNAVAILABLE: "会話の状態を確認できませんでした。再試行してください。",
  CONTEXT_RETRIEVAL_UNAVAILABLE: "部活の保存資料を検索できなかったため、資料を使った回答を停止しました。少し時間をおいて再試行してください。",
  SERVER_NOT_CONFIGURED: "AI Gatewayの設定がまだ完了していません。"
});

function validId(value) {
  return typeof value === "string" &&
    value.length >= 1 &&
    value.length <= 128 &&
    /^[A-Za-z0-9_-]+$/.test(value);
}

export async function requestRaimeiChatReply({
  gatewayUrl,
  getIdToken,
  conversationId,
  clientMessageId,
  persona = "auto",
  fetcher = fetch
}) {
  let endpoint;
  try {
    endpoint = new URL(gatewayUrl);
  } catch {
    throw new Error("AI Gatewayの接続先が設定されていません。");
  }
  if (endpoint.protocol !== "https:" || endpoint.pathname !== "/" ||
      endpoint.search || endpoint.hash) {
    throw new Error("AI Gatewayの接続先設定が不正です。");
  }
  if (typeof getIdToken !== "function" ||
      !validId(conversationId) ||
      !validId(clientMessageId) ||
      !["auto", "oto"].includes(persona)) {
    throw new Error("AI送信に必要な情報が不足しています。");
  }

  const idToken = await getIdToken();
  if (typeof idToken !== "string" || idToken.length < 20) {
    throw new Error(ERROR_MESSAGES.UNAUTHENTICATED);
  }

  let response;
  try {
    response = await fetcher(endpoint.origin + "/v1/chat", {
      method: "POST",
      headers: {
        authorization: "Bearer " + idToken,
        "content-type": "application/json"
      },
      body: JSON.stringify({ conversationId, clientMessageId, persona })
    });
  } catch {
    throw new Error("AI Gatewayに接続できませんでした。通信状態を確認してください。");
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("AI Gatewayから正しい応答を受け取れませんでした。");
  }
  if (!response.ok) {
    const code = payload?.error?.code;
    throw new Error(ERROR_MESSAGES[code] || "AI応答を取得できませんでした。");
  }
  if (typeof payload?.text !== "string" || !payload.text.trim()) {
    throw new Error("AIから空の応答が返されました。");
  }
  return {
    text: payload.text,
    persona: payload.persona === "oto" ? "oto" : "light",
    model: typeof payload.model === "string" ? payload.model : "",
    cached: payload.cached === true,
    references: Array.isArray(payload.references)
      ? payload.references.filter((item) =>
          item && typeof item.id === "string" &&
          item.scope === "club" &&
          typeof item.title === "string"
        ).slice(0, 8).map((item) => ({
          id: item.id.slice(0, 128),
          scope: item.scope,
          title: item.title.slice(0, 120),
          source: typeof item.source === "string" ? item.source.slice(0, 500) : "",
          certainty: typeof item.certainty === "string" ? item.certainty.slice(0, 32) : "",
          validity: typeof item.validity === "string" ? item.validity.slice(0, 32) : "",
          bandId: typeof item.bandId === "string" ? item.bandId.slice(0, 128) : ""
        }))
      : []
  };
}
