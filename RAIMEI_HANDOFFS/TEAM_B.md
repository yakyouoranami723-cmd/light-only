# Team B Handoff — Light/Oto identity and script
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](../RAIMEI_MULTIROOM_PROTOCOL.md)
Board: [RAIMEI_COORDINATION_BOARD.md](../RAIMEI_COORDINATION_BOARD.md)

TASK: B-001 / B-002
STATUS: CHECKPOINT — persona prompt v1.6 and 39-case routing corpus committed; Team B-specific tests passed in the latest available PR run; full Gateway test job remains red
OWNER: Team B
UPDATED_UTC: 2026-12-28T07:12:13.207Z
BRANCH: work/team-b/B-001-persona
BASE_SHA: f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef
IMPLEMENTATION_HEAD: 182b83085dbb4192c0dcdfd92bcb9dd3543c320b (v1.6 prompt/routing/evaluation/docs code checkpoint; this handoff-only commit follows)
RUBRIC_SYNC_COMMIT: 86da0aa8b5d60791c281c59748500f100cf927ce (fixed the single stale v1.5 prompt-version reference in the v1.6 rubric)
FILES: raimei-gateway/src/chat-engine.js; raimei-gateway/tests/chat-engine.test.mjs; raimei-gateway/tests/fixtures/chat-evaluation-cases.mjs; raimei-gateway/tests/chat-evaluation.test.mjs; raimei-gateway/tests/chat-evaluation-cli.test.mjs; raimei-gateway/evaluation/chat-evaluation-run-template.json; raimei-gateway/CHAT_EVALUATION_RUBRIC_20261225.md; raimei-gateway/README.md; RAIMEI_PERSONA_IMPLEMENTATION_MAP.md; RAIMEI_HANDOFFS/TEAM_B.md
RESULT: Prompt v1.6 keeps Light/Oto's distinct but non-exclusive roles, established first-person voices (Light「あたし」 / Oto「私」), Light's speed/friendliness priority, Oto's accuracy/source priority, restrained exploration, fatigue/closure restraint, source confidence, privacy and safe escalation. New v1.6 wording makes the one-question limit unambiguous: one total question per response; a necessary clarification takes priority over a spontaneous exploration question.
ROUTING: Existing deterministic keyword routing is retained and covered by 39 canonical synthetic Japanese cases. Light prioritizes explicit scheduling, role/staff allocation, inventory, lending/returns and asset-location management; Oto prioritizes technical device settings, connection, inspection methods, setup and troubleshooting. Item-level lending is detected even when PA/audio equipment terms appear. This remains a heuristic, not semantic classification.
TESTS: The final v1.6 code checkpoint `182b83085dbb4192c0dcdfd92bcb9dd3543c320b` and latest rubric-sync head `86da0aa8b5d60791c281c59748500f100cf927ce` both completed Gateway `npm test` with the same result: 169 total, 166 passed, 3 failed. The latest run is `52245694324`; all Team B-specific tests passed, including the 39-case routing corpus, persona prompt/voice, source-confidence, privacy/safety, one-question-total clarification precedence, and CLI/template parity/scorer tests. The three remaining failures are in Team A-owned `raimei-gateway/tests/worker.test.mjs`: (1) deterministic assistant retry returned `重複` instead of the saved reply; (2) post-disconnect completion observed 2 calls instead of the test's expected 3; (3) completed coordinator retry returned HTTP 409 instead of the expected 200. Team A's current PR #8 head `33a7ce99bd6d783c6318950819d2b4583b4dc699` has separate successful Gateway run `52093397482` and App run `52093397487`; its changed `worker.test.mjs` patch aligns these exact three assertions with the current Worker behavior. PR #6 still targets the older base `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef`, so the fixes are not incorporated here. Since `npm test` remains red on this PR base, `npm run check`, Wrangler dry-run and local Worker smoke were skipped. Do not report full PR #6 CI as passed.
NOT_TESTED: v1.6 final-head CI / actual Gemma response quality / live Firebase / Worker deployment / AI enablement / iPhone acceptance / human-scored synthetic model evaluation.
NEXT: Obtain Team C review of the v1.6 prompt/routing slice and synchronize against the Team A PR #8 head after Team C's integration decision. Re-run integrated Gateway validation on the synchronized tree. Do not claim full CI pass or real model-quality pass based on static tests.
BLOCKER: PR #6's current base does not yet include Team A's reviewed worker/coordinator fixes. The remaining three failing tests are all in the Worker integration path outside Team B's file ownership. Keep the B prompt/routing checkpoint isolated; Team C owns base synchronization/integration. No additional user-side action is required for this checkpoint.
USER_ACTION: none
PR: https://github.com/yakyouoranami723-cmd/light-only/pull/6 (Draft/open/unmerged; base `raimei/app-rebuild-2026-12-14`)

## Cross-team integration findings
- Team A and Team C verified that the existing PWA parses Nightfall/Daybreak (accepted English/Japanese standalone forms and punctuation), intercepts those commands, persists conversation `mode: "oto" | "auto"`, and Gateway context loading reads that mode before persona selection. Team B removed its narrower unused duplicate parser; no second command parser or persistence path is needed.
- No authoritative administrator Oto-lock setting or server-validated read path exists in the inspected branch. The legacy `liveDayEnabled` / avatar configuration is unrelated to chat mode; administrator Oto-lock remains deferred until an admin-owned schema, write path and authorization are agreed.
- The current integration branch has advanced beyond PR #6's recorded base commit. Team C owns integration/base synchronization; Team B's changed paths remain isolated to persona prompts, routing, evaluation tests/docs and its own handoff.
- No Worker deployment, AI enablement, Firebase production writes, Rules publication, Pages publication, PR #4 modification or merge occurred.

## Release boundaries
- The v1.6 prompt is guidance; it does not prove live Gemma answer quality.
- The 39-case corpus validates deterministic routing and preservation criteria, not generated-answer quality.
- No production deployment, AI activation, production database writes, Rules publication, Pages publication or merge is authorized by this task.
