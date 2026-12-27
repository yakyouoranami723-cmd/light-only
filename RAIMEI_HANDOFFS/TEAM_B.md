# Team B Handoff — Light/Oto identity and script
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](../RAIMEI_MULTIROOM_PROTOCOL.md)
Board: [RAIMEI_COORDINATION_BOARD.md](../RAIMEI_COORDINATION_BOARD.md)

TASK: B-001 / B-002
STATUS: IN_PROGRESS
OWNER: Team B
UPDATED_UTC: 2026-12-27T06:48:00Z
BRANCH: work/team-b/B-001-persona
BASE_SHA: f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef
COMMIT_SHA: claim checkpoint commit recorded by GitHub after this update
FILES: raimei-gateway/src/chat-engine.js; raimei-gateway/tests/chat-engine.test.mjs; RAIMEI_HANDOFFS/TEAM_B.md; optional RAIMEI_PERSONA_IMPLEMENTATION_MAP.md
RESULT: Claimed the Team B persona slice from the latest integration-branch head. Current prompt v1.2 contains basic Light/Oto role notes, shared provenance/privacy/safety instructions and keyword routing; B-001 will map the accepted source requirements before bounded prompt/router work.
TESTS: not run at claim checkpoint
NOT_TESTED: actual Gemma output / integrated Gateway / live Firebase / deployment / iPhone
NEXT: finish source-backed requirement map, then make the minimum prompt and routing changes with focused regression tests.
BLOCKER: none confirmed
USER_ACTION: none
NEXT_READER: Team B
DISCOVERABILITY: Draft PR to be opened immediately after this claim checkpoint

## Source state checked
- Protocol: RAIMEI_MULTIROOM_PROTOCOL.md v1.0, effective 2026-12-27.
- Coordination board: B-001/B-002 assigned to Team B; C owns the board and central work log.
- Team A and Team C handoffs read. Neither has claimed Team B's owned paths.
- PR #4 remains Draft/open/unmerged. Actual PR #4 base is main, while the protocol names raimei/app-rebuild-2026-12-14 as the integration branch. Team B leaves PR #4 untouched and targets its task PR at the integration branch.
- Actual integration branch head at claim: f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef.

## Requirement recovery
- The requested v3.0 integrated specification is not present at the repository root on the current integration branch. Its Library copy was located and inspected directly.
- RAIMEI_AI_COMPLETION_PLAN_20261225.md, current chat-engine.js, existing chat-engine tests, current AI chat status and 2026-12-27 handoff were checked.
- Latest accepted requirements and implementation mapping will be recorded in RAIMEI_PERSONA_IMPLEMENTATION_MAP.md.

## Work notes
- Preserve current model/provider, prompt-injection protection, provenance boundaries, privacy rules, hazardous-equipment escalation, evidence JSON packaging, input validation and response parsing.
- Do not modify Team A connection/configuration files or production settings.
- Do not implement memory retrieval, automatic memory writes, web search, voice, avatars or other later features in this slice.