# Team B Handoff — Light/Oto identity and script
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](../RAIMEI_MULTIROOM_PROTOCOL.md)
Board: [RAIMEI_COORDINATION_BOARD.md](../RAIMEI_COORDINATION_BOARD.md)

TASK: B-001 / B-002
STATUS: CHECKPOINT — persona prompt v1.4 committed; full Gateway CI has baseline failures also present on the integration base
OWNER: Team B
UPDATED_UTC: 2026-12-27T10:14:56.392Z
BRANCH: work/team-b/B-001-persona
BASE_SHA: f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef
IMPLEMENTATION_HEAD: `b67d07e26c746f0e7844a9bf723e5de01918f754` (final code/test commit; latest branch head after this handoff-only documentation commit is recorded on PR #6)
FILES: raimei-gateway/src/chat-engine.js; raimei-gateway/tests/chat-engine.test.mjs; raimei-gateway/tests/chat-evaluation.test.mjs; raimei-gateway/tests/chat-evaluation-cli.test.mjs; raimei-gateway/evaluation/chat-evaluation-run-template.json; RAIMEI_PERSONA_IMPLEMENTATION_MAP.md; RAIMEI_HANDOFFS/TEAM_B.md
RESULT: Prompt v1.4 is the Team B deliverable. Light prioritizes fast, friendly, sufficient replies and only deepens memory/context when useful without bending facts. Oto prioritizes available memory/source verification and accuracy over speed, preferring supplied manufacturer manuals/specifications for equipment-specific claims. Both retain distinct but non-exclusive roles, restrained exploration, one-question clarification, fatigue/closure handling, provenance and uncertainty boundaries, privacy, and safe escalation. Shared rules prohibit one-sided judgments of third parties, unsupported inferences about romantic/intimate relationships, and treating AI conclusions as absolute. Existing keyword routing, PWA mode-command integration and three-argument `choosePersona()` API are unchanged.
TESTS: Added focused assertions for Light/Oto response priorities, Oto primary-source preference, shared anti-speculation/person-relationship requirements, and item-level equipment lending/return vs technical diagnosis routing. The canonical synthetic corpus now has 25 Japanese cases. New coverage comprises operational/technical boundaries (microphone and cable lending, DMX inspection assignment, DMX address conflict, speaker no-output and live-stage no-audio failure) plus one-sided third-party reports, unsupported relationship inference, low-energy topic closure and new-source correction. Updated evaluation prompt-version pins and committed report template to v1.4; expanded the canonical corpus/template from 16 to 25 cases. On the previous completed PR test run `52081396795`, the Team B prompt/routing/evaluation tests passed, but full Gateway `npm test` failed and timed out at 10 minutes. The same six non-Team-B failures and timeout were reproduced on base commit `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef` (baseline run `52069891029`). The v1.4 prompt plus expanded routing corpus await final-head CI; do not report overall CI as passed.
NOT_TESTED: actual Gemma answer quality / live Firebase / Worker deployment / AI enablement / iPhone acceptance / human-scored synthetic model evaluation.
NEXT: Confirm Actions on this final branch head. If the same baseline failures persist, route their diagnosis to the Gateway-owning task while retaining B-002 as a prompt checkpoint. Request Team C review/integration when the full required checks are available.
BLOCKER: Full Gateway CI is not green on both the prior PR head and base. The item-level equipment lending rule and four new route fixtures are a separate B-002 quality improvement; their new commit still requires current-head validation. The same six tests fail on both: bearer-token parsing; concurrent member/owner conversation checks; post-inference snapshot authorization and changed-message checks; provider model-identity validation; and one-shot live-smoke claiming. Both runs then hit the 10-minute `npm test` timeout. Diagnose those failures in the Gateway-owning task, not by changing Team B persona code.
USER_ACTION: none
PR: https://github.com/yakyouoranami723-cmd/light-only/pull/6 (Draft/open/unmerged; base `raimei/app-rebuild-2026-12-14`)

## Cross-team integration findings
- Team C and Team A reviewed the existing integration branch. The PWA already parses Nightfall/Daybreak (English/Japanese standalone forms, with accepted punctuation), intercepts those commands, and persists the conversation `mode: "oto" | "auto"` before the command is sent as chat text. Gateway context loading reads the persisted mode and passes it to `choosePersona()`. Team B removed its narrower unused parser and related tests; no Team A change or duplicate persistence path is needed.
- No authoritative administrator Oto-lock setting or server-validated read path exists in the inspected branch. The legacy `liveDayEnabled` / avatar configuration is explicitly unrelated to chat mode. The optional lock hook and tests remain deferred until an admin-owned schema, write path and authorization are agreed.
- The router remains the existing deterministic keyword heuristic, not a learned classifier. The v1.4 prompt is guidance, not proof of live Gemma answer quality.

## Safety and release boundaries
- No Team A PWA/configuration files changed.
- No production deployment, AI enablement, Firebase production writes, Rules publication, Pages publication, PR #4 modification or merge occurred.
