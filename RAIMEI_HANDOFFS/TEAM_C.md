# Team C Handoff — Integration and coordination
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](../RAIMEI_MULTIROOM_PROTOCOL.md)
Board: [RAIMEI_COORDINATION_BOARD.md](../RAIMEI_COORDINATION_BOARD.md)

TASK: C-001
STATUS: CHECKPOINT
OWNER: Team C
UPDATED_UTC: 2026-12-27T08:44:00Z
BRANCH: work/team-c-C-001-coordination
BASE_SHA: f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef
COMMIT_SHA: 36b5f5cc533c0e534b8fd8791d431b73a86721a4
FILES: RAIMEI_COORDINATION_BOARD.md; RAIMEI_HANDOFFS/TEAM_C.md; RAIMEI_WORK_LOG_CURRENT.md; RAIMEI_FIRST_CHAT_ACCEPTANCE_CHECKLIST.md
RESULT: Reconciled Team A/B Draft PRs and branches; reviewed changed paths, task handoffs, latest CI, the existing PWA mode-command path, and the admin-lock source boundary. Confirmed no A/B changed-path overlap. Prepared and reviewed the first-chat acceptance runbook; corrected the board to show all four C-owned PR #7 paths.
TESTS: GitHub PR/branch/CI inspection and source-level review. No application test was run by Team C.
NOT_TESTED: actual Gemma inference; live Firebase/production Rules; Worker deployment; AI activation; iPhone installed-PWA acceptance.
NEXT: Re-fetch A/B head PRs, their handoffs and latest CI. Review Team B's resolution of the duplicate parser/admin-lock hook and Team A's local/mock validation; then proceed to C-002 when implementation and tests are ready.
BLOCKER: PR #4 latest App/Gateway/Rules runs (52069890995, 52069891029, 52069891004) remain queued. PR #6 latest Gateway run 52081396795 is queued; earlier B runs were cancelled. Real-model/deployment acceptance is blocked by blank Firebase/Gateway public config and owner-authorized Cloudflare/Firebase setup.
USER_ACTION: none for current local coordination. Explicit owner approval is required before a real remote Gemma request, production configuration/write, Rules publication, Worker deployment, AI activation, Pages publication or merge to main.
NEXT_READER: Team A, Team B, Team C
DISCOVERABILITY: [Team C Draft PR #7](https://github.com/yakyouoranami723-cmd/light-only/pull/7)

## Current GitHub topology

- Parent PR #4 remains Draft/open/unmerged; head `raimei/app-rebuild-2026-12-14` at `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef`; base `main`.
- Team A PR #8: Draft/open/unmerged; branch `work/team-a/A-001-first-chat`; latest head `a6065fccae550c9984e42cb57930c9e918a9d0c5`; base is the integration branch. Changed path: `RAIMEI_HANDOFFS/TEAM_A.md` only. Latest Team A handoff classifies A-002 as CHECKPOINT (source review); real remote operation remains blocked by blank config/owner authorization.
- Team B PR #6: Draft/open/unmerged; branch `work/team-b/B-001-persona`; latest fetched head `24323158535b145da0c5f38a4db18d4f8f654f1c`; base is the integration branch. Changed paths remain Team B's handoff, implementation map, chat-engine, focused tests and evaluation fixture/template.
- Team C PR #7: Draft/open/unmerged; branch `work/team-c-C-001-coordination`; target is the integration branch. Team C changes only its board, handoff and central work log.
- All three task branches are separate; no changed-path overlap was found at the inspected heads.

## Team A / Team B interface

- PWA request: `POST /v1/chat`, Firebase ID token as Bearer token, JSON fields `conversationId`, `clientMessageId`, `persona` (`auto|oto`).
- Server-fixed model: `@cf/google/gemma-4-26b-a4b-it`.
- Gateway calls `generateRaimeiReply(aiBinding, history, persona, evidence)` from Team B's `chat-engine.js`; success payload fields are `text`, `persona`, `model`, `cached`, `references`.
- Keep the function signature, selected model and response/error contract stable unless an intentional coordinated change is recorded first.

## Existing mode-command path — no duplicate integration by default

- The integration branch's PWA already parses Nightfall/Daybreak through `mode-commands.js`, intercepts commands before creating a message, prevents mode changes while a reply is pending, persists the `auto|oto` mode through `updateConversationMode()`, and updates the UI state. The command itself is not sent to Gemma.
- Gateway context loading reads the saved conversation mode; the current `index.js` passes it to `choosePersona()`.
- Existing tests separately cover command parsing, valid mode values, Gateway mode loading and Oto selection from persisted mode. No single end-to-end test was identified that spans PWA submit → Firestore mode write → next Gateway reply.
- Team B's `parsePersonaCommand()` is currently unused and is narrower than the PWA parser. Team C has requested that Team B remove it or document/justify a separate non-PWA direct API surface and align semantics first. Team A should not implement a duplicate Gateway mode write/parser without that decision.
- The checked-in Rules overlay allows the owner to update the conversation mode only to `auto|oto`; the exact private production Rules still require separate validation.

## Administrator Oto lock boundary

- Team B's `choosePersona()` accepts an optional `{ administratorOtoLock: true }` argument, but the current Gateway caller does not pass it.
- Team A's source review found no authoritative admin-owned lock in current Admin UI/server state. The legacy `liveDayEnabled` / avatar settings are not chat-mode settings.
- Do not reuse avatar flags, accept a client-body boolean, or invent a Firestore setting path. A future admin lock requires a defined admin-owned setting, authorized write path, Rules policy and server-side read/authorization source.

## Status and next actions

- A-001 source/environment investigation is DONE; A-002 is a source-review CHECKPOINT with live operation blocked by configuration/owner authorization. Local/mock work can still proceed.
- B-001 requirement map is complete; B-002 prompt v1.3/tests are at CHECKPOINT pending current Gateway CI. No actual Gemma quality evaluation exists.
- Latest PR #4 App/Gateway/Rules runs are queued: `52069890995`, `52069891029`, `52069891004`.
- Latest PR #6 Gateway run is queued: `52081396795`. Earlier PR #6 runs `52081228422` and `52081317969` were cancelled, not passed.
- Team C updated the board and central log, and posted review comments on PR #6 and #8 to clarify local/mock work vs remote gates and avoid duplicate mode handling.
- C-002 stays READY until the A/B implementation checkpoints and current CI evidence are reviewable. No merge/deployment/production operation is performed.


## Team A follow-up — 2026-12-27 08:33 UTC

- Re-fetched PR #8 at head `a6065fccae550c9984e42cb57930c9e918a9d0c5`. It remains documentation-only; Team A's updated TEAM_A.md changes the A-002 handoff status to CHECKPOINT and adds source-review detail. No app or configuration code has changed on PR #8.
- The board now marks A-002 as CHECKPOINT (source review) with a separate remote-operation gate. The local/mock PWA and Gateway contract checks remain actionable; the external configuration, actual model request and iPhone acceptance are not yet authorized/available.
- The latest PR #4 CI remains queued (App 52069890995, Gateway 52069891029, Rules 52069891004). The latest PR #6 Gateway CI remains queued (52081396795). Do not infer a pass from queued or cancelled runs.
- Team C changed only the three Team C-owned documentation files. PR #4 remains untouched and unmerged.


## First-chat acceptance runbook

- Prepared [RAIMEI_FIRST_CHAT_ACCEPTANCE_CHECKLIST.md](../RAIMEI_FIRST_CHAT_ACCEPTANCE_CHECKLIST.md) on the Team C branch.
- The runbook separates source/CI and local/mock checks, one authorized synthetic real-model smoke, and installed-iPhone PWA acceptance. It includes a user-ready evidence template and strict first-chat DONE conditions.
- Status: PREPARED, NOT EXECUTED. Team C did not run application tests, call the real model, deploy, write production data, publish Rules/Pages or perform iPhone acceptance.


## Acceptance runbook checkpoint — 2026-12-27 08:43 UTC

- Added and reviewed `RAIMEI_FIRST_CHAT_ACCEPTANCE_CHECKLIST.md` in this Team C branch. It is explicitly PREPARED / NOT EXECUTED.
- It separates: local/mock contract + CI validation; one authorized synthetic real-model smoke; and installed-iPhone PWA acceptance.
- It requires evidence of actual selected-model execution, PWA rendering, persisted history after refresh, retry/error behavior and iPhone acceptance before first-chat DONE.
- It does not authorize any provider call, config change, deployment, data write, Rules publish, AI activation or Pages publish.
- PR #7 now changes exactly four C-owned documentation paths: board, Team C handoff, central work log and the acceptance checklist. No A/B code path is changed.
- Re-fetched PR #7 at head `8402e331c84069027b669940e98db9fbec0da602`, Draft/open/unmerged and mergeable. Parent PR #4 remains Draft/open/unmerged.
- Latest PR #4 App/Gateway/Rules and PR #6 Gateway runs were still queued at the last direct check; no green CI conclusion is recorded.
