# RAIMEI Coordination Board
Updated: 2027-01-01
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](RAIMEI_MULTIROOM_PROTOCOL.md)
Integration branch: `raimei/app-rebuild-2026-12-14`
Main PR: [#4 — Draft / open / unmerged](https://github.com/yakyouoranami723-cmd/light-only/pull/4)

## Current objective
Fastest safe path to the first real Japanese text conversation on the smartphone PWA, alongside the C-003 Firestore Rules rebuild.

## Active teams

| Team | Responsibility | Handoff | Initial status |
|---|---|---|---|
| A | First real text request/response | [TEAM_A.md](RAIMEI_HANDOFFS/TEAM_A.md) | READY |
| B | Light/Oto identity and script | [TEAM_B.md](RAIMEI_HANDOFFS/TEAM_B.md) | READY |
| C | Integration, board, central log | [TEAM_C.md](RAIMEI_HANDOFFS/TEAM_C.md) | ACTIVE |

## Task queue

| Task | Owner | Scope | Status | Depends on |
|---|---|---|---|---|
| A-001 | Team A | Verify current branch/environment decision and latest smoke CI; isolate exact first-chat blockers | READY | None |
| A-002 | Team A | Complete minimum PWA → Gateway → selected-model → PWA text path | READY | A-001 |
| B-001 | Team B | Recover and map accepted Light/Oto persona requirements to prompt/code/later modules | READY | None |
| B-002 | Team B | Implement minimum first-chat persona behavior in chat engine, focused tests only | READY | B-001 |
| C-001 | Team C | Keep task ownership/branch boundaries current; integrate reviewed task PRs into the PR #4 branch | ACTIVE | A/B checkpoints |
| C-002 | Team C | Run the smallest necessary integrated validation and prepare exact iPhone acceptance action | READY | A-002, B-002 |

## C-003 Rules rebuild checkpoint\n\n- Task PR #10 is Draft/open/unmerged. Canonical Rules and Firebase folder now live under `firebase/`.\n- Latest Rules CI commit `fefc9dda4eba9691363816bb264b6ea1c9e866c4`: `npm run check` PASS and Firestore Emulator 66/66 PASS.\n- Current project remains `light-65413`; no live Rules publication or data write.\n\n## Known verified starting state

- PR #4 is Draft/open/unmerged. Do not merge to `main`.
- Latest PR #4 head recorded at protocol creation: `16c6e819118ae8b41223b234d1eeba1c7b206343`.
- The client Firebase config and Gateway URL were blank in the files inspected on 2026-12-27.
- The normal Worker was recorded as undeployed with AI disabled; no live Gemma request or iPhone acceptance was recorded.
- A local-only Gemma smoke harness exists. Its 2026-12-27 handoff recorded new one-shot/model-identity checks, but the referenced CI runs were queued at that checkpoint. Team A must re-fetch their final status before relying on them.
- Firebase project selection/configuration has conflicting historical notes. Do not guess or write config until the latest explicit user decision and current handoff are checked.
- Existing source-level and mocked CI results are not real model execution or iPhone acceptance.

## Coordination rules

- Before starting, each room reads this board, protocol, all three handoff files, latest PR #4 head, and open task PRs.
- A/B own their code paths. C owns this board and central work log.
- Each team commits after every coherent microtask and updates only its own handoff file.
- Do not edit files outside the team's ownership without an explicit handoff.
- Board status is refreshed by Team C after reviewing saved handoffs and PR changes.
- If the integration branch head differs from the recorded SHA, fetch and inspect changes before editing.
- The "latest head" above is an initial baseline, not a permanent value. Always fetch the actual head before work.

## Current blockers
- No blocker has yet been confirmed from a fresh re-run in this coordination setup.
- External configuration / authorized provider action may be required for live model execution; identify it precisely rather than assuming.

## Next actions
1. Team A: fetch current CI result for smoke commit `8482f0a5f9d773d6feca63bddc892dfae52324c8`; then complete A-001.
2. Team B: complete B-001 from the latest integrated specification and current chat-engine source.
3. Team C: inspect both handoffs and integrate the first independently reviewable PRs without waiting for the user to relay routine updates.
