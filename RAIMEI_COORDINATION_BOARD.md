# RAIMEI Coordination Board
Updated: 2026-12-27 06:52 UTC
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](RAIMEI_MULTIROOM_PROTOCOL.md)
Integration branch: `raimei/app-rebuild-2026-12-14` (current PR #4 head)
Parent integration PR: [#4 — Draft / open / unmerged](https://github.com/yakyouoranami723-cmd/light-only/pull/4)
Team C coordination PR: [#7 — Draft / open / unmerged](https://github.com/yakyouoranami723-cmd/light-only/pull/7)

## Current objective
Reach the first real Japanese text exchange with the selected model through the smartphone PWA, with safe identity checks, saved history, duplicate-safe retry and independently recorded iPhone acceptance. Do not let non-chat features delay this milestone.

## Verified GitHub topology (2026-12-27 06:47 UTC)
- PR #4: Draft/open/unmerged; head `raimei/app-rebuild-2026-12-14` at `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef`; base is `main`. It is the parent integration PR; the integration branch is its head branch.
- PR #7: Team C task PR, Draft/open/unmerged; head `work/team-c-C-001-coordination`, based on the verified PR #4 head, targeting `raimei/app-rebuild-2026-12-14`.
- Other open PRs: #3 (`raimei/fresh-firebase-foundation`, separate historical Firebase foundation) and #5 (`prototype/avatar-egg-forge-v0.1`, isolated avatar prototype). Neither is an A/B task PR.
- Team A and Team B have no task branch claim and no task Draft PR. Their latest handoffs are `READY`, branch `not yet claimed`, and no commit. Current branch inventory contains no A/B task branch.
- No Team A/Team B file overlap is declared: A owns PWA/config/Worker route and smoke files; B owns `raimei-gateway/src/chat-engine.js`, its focused tests, and optional persona map. Shared interface changes need a handoff before either team edits the other team's path.

## Active teams

| Team | Responsibility | Handoff | Status | Branch / PR |
|---|---|---|---|---|
| A | First real text request/response | [TEAM_A.md](RAIMEI_HANDOFFS/TEAM_A.md) | READY — not claimed | none |
| B | Light/Oto identity and script | [TEAM_B.md](RAIMEI_HANDOFFS/TEAM_B.md) | READY — not claimed | none |
| C | Integration, board, central log | [TEAM_C.md](RAIMEI_HANDOFFS/TEAM_C.md) | CHECKPOINT | `work/team-c-C-001-coordination` / [PR #7](https://github.com/yakyouoranami723-cmd/light-only/pull/7) |

## Task queue

| Task | Owner | Scope | Status | Depends on |
|---|---|---|---|---|
| A-001 | Team A | Re-fetch current head/CI; verify existing smoke harness and exact environment/config blockers | READY | None |
| A-002 | Team A | Minimum PWA → Gateway → selected-model → PWA text path; no unrelated features | READY | A-001 |
| B-001 | Team B | Map accepted Light/Oto requirements to prompt/code/retrieval/later scope | READY | None |
| B-002 | Team B | Implement minimum first-chat persona behavior in chat engine with focused tests | READY | B-001 |
| C-001 | Team C | Own coordination files; verify branches/PRs/CI; prevent overlap and keep durable checkpoints | CHECKPOINT | A/B checkpoints for subsequent refresh |
| C-002 | Team C | Review A/B diffs, confirm interface contract, run integrated validation and prepare iPhone acceptance | READY | A-002, B-002 |

## Current A ↔ B interface boundary

- PWA sends `POST /v1/chat` with Firebase ID token (Bearer) and JSON `conversationId`, `clientMessageId`, `persona`; client persona values are `auto` or `oto`.
- Gateway calls `generateRaimeiReply(aiBinding, history, persona, evidence)` from `raimei-gateway/src/chat-engine.js`; Team B owns persona selection and model-message assembly. Team A owns the connection, routing and client path.
- Server-fixed model: `@cf/google/gemma-4-26b-a4b-it`. Success payload: `text`, `persona`, `model`, `cached`, `references`; failures return `error.code`, mapped to Japanese PWA messages.
- The current code imports `generateRaimeiReply`, `choosePersona` and `RAIMEI_MODEL` from the Team B file in Gateway `index.js`. Keep these exports and their input/output semantics stable unless a handoff approves a coordinated interface change.

## CI and test evidence

Latest PR #4 head: `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef` (documentation-only handoff timestamp commit after code head `71f54d9b7345c2459ec65eb6070a452c23f6f973`).

| Workflow | Latest run | Status | Conclusion |
|---|---:|---|---|
| App | [52069890995](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52069890995) | queued | not yet available |
| Gateway | [52069891029](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52069891029) | queued | not yet available |
| Firestore Rules | [52069891004](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52069891004) | queued | not yet available |

- Earlier runs on code head `71f54d9...` and smoke commit `8482f0a...` were cancelled by later workflow runs; those cancelled runs are not pass evidence. Do not record the current head as CI-green until the three latest runs complete.
- The Gateway workflow tests and local Worker health smoke are mock/local evidence only. Existing handoff documents no actual Gemma inference, live Firebase integration, deployment or installed-iPhone acceptance.
- Source inspection confirms the selected model constant and Gateway call seam. It does not prove a real provider invocation.

## Current config / operational gates

- `raimei-app/firebase-config.js`: Firebase Web config fields are blank.
- `raimei-app/gateway-config.js`: Gateway URL is blank.
- `raimei-gateway/wrangler.toml`: `AI_ENABLED` is not enabled; Gateway returns `AI_DISABLED` unless the runtime variable is exactly `true`.
- Therefore the code path is present, but a usable remote PWA → Gateway → model connection is not configured/deployed. Do not guess project settings or change them.
- No production Firebase write, Rules publish, Worker deploy, AI activation, Pages publication, PR merge or real student data test is authorized.

## Integrated validation and DONE criteria

1. Verify App tests/check, Gateway tests/check and Team B chat-engine tests at task PR heads. Confirm request fields/persona enum/model ID/export signature/success payload/error mapping.
2. Local integrated test: PWA-originated request through local Worker with synthetic identity/history and mocked Firebase/AI; assert route, one mock inference call, Japanese response render, expected persona and retry/persistence semantics. Label this strictly local/mock.
3. Remote selected-model smoke only after the authorized owner separately approves provider/project/terms/quota and explicitly permits the call; use synthetic text and record provider-side inference evidence.
4. iPhone installed-PWA acceptance after user-authorized availability: send synthetic Japanese text, receive a non-mocked selected-model response, refresh/reopen and confirm history, exercise safe retry/no duplicate, confirm clear Japanese error handling, and check at least one Light operational prompt and one Oto technical prompt. Record device/browser/PWA mode and result.
5. DONE requires real selected-model execution, PWA rendering, history after refresh, duplicate-safe retry/error behavior and iPhone acceptance evidence. Mock tests, code inspection, a returned model-name field or a completion declaration alone are insufficient.

## Next actions

1. Team A: claim A-001 on an isolated `work/team-a-...` branch, open a Draft PR targeting the integration branch immediately, then fetch current-head CI and verify smoke/config blockers. Do not edit Team B's chat-engine file.
2. Team B: claim B-001 on an isolated `work/team-b-...` branch and open a Draft PR immediately. Map latest Light/Oto decisions; keep changes in chat-engine and its tests only.
3. Team C: re-read both handoffs and PR diffs at each checkpoint; refresh this board and central log; review and integrate only after path ownership, interface, CI and tests are verified.
4. After A-002 and B-002 evidence, run C-002 local integration first; remote deployment/model/iPhone steps remain gated by explicit user authorization.

