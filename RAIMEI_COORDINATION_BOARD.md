# RAIMEI Coordination Board
Updated: 2026-12-27 08:36 UTC
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](RAIMEI_MULTIROOM_PROTOCOL.md)
Acceptance runbook: [RAIMEI_FIRST_CHAT_ACCEPTANCE_CHECKLIST.md](RAIMEI_FIRST_CHAT_ACCEPTANCE_CHECKLIST.md)
Integration branch: `raimei/app-rebuild-2026-12-14` (PR #4 head)
Parent integration PR: [#4 — Draft / open / unmerged](https://github.com/yakyouoranami723-cmd/light-only/pull/4)
Team C coordination PR: [#7 — Draft / open / unmerged](https://github.com/yakyouoranami723-cmd/light-only/pull/7)

## Current objective
Reach the first real Japanese text exchange with the selected model through the smartphone PWA. Keep the path small: PWA request → authenticated Gateway → selected model → persisted reply → PWA render/history. Mock/local evidence, real provider inference and iPhone acceptance must remain separate.

## Verified GitHub topology — 2026-12-27 08:36 UTC

| PR | Team / purpose | State | Head → base | Current head SHA |
|---|---|---|---|---|
| #4 | Parent integration / Raimei | Draft / open / unmerged | `raimei/app-rebuild-2026-12-14` → `main` | `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef` |
| #6 | Team B persona implementation | Draft / open / unmerged | `work/team-b/B-001-persona` → integration | `24323158535b145da0c5f38a4db18d4f8f654f1c` |
| #7 | Team C coordination | Draft / open / unmerged | `work/team-c-C-001-coordination` → integration | See PR head |
| #8 | Team A first-chat investigation | Draft / open / unmerged | `work/team-a/A-001-first-chat` → integration | `a6065fccae550c9984e42cb57930c9e918a9d0c5` |

Other open PRs #3 (separate fresh-Firebase foundation) and #5 (isolated Avatar Egg Forge prototype) are unrelated to the A/B first-chat task PRs.

- PR #4 remains Draft/open/unmerged; its base is main and its head is the integration branch. Do not merge it.
- PRs #6, #7 and #8 are independently based on PR #4 head `f915957...`; no branch is behind its base at last comparison.
- PR #8 changes only `RAIMEI_HANDOFFS/TEAM_A.md`; no Team A application source or Team B-owned file is changed.
- PR #6 changes seven paths: Team B handoff, persona implementation map, `chat-engine.js`, its focused tests, and evaluation prompt-version metadata/tests. No Team A PWA/config/Worker route file is changed.
- PR #7 changes exactly four Team C-owned documentation files: `RAIMEI_COORDINATION_BOARD.md`, `RAIMEI_HANDOFFS/TEAM_C.md`, `RAIMEI_WORK_LOG_CURRENT.md`, and the new `RAIMEI_FIRST_CHAT_ACCEPTANCE_CHECKLIST.md`. No A/B source file is changed.

## Active team status

| Team | Current task | Status | Evidence / next checkpoint |
|---|---|---|---|
| A | A-001 environment/source investigation | DONE (narrow scope) | Existing project `light-65413` and selected model `@cf/google/gemma-4-26b-a4b-it` confirmed from repo decisions; live environment not verified. |
| A | A-002 first-chat path verification | CHECKPOINT | Existing PWA → Gateway → model → PWA source path traced; no source code changed and no A-002 tests rerun yet. Continue local/mock verification independently of remote config gate. |
| B | B-001 persona requirement map | DONE (documented scope) | `RAIMEI_PERSONA_IMPLEMENTATION_MAP.md` added on PR #6; requirement gaps and deferred features are distinguished. |
| B | B-002 minimum persona implementation | CHECKPOINT | Prompt v1.3 and focused tests committed; current-head Gateway CI is queued; two nonessential unintegrated helpers have been asked to be deferred/removed. |
| C | C-001 coordination | CHECKPOINT | Branch `work/team-c-C-001-coordination`, Draft PR #7; board, work log and handoff managed here. |
| C | C-002 integration verification | READY | Start after A-002 local evidence and B-002 review/CI; no application integration has been merged yet. |

## Task queue

| Task | Owner | Status | Dependencies / acceptance |
|---|---|---|---|
| A-001 | Team A | DONE | Repo/project/model/source investigation recorded in TEAM_A.md. Does not prove live deployment or inference. |
| A-002 | Team A | CHECKPOINT | Verify existing PWA/Gateway request, persisted mode, history/retry/error contract with local/mock/CI evidence; do not duplicate mode parser or persistence. |
| A-REMOTE | Authorized owner + Team A | WAITING_USER gate | Firebase/Cloudflare config, schema/Rules compatibility, bindings/secrets, provider usage/quota and explicit approval before any live model request/deployment/iPhone acceptance. |
| B-001 | Team B | DONE | Requirement recovery/classification map committed. |
| B-002 | Team B | CHECKPOINT | Retain prompt v1.3/persona tests; defer unused PWA-duplicate parser and unsupported admin-lock hook; pass Gateway CI on final branch head before REVIEW. |
| C-001 | Team C | CHECKPOINT | Maintain board/log/handoffs and review each task PR. |
| C-002 | Team C | READY | Review diffs, confirm request/persona contract and run integrated local/mock validation after A/B evidence. |

## Existing Nightfall / Daybreak behavior — avoid duplicate implementation

Verified on the integration branch:
- `raimei-app/src/mode-commands.js` parses the standalone English/Japanese Nightfall and Daybreak commands and accepted trailing punctuation.
- `raimei-app/src/app.js` intercepts those commands before creating a chat message, persists the conversation's `auto|oto` mode through `updateConversationMode()`, updates local state, and does not send the command to the model.
- Gateway reads the persisted conversation mode and passes it to `choosePersona()` for the next ordinary message.

Therefore, Team A must not add a second Gateway command parser/write path for the current iPhone PWA. Team B's new `parsePersonaCommand()` is currently unused, has narrower syntax, and is outside the immediate integration need. Team C has asked Team B to remove/defer it unless a separate direct-API use case is established.

Administrator Oto Lock is a distinct requirement but has no verified authoritative setting/read path. The legacy avatar/live-day switch is not a chat-mode setting. Do not infer the lock from client input or repurpose legacy configuration. Defer this integration until its schema, admin write path, Rules, and server-side read source have an owner.

## A/B interface contract

- PWA request: `POST /v1/chat`, Firebase ID token in `Authorization: Bearer ...`, JSON fields `conversationId`, `clientMessageId`, `persona` (`auto|oto`).
- Gateway model constant: `@cf/google/gemma-4-26b-a4b-it`.
- Gateway calls `generateRaimeiReply(aiBinding, history, persona, evidence)`; Team B owns this chat-engine export and persona/prompt behavior. Team A owns the Gateway route/connection/client path.
- Success response fields: `text`, `persona`, `model`, `cached`, `references`; error response uses `error.code` and client Japanese mapping.
- Keep the existing API contract stable. Any shared interface change requires a handoff before editing.

## CI and validation evidence

| Target | Workflow | Latest known run | Status at last direct fetch |
|---|---|---:|---|
| PR #4 current integration head | App | [52069890995](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52069890995) | queued |
| PR #4 current integration head | Gateway | [52069891029](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52069891029) | queued |
| PR #4 current integration head | Firestore Rules | [52069891004](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52069891004) | queued |
| PR #6 Team B head | Gateway | [52081396795](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52081396795) | queued |

- Latest PR #4 head CI has remained queued across checks; no pass/fail conclusion is available. Earlier smoke/previous-head runs were cancelled, not passed.
- PR #8 is currently documentation-only, so no app workflow was triggered by that task PR change set.
- Team B's unit tests are not considered passed until the Gateway workflow completes on the final code head.
- No actual Gemma inference, live Firebase read/write, deployed Worker, Pages publication, or installed-iPhone acceptance is evidenced.

## Operational gates / known blockers

- `raimei-app/firebase-config.js` and `raimei-app/gateway-config.js` remain blank on the integration branch.
- The integration source uses new UID/club/conversation collection paths; compatibility with the legacy Firebase project's collections and exact private Rules is unresolved. No automatic data or membership migration is authorized.
- Gateway requires owner-configured Cloudflare bindings/secrets, including `AI_ENABLED=true`, project/club IDs, AI binding, Rate Limiter, service-account credentials, pseudonymization secret and Durable Object namespace. The checked-in Worker remains undeployed/AI-disabled by the recorded state; live Cloudflare account state is not available from this GitHub source inspection.
- A real Workers AI smoke request consumes provider usage. Do not call it without explicit approval from the authorized account owner and confirmation of quota/usage.
- Exact private production Rules Emulator validation, provider terms/privacy approval, deployed integration and iPhone acceptance remain unverified.
- No production Firebase writes, Rules publication, Worker deployment, AI activation, Pages publication, PR #4 merge or main merge has been performed.

## Integrated validation and DONE criteria

Use the [first-chat acceptance checklist](RAIMEI_FIRST_CHAT_ACCEPTANCE_CHECKLIST.md) as the execution record template. It separates local/mock, real-model and installed-iPhone evidence.

1. **Focused CI:** App tests/check, Gateway tests/check and Team B persona tests pass on their final relevant heads. Check export/request/response/error contract.
2. **Local integrated request:** synthetic identity/history and mocked Firebase/AI through the local Worker route; assert one mock inference call, Japanese response rendering, Light/Oto selection, saved/idempotent retry behavior and clear error presentation. Label local/mock only.
3. **Remote model smoke:** only after owner confirms project/provider terms/quota and explicitly approves one synthetic call; record commit, model ID, UTC time and provider inference evidence.
4. **iPhone acceptance:** installed iPhone PWA sends synthetic Japanese text, renders a non-mocked selected-model reply, retains history after refresh/reopen, safely retries without duplicate visible replies, handles errors in Japanese, and demonstrates one Light operational and one Oto technical example.
5. **DONE:** only after real selected-model inference, PWA rendering, persisted history, duplicate-safe retry/error handling and iPhone acceptance are evidenced separately.

## Next actions

1. Team A: continue A-002 local/mock contract verification despite remote environment gates; report reproducible tests/evidence in TEAM_A.md. Do not duplicate Nightfall/Daybreak handling.
2. Team B: respond to PR #6 scope review; keep prompt v1.3/persona tests, defer/remove uncalled command parser and unsupported administrator lock hook, then obtain a completed Gateway CI run on the final code head.
3. Team C: recheck A/B handoffs and PR heads; once A-002 local evidence and B-002 final CI/review are ready, perform C-002 diff/interface review and local integrated test planning. Keep all remote/user-authorized steps gated.


## Temporary Team A ownership exception — Bearer parser

UPDATED_UTC: 2026-12-27T10:02:22.186Z
STATUS: ACTIVE, limited to one regression fix
USER_APPROVAL: Explicitly approved by the user on 2026-12-27.

- Team A temporarily owns `raimei-gateway/src/auth.js` **only** for correcting `readBearerToken()` whitespace parsing and validating that parser through the existing auth regression test and Team A's PWA → Gateway synthetic integration test.
- Fix commit: `810e79deeb280bea8a29225431a86ab3f86bcaea`; branch: `work/team-a/A-001-first-chat`; PR: [#8](https://github.com/yakyouoranami723-cmd/light-only/pull/8).
- Scope does **not** include general Firebase authentication, ID-token signature verification, JWKS/key management, authorization policy, or unrelated auth refactoring.
- Existing test `raimei-gateway/tests/auth.test.mjs` was not modified; its standard Bearer-header regression assertion passes in Gateway CI.
- Keep the exception active until current Gateway/App CI is green and Team C independent review accepts the change. Then return `auth.js` to its normal ownership arrangement unless a separate change is explicitly assigned.

### Related CI checkpoint
- App workflow on PR #8 HEAD `38e98d23736bf0d9cd9dcee27bfbd56faf499213`: PASS.
- Gateway workflow on that HEAD: 162/165 tests pass. Three remaining failures are in `raimei-gateway/tests/firestore-rest.test.mjs`: a mismatched message ID fixture and two missing `loadAuthorizedChatSnapshot` test imports. Team A has not changed that file because it is outside Team A's initial ownership; the issue is assigned to Team C for owner assignment/test-only correction.
- Team A has fixed its three stale worker retry assertions and two smoke test-isolation failures in PR #8. No production service was called and no remote model inference/deployment was performed.
