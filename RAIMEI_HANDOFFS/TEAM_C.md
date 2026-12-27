# Team C Handoff — Integration and coordination
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](../RAIMEI_MULTIROOM_PROTOCOL.md)
Board: [RAIMEI_COORDINATION_BOARD.md](../RAIMEI_COORDINATION_BOARD.md)

TASK: C-001
STATUS: CHECKPOINT
OWNER: Team C
UPDATED_UTC: 2026-12-27T06:53:00Z
BRANCH: work/team-c-C-001-coordination
BASE_SHA: f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef
COMMIT_SHA: 7c60ca611674a575b13fcd646425d736e6e796a5
FILES: RAIMEI_COORDINATION_BOARD.md; RAIMEI_HANDOFFS/TEAM_C.md; RAIMEI_WORK_LOG_CURRENT.md
RESULT: Verified actual parent PR/head/base, active PRs and branch inventory; confirmed Team A/B have no task claims or task PRs and their declared source ownership does not overlap. Opened isolated Team C Draft PR #7 targeting the integration branch, updated the central board and central work log, and documented the A/B interface and integrated/iPhone acceptance gates. Post-save comparison confirms PR #7 is 4 commits ahead / 0 behind and changes only the three Team C-owned files.
TESTS: GitHub state and source inspection only; no application test was run in this documentation checkpoint.
NOT_TESTED: actual Gemma inference; live Firebase; deployment; exact private Rules Emulator; iPhone installed-PWA acceptance.
NEXT: Re-check latest-head CI; review A/B task claims and Draft PRs when they appear; then review diffs/interfaces and complete C-002 integration after A-002 and B-002.
BLOCKER: PR #4 latest-head App/Gateway/Rules CI runs were queued at the latest inspection (52069890995, 52069891029, 52069891004). Remote real-model / iPhone acceptance remains gated on confirmed provider/project configuration and explicit owner authorization.
USER_ACTION: none for this checkpoint; only required before live configuration, remote model smoke, deployment, AI activation, Pages publication or merge.
NEXT_READER: Team A, Team B, Team C
DISCOVERABILITY: [Draft PR #7](https://github.com/yakyouoranami723-cmd/light-only/pull/7)

## Verified integration topology — 2026-12-27

- PR #4: Draft/open/unmerged; head branch `raimei/app-rebuild-2026-12-14`; head SHA `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef`; base branch `main`. The integration branch is PR #4's head branch.
- PR #7: Team C task PR, Draft/open/unmerged; branch `work/team-c-C-001-coordination`; base `raimei/app-rebuild-2026-12-14`.
- Other open PRs at inspection: #3 (fresh Firebase foundation; unrelated) and #5 (isolated Avatar Egg Forge prototype; unrelated). No Team A or Team B task PR exists.
- Team A and B handoffs both remain `READY`, branch `not yet claimed`, no commit. No A/B task branch was present in the branch inventory.
- File boundaries remain separate. Team A owns PWA/configuration and Gateway connection/route/smoke files; Team B owns `raimei-gateway/src/chat-engine.js`, its focused tests and optional persona map. A shared interface change requires a handoff before editing the other team's file.

## Team A / Team B interface contract

- PWA sends `POST {gatewayOrigin}/v1/chat` with Firebase ID token in `Authorization: Bearer ...` and JSON `{ conversationId, clientMessageId, persona }`; client persona values are `auto` or `oto`.
- Gateway invokes `generateRaimeiReply(aiBinding, history, persona, evidence)` from `raimei-gateway/src/chat-engine.js`; Team B owns persona selection and model-message assembly.
- Server-fixed model is `@cf/google/gemma-4-26b-a4b-it`. Success payload fields are `text`, `persona`, `model`, `cached`, `references`; errors return an `error.code` mapped to Japanese client messages.
- Current Gateway `index.js` imports `generateRaimeiReply`, `choosePersona` and `RAIMEI_MODEL` from Team B's file. Keep these exports and their semantics stable unless a coordinated interface change is explicitly handed off.

## Integrated conversation validation (prepared, not executed)

1. **Focused tests:** Team A App tests/check and Gateway tests/check; Team B chat-engine focused tests. Compare request field names, persona enum, model ID, export signature, response schema and error mapping.
2. **Local integrated request:** synthetic identity/history and mocked Firebase/AI bindings; send from PWA through the local Worker route. Assert route handling, exactly one mock inference call, Japanese response render, correct persona, save/idempotency behavior and clear error rendering. Label all of this local/mock only.
3. **Authorized remote model smoke:** only after owner confirmation of provider/project/terms/quota and explicit permission. Use synthetic text; record commit, model ID, UTC time, provider-side inference evidence and result.
4. **iPhone acceptance:** after user-authorized availability in installed iPhone PWA, send synthetic Japanese text; receive and render a non-mocked selected-model response; refresh/reopen and confirm history; exercise retry without duplicate visible replies; confirm clear Japanese failure handling; check at least one operational Light prompt and one technical Oto prompt. Record device, browser, PWA mode and exact evidence.
5. **DONE bar:** real selected-model inference, PWA rendering, readable history after refresh, duplicate-safe retry/error behavior and iPhone acceptance must all be evidenced separately. Code inspection, mock tests, a returned model-name field or a completion declaration alone are insufficient.

## Current CI and environment

- PR #4 head `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef` is a documentation timestamp commit after code head `71f54d9b7345c2459ec65eb6070a452c23f6f973`.
- Latest App/Gateway/Rules runs at the time of this checkpoint were queued: `52069890995`, `52069891029`, `52069891004`. Earlier runs on code head `71f54d9...` and smoke commit `8482f0a...` were cancelled; cancellations are neither pass nor fail.
- `raimei-app/firebase-config.js` fields are blank; `raimei-app/gateway-config.js` URL is blank; `AI_ENABLED` is not enabled in `wrangler.toml`. A deployed, configured, live conversation cannot be presumed.
- No app/Gateway test, actual model request, live Firebase request, deploy, AI activation, Pages publication, production write or PR merge was performed by Team C.

