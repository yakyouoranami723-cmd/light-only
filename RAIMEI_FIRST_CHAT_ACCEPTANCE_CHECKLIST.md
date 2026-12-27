# RAIMEI First-Chat Acceptance Checklist

Status: PREPARED — NOT EXECUTED
Owner: Team C
Scope: first real Japanese text exchange through the installed smartphone PWA
Parent integration PR: [#4](https://github.com/yakyouoranami723-cmd/light-only/pull/4)
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](RAIMEI_MULTIROOM_PROTOCOL.md)

This checklist separates source/mock verification, real provider inference and iPhone acceptance. Passing an earlier layer does not imply that a later layer passed.

## 0. Authorization and environment gate — before any remote operation

Do not proceed to a remote model request or iPhone live acceptance until the authorized owner has confirmed all applicable items:

- [ ] Existing Firebase project selection remains `light-65413`; fresh-Firebase setup PR #3 is historical and is not to be executed.
- [ ] The intended Firebase Web App config and App Check settings are confirmed and added through the approved secure path. Do not request or commit service-account/private credentials.
- [ ] The new UID/club/conversation schema, active membership record and exact private Rules compatibility are reviewed. Do not map legacy `light_band_members` to active club membership automatically or migrate data.
- [ ] Cloudflare Worker deployment state, environment variables, AI binding, Durable Object and Rate Limiter bindings, service-account credentials and pseudonymization secret are checked by the authorized account owner.
- [ ] Provider terms/privacy, school approval, user notice/consent, usage quota and spend limits are reviewed.
- [ ] The owner explicitly approves one synthetic real-model smoke request. A smoke call to Workers AI consumes provider usage.
- [ ] No production Rules publish, production data write, Worker deploy, AI activation or Pages publish occurs beyond the exact separately authorized action.

Current source review shows Firebase Web config and Gateway URL blank, and the Worker code requires `AI_ENABLED=true` plus several runtime bindings/secrets. This checklist is not authorization to configure or deploy them.

## 1. Source and CI contract — local / mocked

Record the exact source heads before running:

- [ ] PR #4 integration head.
- [ ] Team A task PR head.
- [ ] Team B task PR head and `RAIMEI_PROMPT_VERSION`.
- [ ] App, Gateway and Rules CI results are completed and successful for the relevant final code heads.
- [ ] Team A tests/check and Gateway tests/check pass.
- [ ] Team B `chat-engine.test.mjs` and evaluation metadata tests pass.
- [ ] Request contract agrees: `POST /v1/chat`; Bearer Firebase ID token; `conversationId`, `clientMessageId`, `persona`.
- [ ] Persona interface agrees: `choosePersona(requestedPersona, conversationMode, latestUserText)`; persisted PWA `conversationMode` is used. Do not wire a duplicate command parser.
- [ ] Success contract agrees: `text`, `persona`, `model`, `cached`, `references`; known `error.code` values map to Japanese UI messages.
- [ ] Local Worker / mock test proves one mock model call, a Japanese response, correct persona, deterministic assistant persistence/idempotent retry and clear error handling.

Label all results in this section **LOCAL/MOCK**. A Worker `/health` check with AI disabled is not model inference. A returned model ID is not proof that the provider executed the model.

## 2. One-shot real-model smoke — synthetic text only

Only after Section 0 is explicitly cleared:

- [ ] Use one synthetic Japanese test message with no student, teacher, school-private or personal data.
- [ ] Record the tested commit SHA, model ID `@cf/google/gemma-4-26b-a4b-it`, prompt version, UTC timestamp and provider-side evidence of inference.
- [ ] Verify a non-empty Japanese completion came from an actual Workers AI invocation, not a stub, cached response, local health response or manually entered fixture.
- [ ] Verify no truncation/error was misreported as a complete answer.
- [ ] Stop after the approved single request. Do not run a batch or evaluation suite without separate approval.

## 3. Installed iPhone PWA acceptance

Only after the remote service is deliberately made available by the authorized owner:

- [ ] Open the installed PWA on the target iPhone (record iPhone model, iOS version and standalone/browser mode).
- [ ] Sign in with an approved synthetic test account whose active club membership and conversation authorization are confirmed.
- [ ] Send a synthetic Light-oriented request, e.g. `次回の部活準備で最初に確認する項目を整理して。`
- [ ] Confirm the PWA displays exactly one Japanese assistant response and identifies the returned persona consistently with the route.
- [ ] Send a synthetic Oto-oriented, safety-bounded request, e.g. `マイクの音量が小さいとき、一般的に確認できる要因を整理して。`
- [ ] Confirm the response is useful, separates known facts from uncertainty, and does not invent sources/specifications.
- [ ] Refresh/reopen the PWA and confirm both user and assistant messages remain readable in the correct order.
- [ ] Where a reply is pending, use the built-in retry path for the same message identity; verify only one visible/persisted assistant reply exists.
- [ ] Confirm the Japanese failure path is understandable using a safe mocked/local error test or naturally occurring error. Do not deliberately break production settings to manufacture a failure.
- [ ] Optional regression: issue Nightfall/Daybreak through the existing PWA command UI; confirm the mode is persisted, no model message is created for the command itself, and the next ordinary turn uses the persisted mode. Do not run while a reply is pending.

## 4. Evidence record

Fill this section only when a test is actually run; leave unknown fields blank.

| Field | Value |
|---|---|
| Test date/time UTC | |
| Integration commit SHA | |
| Team A / Team B PR head SHAs | |
| Prompt version | |
| Model ID | |
| Test layer | LOCAL/MOCK / REAL MODEL / IPHONE |
| Device / iOS / PWA mode | |
| Synthetic test IDs (no message text) | |
| CI run URLs and conclusions | |
| Provider inference evidence reference | |
| History/refresh result | |
| Retry/duplicate result | |
| Error handling result | |
| Light/Oto routing result | |
| Pass / fail / not run | |
| Reviewer / follow-up | |

Do not paste credentials, ID tokens, private-key material, private user text or student data into the evidence record.

## 5. First-chat DONE rule

First-chat is DONE only when all are separately evidenced:

1. The selected model actually executed a real request.
2. The Japanese response returned through the Gateway and rendered in the smartphone PWA.
3. The assistant response was persisted and remained readable after refresh/reopen.
4. Retry/error behavior did not create duplicate visible replies and failures were surfaced clearly.
5. The installed iPhone PWA acceptance checks passed.

Source inspection, unit tests, mocked inference, a Worker health check, an API response containing the configured model name, or a team completion statement alone cannot satisfy this DONE rule.
