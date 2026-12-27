# RAIMEI First-Chat Acceptance Checklist

Status: PARTIALLY EXECUTED — TEAM A SOURCE/MOCK PASS; TEAM B CI PENDING; REAL-MODEL / IPHONE NOT EXECUTED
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
- [x] Team A App tests/check and Gateway tests/check pass on the PR #8 code-bearing head (runs 52093397487 / 52093397482).
- [ ] Team B `chat-engine.test.mjs` and evaluation metadata tests pass.
- [x] Request contract agrees: `POST /v1/chat`; Bearer Firebase ID token; `conversationId`, `clientMessageId`, `persona` (source and synthetic handler test).
- [x] Persona interface agrees: `choosePersona(requestedPersona, conversationMode, latestUserText)`; persisted PWA `conversationMode` is used. Do not wire a duplicate command parser.
- [x] Success contract agrees: `text`, `persona`, `model`, `cached`, `references`; known `error.code` values map to Japanese UI messages (source/tests).
- [x] Local Worker / mock tests prove a single synthetic Gateway call, Japanese response, correct persona, deterministic assistant persistence/idempotent retry and Japanese error handling (Team A synthetic integration + Gateway test suite; AI disabled in Worker health smoke).

Label all results in this section **LOCAL/MOCK**. A Worker `/health` check with AI disabled is not model inference. A returned model ID is not proof that the provider executed the model.


## 1.1 Verified source/mock checkpoint — 2026-12-27

<badge color="success">Team A A-002 REVIEW accepted</badge>

The following evidence is complete for the source/mock layer only:

| Evidence | Recorded value |
|---|---|
| Parent integration head | `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef` |
| Team A PR #8 head | `33a7ce99bd6d783c6318950819d2b4583b4dc699` |
| Team B PR #6 head at last fetch | `a38a0280f0c4a86cb368d8af247a2290ecd9a6ac` |
| Team B prompt version | `raimei-light-oto-v1.4` |
| Selected model ID | `@cf/google/gemma-4-26b-a4b-it` (configured constant only; no provider call) |
| App CI | [52093397487 — success](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52093397487) |
| Gateway CI | [52093397482 — success](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52093397482) |
| Firestore Rules CI | [52069891004 — success](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52069891004) on parent integration head; synthetic Rules workflow only |
| C-002 fixture correction | Incorporated byte-identically in PR #8; redundant PR #9 closed without merge |

The Team A PR #8 tests include a fake-identity / mocked-Firebase / injected-Worker integration path returning a Japanese assistant payload, plus persisted-mode routing, retry/idempotency and error-contract coverage. Team C independently reviewed this slice and accepted A-002 for source/mock only. The Green Gateway workflow's Worker health smoke used AI disabled, so it is not a live inference test.

**Team B is still outstanding:** the 27-case v1.4 corpus and static 27/27 router check are source-level evidence, but the latest PR #6 Gateway workflow `52095164157` was still IN_PROGRESS on head `a38a028...` at last fetch. Do not mark Team B CI or integrated B-002 acceptance complete until a current-head run concludes. Keep this separate from Team A's green App/Gateway result.

These results do not prove actual Gemma output quality, live Firebase/production Rules, deployed Worker, installed-PWA refresh/acceptance, or real iPhone behavior.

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


## Current acceptance decision

- **Source/mock milestone:** Team A A-002 accepted by independent Team C review.
- **Team B persona source:** v1.4 / 27 fixtures / static route check complete; current-head Actions CI still pending at the latest fetch.
- **Actual selected-model inference:** NOT RUN.
- **Installed iPhone PWA acceptance:** NOT RUN.
- **Overall first-chat:** NOT DONE.
