> **運用・進捗記録／製品仕様の正本ではない**
> この文書は作業経緯・テスト・担当・次の手順を記録する補助資料です。製品仕様の判断権限はありません。作業開始時は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` を読み、機能の採否・人格・教育方針・保存範囲はMasterに従ってください。ここに古い方針や当時の状態が残っていても、現行判断へ持ち込まないでください。

---

# RAIMEI Multi-Room Development Protocol
Version: 1.0
Effective date: 2026-12-27
Applies to: all ChatGPT conversation rooms / agents contributing to this repository
Status: development workflow; does not authorize production deployment or data changes

## 1. Purpose

Use GitHub as the shared, durable source of truth so separate conversation rooms can contribute without the user relaying routine status by hand. Work in small, independently verifiable increments. The immediate product goal is the first real text conversation with the already-selected model, not completion of every Raimei feature.

This protocol coordinates recorded work. It does not create a live chat channel between rooms and does not wake or run an idle room automatically. Every active room must poll the shared GitHub state at the checkpoints below.

## 2. Source-of-truth hierarchy

1. Latest explicit user decision, with date and context.
2. Current code and tests on the active integration branch / its merged task PRs.
3. `RAIMEI_COORDINATION_BOARD.md`: task ownership, current status, blockers, next actions.
4. The room-specific file under `RAIMEI_HANDOFFS/`: latest checkpoint and task evidence for that room.
5. `RAIMEI_WORK_LOG_CURRENT.md`: central chronological record, maintained by the integration coordinator.
6. Dated design specifications and historical logs. These explain intent but do not override later user decisions or current verified code.

Never silently resolve contradictions. Record the conflicting sources and the exact decision needed. Never treat a plan, mock test, source inspection, CI result, deployment, or real-device result as interchangeable evidence.

## 3. Roles and initial ownership

### Team A — First working conversation
Owns the shortest path from the smartphone PWA to one real response from the selected model:
- app-to-Gateway request path and UI response handling;
- Firebase public client configuration and Gateway URL configuration;
- Worker configuration, model smoke path, and minimal connection checks;
- reconnect/retry behavior needed for the first text exchange.

Initial file ownership:
- `raimei-app/firebase-config.js`
- `raimei-app/gateway-config.js`
- `raimei-app/src/chat-gateway.js`
- `raimei-app/src/app.js` (only the chat/request wiring required for the first exchange)
- `raimei-gateway/src/index.js`
- `raimei-gateway/src/worker-entry.js`
- `raimei-gateway/smoke/**`
- `raimei-gateway/wrangler*.toml`

Do not change model choice or broaden the work into memory, PDFs, voice, avatars, or full release hardening.

### Team B — Light/Oto identity and script
Owns the first-conversation persona quality:
- recover the latest accepted Light/Oto requirements from the specification and later decisions;
- map each requirement to prompt rules, deterministic program behavior, retrieval dependency, or later feature;
- implement the high-value prompt/persona behavior without stuffing all features into one system prompt;
- add only focused tests proving the behavior.

Initial file ownership:
- `raimei-gateway/src/chat-engine.js`
- `raimei-gateway/tests/chat-engine.test.mjs`
- `RAIMEI_PERSONA_IMPLEMENTATION_MAP.md` (only if an implementation map is needed)

Do not modify Team A's connection/configuration files. Coordinate any required shared interface change through a handoff note before editing.

### Team C — Integration and release-to-first-chat coordinator
Owns:
- this protocol, the coordination board, and the central work log;
- dependency ordering, duplicate-work prevention, task PR integration, and acceptance evidence;
- final integrated checks and the one-page user action list.

Initial file ownership:
- `RAIMEI_MULTIROOM_PROTOCOL.md`
- `RAIMEI_COORDINATION_BOARD.md`
- `RAIMEI_HANDOFFS/TEAM_C.md`
- `RAIMEI_WORK_LOG_CURRENT.md`

Team C must not start a broad refactor while A/B are completing their independent slices.

## 4. Task lifecycle and signals

Every task has a unique ID (A-001, B-001, C-001, etc.) and exactly one owner. Use only these states:

- `READY`: scoped and available.
- `CLAIMED`: an owner has recorded the task and branch.
- `IN_PROGRESS`: implementation is underway.
- `CHECKPOINT`: one coherent slice is committed and its evidence saved; task may continue.
- `REVIEW`: implementation is ready for independent integration review.
- `DONE`: acceptance conditions are met and evidence is linked.
- `BLOCKED`: a concrete technical or permission blocker prevents safe progress.
- `WAITING_USER`: one exact action or decision from the user / authorized owner is required.
- `DROPPED`: explicitly removed from the immediate scope.

A room claims work by updating only its own handoff file with task ID, owner/team, branch, allowed file paths, base SHA, status, and next checkpoint. It must then update the board through Team C or leave the handoff as the canonical claim until Team C refreshes the board.

After the first claim checkpoint, open a **Draft PR immediately** against the integration branch; do not wait until the task is finished. The PR is the discoverable work card for other rooms. Keep its description and the room's handoff file current at each checkpoint. Other rooms discover active work by listing open PRs and reading each PR branch's handoff file. Team C updates the central board after reviewing that evidence.

No two teams may claim overlapping file paths at the same time. Shared interfaces are changed only by the named owner or after the current owner explicitly releases the file.

## 5. Branch and change isolation

- Never commit directly to `main`.
- Keep PR #4 Draft/open/unmerged unless the user explicitly changes that decision.
- Work in a task branch named `work/<team>-<task-id>-<short-slug>`.
- Each task branch starts from the latest integration branch head at task start; record the exact base SHA.
- Open a focused PR targeting `raimei/app-rebuild-2026-12-14`, not `main`.
- One task PR should represent one coherent result and list changed paths, tests, limitations, and acceptance result.
- Before editing, re-read the target file at the current base SHA. Before opening/updating a PR, check whether the integration branch has moved.
- Do not force-push. Do not overwrite another room's commit. If a file conflict occurs, stop, fetch the new state, and rebase/reapply deliberately.
- Keep task branches isolated by file ownership. Separate branches alone do not prevent logical conflicts if both tasks alter the same interface.

## 6. Save / checkpoint protocol

At the end of every coherent microtask (not every line of code):

1. Save code and focused tests in a commit on the task branch.
2. Update the owning room's handoff file with:
   - task ID and status;
   - timestamp in UTC;
   - branch and commit SHA;
   - files changed;
   - behavior added/changed;
   - exact commands/tests run and pass/fail counts;
   - what was not tested (especially real model, live Firebase, deployment, or iPhone);
   - remaining work and next safe action;
   - blocker / user action, if any.
3. Refresh the coordination board at the next integration checkpoint. Team A and B must not concurrently edit the same central board or central work log.
4. A task is not DONE merely because code exists or mocked tests pass. DONE requires its stated acceptance conditions and evidence.
5. If implementation continues, keep status CHECKPOINT and start the next small slice only after re-reading the latest board and other teams' handoffs.

Use this handoff template:

```text
TASK: A-001
STATUS: CHECKPOINT
OWNER: Team A
UPDATED_UTC: YYYY-MM-DDTHH:MM:SSZ
BRANCH: work/team-a/A-001-short-slug
BASE_SHA: <40-char SHA>
COMMIT_SHA: <40-char SHA>
FILES: path/one, path/two
RESULT: one or two factual sentences
TESTS: command — passed/failed count
NOT_TESTED: real Gemma / live Firebase / deploy / iPhone (state each)
NEXT: one concrete next action
BLOCKER: none | exact blocker
USER_ACTION: none | exact required action
NEXT_READER: Team A | Team B | Team C | any
DISCOVERABILITY: Draft PR URL once opened; until then, branch URL
```

The per-team handoff file is each team's durable checkpoint. The central work log is maintained by Team C to avoid simultaneous edits to one large file.

## 7. Synchronization checks (no user relay required)

Every active room must:
- read the latest PR #4 / integration branch state, this protocol, the board, and all team handoff files before starting a task;
- check again after each committed checkpoint and before editing any shared interface;
- check open task PRs and their merge state before assuming another team's changes are present;
- incorporate newly recorded decisions and blockers without waiting for the user to repeat them;
- record any discovered conflict in its own handoff immediately.

This provides pull-based synchronization: rooms see each other's saved work the next time they check GitHub. It is not real-time push notification or a background watcher. Do not claim that another room has been notified or awakened unless an actual supported notification/action confirms it.

## 8. Quiet-work and fast-blocker behavior

User-facing communication preference:
- Do not send routine narration or ask for a status reply while useful work can continue.
- Continue all safe, available work in the current task until a real user-side action, authorization, or decision is required.
- Send a concise user-facing response immediately when blocked, when an exact user action is needed, or when the deliverable is complete.
- Never leave the user with an overnight "working" indication, claim that work continues in the background after the turn ends, or invent a time estimate.
- If a tool stalls, errors, or a required permission is absent, record the concrete error and return the blocker in the same turn rather than waiting indefinitely.
- Do not ask the user to repeat information already in the specs, handoffs, logs, or code.

Because a room cannot run indefinitely after its response has ended, every response that stops work must first leave a durable checkpoint. A later room can resume from the saved checkpoint without requiring the user to explain the work again.

## 9. Immediate product priority: first text conversation

Priority order:
1. Prove one real request/response with the already-selected model using synthetic text only.
2. Display the response in the smartphone PWA and preserve the conversation history.
3. Apply the minimum Light/Oto persona behavior needed for the first useful exchange.
4. Confirm a safe user-side iPhone acceptance procedure.
5. Only then expand memory retrieval and other script functions.

Out of immediate scope unless required to unblock item 1:
- voice / Live audio;
- VRM / 3D avatar;
- PDF interpretation and image understanding;
- broad backup redesign;
- broad admin/dashboard polishing;
- large evaluation framework expansion;
- new model/provider comparisons;
- mass migrations or unrelated Firestore Rules refactors.

Retain mandatory identity, ownership, authorization, secret-handling, and data-minimization protections. The priority shift is not permission to bypass them.

## 10. Blocker rules and user-owned actions

A task enters BLOCKED or WAITING_USER only with:
- exact failing command, response code, error message, or missing permission;
- why it prevents the next safe step;
- steps already attempted;
- whether another independent task can continue;
- one precise user/authorized-owner action if necessary.

Never request passwords, private keys, service-account JSON, or other secrets in chat or commit them to GitHub. The authorized owner must configure secrets in the provider dashboard.

No production deployment, Firebase production write, Rules publication, AI activation, Pages publication, PR merge to main, or real student data test occurs without the required explicit authorization and applicable school/provider approval. Synthetic smoke tests and local code validation may proceed within their documented limits.

## 11. Definition of first-chat success

The first-chat milestone is complete only when evidence shows:
- the smartphone PWA sends a synthetic user message;
- the request reaches the configured Gateway;
- the selected model actually executes (not a mock);
- the real Japanese response is returned and rendered;
- the conversation history remains readable after refresh;
- a failure is surfaced clearly and does not create duplicate visible replies;
- evidence clearly distinguishes local mock, remote model smoke, deployed integration, and iPhone acceptance.

## 12. Revision policy

Only Team C updates this protocol and the central board. Any room may propose changes in its handoff, but must not silently alter the rules. The latest user decision takes precedence over this document.
