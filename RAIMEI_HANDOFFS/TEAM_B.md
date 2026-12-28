# Team B Handoff — Light/Oto identity and script
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](../RAIMEI_MULTIROOM_PROTOCOL.md)
Board: [RAIMEI_COORDINATION_BOARD.md](../RAIMEI_COORDINATION_BOARD.md)

TASK: B-001 / B-002
STATUS: CHECKPOINT — persona prompt v1.6 and 39-case routing corpus committed; Team B-specific tests passed in the latest available PR run; full Gateway test job remains red
OWNER: Team B
UPDATED_UTC: 2026-12-28T07:07:17.807Z
BRANCH: work/team-b/B-001-persona
BASE_SHA: f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef
IMPLEMENTATION_HEAD: 182b83085dbb4192c0dcdfd92bcb9dd3543c320b (v1.6 prompt/routing/evaluation/docs code checkpoint; this handoff-only commit follows)
FILES: raimei-gateway/src/chat-engine.js; raimei-gateway/tests/chat-engine.test.mjs; raimei-gateway/tests/fixtures/chat-evaluation-cases.mjs; raimei-gateway/tests/chat-evaluation.test.mjs; raimei-gateway/tests/chat-evaluation-cli.test.mjs; raimei-gateway/evaluation/chat-evaluation-run-template.json; raimei-gateway/CHAT_EVALUATION_RUBRIC_20261225.md; raimei-gateway/README.md; RAIMEI_PERSONA_IMPLEMENTATION_MAP.md; RAIMEI_HANDOFFS/TEAM_B.md
RESULT: Prompt v1.6 keeps Light/Oto's distinct but non-exclusive roles, established first-person voices (Light「あたし」 / Oto「私」), Light's speed/friendliness priority, Oto's accuracy/source priority, restrained exploration, fatigue/closure restraint, source confidence, privacy and safe escalation. New v1.6 wording makes the one-question limit unambiguous: one total question per response; a necessary clarification takes priority over a spontaneous exploration question.
ROUTING: Existing deterministic keyword routing is retained and covered by 39 canonical synthetic Japanese cases. Light prioritizes explicit scheduling, role/staff allocation, inventory, lending/returns and asset-location management; Oto prioritizes technical device settings, connection, inspection methods, setup and troubleshooting. Item-level lending is detected even when PA/audio equipment terms appear. This remains a heuristic, not semantic classification.
TESTS: The final previously completed PR run on code head `4c150ca1051ada996b42b0a7735488229c75bf91` (`52097846817`) showed Team B's routing, 39-case fixture and persona prompt tests as passed, including the restrained-question, factuality, voice, response-priority and safety/privacy assertions. An independent harness extracted the exact committed router regex arrays and confirmed 39/39 fixture matches with 39 unique IDs; I independently repeated that check during this continuation. These checks do not equal a clean full Node test run or live Gemma evaluation. The overall Gateway `npm test` step failed and hit its 10-minute timeout; 32 tests were marked failed in that PR run. Six named failures (bearer-token parsing; member/owner concurrency; post-inference snapshot checks; provider model identity; one-shot smoke claim) also appeared on the base commit's earlier run `52069891029`; the other failures in the PR run have not been independently reproduced on the base and are not attributed to a confirmed cause. Since `npm test` failed first, `npm run check`, Wrangler dry-run and local Worker smoke were skipped.
NOT_TESTED: v1.6 final-head CI / actual Gemma response quality / live Firebase / Worker deployment / AI enablement / iPhone acceptance / human-scored synthetic model evaluation.
NEXT: Confirm final-head Gateway CI; route Gateway-wide failure diagnosis to the Gateway owner and obtain Team C review of the isolated B prompt/routing slice. Do not claim full CI pass or real model-quality pass based on static tests.
BLOCKER: Full Gateway test suite remains red. Do not modify Team A's Gateway auth, index, worker, smoke or config files from Team B. No additional user-side action is required for this checkpoint.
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
