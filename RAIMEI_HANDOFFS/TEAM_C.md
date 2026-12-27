# Team C Handoff — Integration and coordination
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](../RAIMEI_MULTIROOM_PROTOCOL.md)
Board: [RAIMEI_COORDINATION_BOARD.md](../RAIMEI_COORDINATION_BOARD.md)

TASK: C-001
STATUS: IN_PROGRESS
OWNER: Team C
UPDATED_UTC: 2026-12-27T06:48:00Z
BRANCH: work/team-c-C-001-coordination
BASE_SHA: f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef
COMMIT_SHA: pending first checkpoint
FILES: RAIMEI_COORDINATION_BOARD.md; RAIMEI_HANDOFFS/TEAM_C.md; RAIMEI_WORK_LOG_CURRENT.md
RESULT: Claimed Team C coordination work on an isolated task branch from the freshly verified PR #4 head. Initial inspection confirmed that Team A and Team B have not claimed branches or opened task Draft PRs; their handoffs remain READY.
TESTS: GitHub state inspection only; current PR #4 metadata, open PR list, branch list, changed-file list, and current-head workflow runs inspected.
NOT_TESTED: application tests; actual Gemma inference; live Firebase; deployment; iPhone PWA acceptance.
NEXT: Publish the C task Draft PR, update the central board and work log with verified current state, and document the exact A/B interface boundary and integrated acceptance sequence.
BLOCKER: PR #4 latest-head CI is queued (App run 52069890995, Gateway run 52069891029, Rules run 52069891004); no result is available yet. This does not block documentation and integration planning.
USER_ACTION: none for the current coordination/documentation slice. Production configuration, deployment, AI activation, Pages publication and merges remain unauthorized.
NEXT_READER: Team A, Team B, Team C
DISCOVERABILITY: C task branch; Draft PR to be opened immediately after this claim checkpoint.

## Verified integration topology — 2026-12-27

- PR #4: Draft/open/unmerged; head branch `raimei/app-rebuild-2026-12-14`; head SHA `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef`; base branch `main`. The integration branch is the PR #4 head branch, not PR #4's base.
- Open PRs at this checkpoint: #3 (fresh Firebase foundation, unrelated), #4 (Raimei integration branch), #5 (Avatar Egg Forge, unrelated). No Team A or Team B task PR exists.
- Available branches contain no `work/team-a-...` or `work/team-b-...` claim. Team A and B handoffs both say `READY`, `not yet claimed`, and `COMMIT_SHA: none`.
- A and B have non-overlapping initial ownership. Team A owns app configuration/PWA request wiring and Gateway Worker route/config/smoke files. Team B owns only `raimei-gateway/src/chat-engine.js`, its focused tests, and optionally a persona implementation map. Shared interface changes require a handoff before editing.

## Team A / Team B integration contract

- PWA calls `POST {gatewayOrigin}/v1/chat` with a Firebase ID token in `Authorization: Bearer ...` and JSON `{ conversationId, clientMessageId, persona }`; client persona values are `auto` or `oto`.
- Gateway selects fixed server-side model `@cf/google/gemma-4-26b-a4b-it` and calls the chat-engine export `generateRaimeiReply(aiBinding, history, persona, evidence)`. The chat-engine owns persona selection and the model-message assembly. Keep this export contract stable while Team A changes connection/configuration code.
- Success response contract: JSON `{ text, persona, model, cached, references }`; the PWA renders the saved assistant response returned by the Gateway. Errors use `{ error: { code } }` and the client maps known codes to Japanese UI messages.
- Current source inspection confirms Team A's `index.js` imports `generateRaimeiReply` / `choosePersona` / `RAIMEI_MODEL` from Team B's `chat-engine.js`. The separate file ownership therefore has a narrow, explicit seam.
- Current PWA Firebase Web config and Gateway URL are blank. `wrangler.toml` does not enable `AI_ENABLED`; the Gateway rejects chat while the feature flag is not exactly `true`. Do not fill configuration, publish, deploy, or activate AI without the required owner authorization.

## Integrated conversation validation plan (not yet executed)

1. **Unit/contract layer:** run Team A App tests/check and Team A Gateway Worker tests/check; run Team B chat-engine focused tests. Verify the request field names, accepted persona values, selected model constant, exported function signature, response schema, and error mapping agree.
2. **Local integrated layer:** with synthetic identity/history and mocked Firebase/AI bindings, launch the local Worker and exercise a single PWA-originated request through the actual route handler; assert one model-binding invocation, Japanese text response, expected Light/Oto persona, persisted/idempotent response behavior, and clear error rendering. Clearly label this as mock/local evidence, not real inference.
3. **Authorized remote model smoke:** only after the authorized owner confirms provider/project/terms/quota and explicitly permits the operation, run a synthetic one-shot against the configured selected model. Capture the exact commit, model ID, timestamp, provider-side inference evidence and result. No student/teacher/private records.
4. **iPhone acceptance:** after the user-authorized integration is made available in the installed iPhone PWA, test (a) send a synthetic Japanese message, (b) receive and render one real response, (c) see the response after refresh/reopen, (d) retry safely without duplicate visible replies, (e) display a usable Japanese error when Gateway/model is unavailable, and (f) confirm Light/Oto distinction on at least one operational and one technical prompt. Record device/browser/PWA mode and exact test evidence.
5. **Completion rule:** do not mark first-chat DONE until a non-mocked selected-model inference, PWA rendering, persisted history after refresh, duplicate-safe retry/error behavior, and iPhone acceptance are evidenced separately.

