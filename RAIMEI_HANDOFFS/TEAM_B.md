# Team B Handoff — Light/Oto identity and script
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](../RAIMEI_MULTIROOM_PROTOCOL.md)
Board: [RAIMEI_COORDINATION_BOARD.md](../RAIMEI_COORDINATION_BOARD.md)

TASK: B-001 / B-002
STATUS: CHECKPOINT — persona prompt, command parser, administrator precedence and focused tests committed; final CI verification pending
OWNER: Team B
UPDATED_UTC: 2026-12-27T08:27:24.921Z
BRANCH: work/team-b/B-001-persona
BASE_SHA: f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef
IMPLEMENTATION_HEAD: 7985324a1c3353b7886691e07830c041d92276d1
FILES: raimei-gateway/src/chat-engine.js; raimei-gateway/tests/chat-engine.test.mjs; raimei-gateway/tests/chat-evaluation.test.mjs; raimei-gateway/tests/chat-evaluation-cli.test.mjs; raimei-gateway/evaluation/chat-evaluation-run-template.json; RAIMEI_PERSONA_IMPLEMENTATION_MAP.md; RAIMEI_HANDOFFS/TEAM_B.md
RESULT: B-001 requirement recovery and B-002 minimum persona implementation are committed. Server-owned prompt v1.3 covers distinct-but-non-exclusive roles, restrained exploration, one-question clarification, fatigue/closure and source-confidence boundaries. Added a pure exact-command parser (`ナイトフォール`→`oto`, `デイブレイク`→`auto`) plus a server-validated administrator Oto-lock option that outranks user mode and auto-routing. Gateway persistence/call-site integration remains with Team A.
TESTS: Added persona-prompt, command exact-match, Daybreak auto-return and administrator-lock precedence regression tests; updated evaluation version pins and committed evaluation template to v1.3. GitHub Actions Gateway workflow is the authoritative pending check for `npm test`, `npm run check`, Wrangler bundle dry-run and local Worker health smoke with AI disabled. Do not report PASS until the run for the final code head completes.
NOT_TESTED: real Gemma answer quality / live Firebase / Worker deployment / AI enablement / iPhone acceptance / persisted Nightfall-Daybreak command flow / admin Oto lock integration.
NEXT: confirm latest PR #6 Gateway CI; review any failures; send Team A the exact parser/`choosePersona` call contract through this handoff; then continue with any B-owned prompt/routing gaps.
BLOCKER: No blocker for the Team B-owned prompt/test slice. The final Gateway CI run for `7985324a1c3353b7886691e07830c041d92276d1` is currently pending/queued. Persistent Nightfall/Daybreak commands and the administrator Oto lock require integration in Team A-owned `raimei-gateway/src/index.js` and the authoritative admin-state source; Team B did not edit them.
USER_ACTION: none
PR: https://github.com/yakyouoranami723-cmd/light-only/pull/6 (Draft/open/unmerged; base `raimei/app-rebuild-2026-12-14`)

## Source state checked
- Protocol v1.0 and coordination board; Team A and Team C handoffs; PR #4; current PR #4/integration branch heads.
- Current `raimei-gateway/src/chat-engine.js`, `raimei-gateway/tests/chat-engine.test.mjs`, `raimei-gateway/src/index.js`, `raimei-gateway/src/chat-evaluation.js`, evaluation tests and CLI template.
- `RAIMEI_AI_COMPLETION_PLAN_20261225.md`, `RAIMEI_AI_CHAT_STATUS_20261225.md` and `RAIMEI_AFTERNOON_HANDOFF_20261227.md`.
- Requested `Project_Raimei_Integrated_Spec_v3.0_2026-11-11.md` was absent from the GitHub branch root; its exact Library copy was located and sections 4.1–4.5 / 6.1–6.10 read.
- Historical `LightOS_mightyX_引継ぎ整理_2026-11-08_v2.3.md` and related handoff versions were searched to confirm the proactive dialogue and mode-precedence history.

## Implementation notes
- `raimei-gateway/src/chat-engine.js`: `RAIMEI_PROMPT_VERSION` advanced from `raimei-light-oto-v1.2` to `raimei-light-oto-v1.3`. Strengthened `COMMON_RULES`, `LIGHT_RULES`, and `OTO_RULES`. Added `parsePersonaCommand(text)` that returns `oto`, `auto`, or `null` for exact standalone Japanese command messages only. `choosePersona(requestedPersona, conversationMode, latestUserText, { administratorOtoLock })` now checks the server-provided lock first. Existing three-argument callers remain compatible. No inference-provider/model/request contract, token limit, evidence envelope, PII mask or safety boundary was intentionally changed.
- `raimei-gateway/tests/chat-engine.test.mjs`: added assertions for distinct-but-non-exclusive role prompts, restrained proactive questions, fatigue/closure behavior and source confidence/unavailable-memory behavior.
- Evaluation metadata tests and the committed template were updated to the same prompt version to preserve report provenance.
- `RAIMEI_PERSONA_IMPLEMENTATION_MAP.md` records the four requested implementation classes and their verified state.

## Unimplemented integration boundary
- Current `index.js` still chooses persona from request `body.persona` and persisted `context.conversationMode`; it does not yet import/call `parsePersonaCommand()` or durably write the returned command mode. Team A integration contract: parse the latest user text; for non-null result, persist `conversationMode` as `oto` or `auto` under the existing ownership checks; then call `choosePersona(body.persona || "auto", persistedMode, latestText, { administratorOtoLock: serverValidatedAdminLock === true })`.
- The accepted priority is authoritative administrator Oto lock > explicit command > separately confirmed Oto invocation word/password > auto-routing. Daybreak clears user-level forcing and returns to auto; it does not override an administrator lock and does not force Light.
- `choosePersona()` now accepts the optional fourth argument `{ administratorOtoLock: true }`. The current Gateway caller still does not pass it. The exact authoritative admin setting/document/interface was not verified, so Team B did not invent a field or silently alter an owner-managed interface.
- No other Oto invocation password was accepted in the inspected spec; none was invented.
- The router remains a deterministic keyword heuristic, not a learned classifier.

## Safety and release boundaries
- No Team A PWA or connection/configuration files changed.
- No production deployment, AI enablement, Firebase production writes, Rules publication, Pages publication, PR #4 modification or merge occurred.
- The prompt cannot guarantee the model will always infer low energy or intent correctly. Real Gemma responses still need an authorized synthetic-only human-scored evaluation.