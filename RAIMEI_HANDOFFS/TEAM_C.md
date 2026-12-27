# Team C Handoff — Integration and coordination
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](../RAIMEI_MULTIROOM_PROTOCOL.md)
Board: [RAIMEI_COORDINATION_BOARD.md](../RAIMEI_COORDINATION_BOARD.md)

TASK: C-001
STATUS: ACTIVE
OWNER: Team C
UPDATED_UTC: 2026-12-27T06:37:17.877Z
BRANCH: raimei/app-rebuild-2026-12-14
BASE_SHA: 16c6e819118ae8b41223b234d1eeba1c7b206343 (initial baseline only; re-fetch before work)
COMMIT_SHA: fe128ad3d5e17b066c71b44d23e0bde4d04748ed (initial protocol package)
FILES: RAIMEI_MULTIROOM_PROTOCOL.md; RAIMEI_COORDINATION_BOARD.md; RAIMEI_HANDOFFS/TEAM_C.md; RAIMEI_WORK_LOG_CURRENT.md
RESULT: Establishing the common task protocol, per-team handoff files, and integration sequence. The first priority is the real text conversation; routine hardening work is deferred unless it blocks that milestone.
TESTS: documentation-only change; no application tests required
NOT_TESTED: real model / live Firebase / deployment / iPhone
NEXT: Verify the saved coordination files; then read A/B handoffs and update the board only when evidence changes.
BLOCKER: none
USER_ACTION: none

## Integration rules
- Only Team C edits the coordination board, this protocol, and the central work log.
- Do not merge task PRs into the integration branch until path ownership, diff, and focused CI are reviewed.
- Keep PR #4 Draft/open/unmerged and do not publish or deploy.
- Record a real blocker immediately and identify whether A/B can continue independently.
