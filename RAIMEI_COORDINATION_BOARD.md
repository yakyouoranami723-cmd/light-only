# RAIMEI Coordination Board

Updated: 2027-01-01  
Integration branch: `raimei/app-rebuild-2026-12-14`  
Current verified code HEAD: `ad3433e6d7654d4655ccf9c799a9d7c3a8213f3f`  
Main PR: [#4 — Draft / open / unmerged](https://github.com/yakyouoranami723-cmd/light-only/pull/4)

## Current objective

Finish the smallest safe, end-to-end path to the first real Japanese text conversation on the iPhone PWA with the already-selected model. Keep the production project/data intact and record exactly what is source-tested versus actually deployed.

## Active teams

| Team | Responsibility | Handoff | Status |
|---|---|---|---|
| A | First real text request/response | [TEAM_A.md](RAIMEI_HANDOFFS/TEAM_A.md) | READY |
| B | Light/Oto identity and script | [TEAM_B.md](RAIMEI_HANDOFFS/TEAM_B.md) | READY |
| C | Integration, board, central log, validation | [TEAM_C.md](RAIMEI_HANDOFFS/TEAM_C.md) | ACTIVE |

## Current task queue

| Task | Owner | Scope | Status |
|---|---|---|---|
| A-001 | Team A | Confirm current Firebase client config, Gateway URL, and shortest live smoke path | READY |
| A-002 | Team A | Complete PWA → Gateway → Gemma → PWA text request/response | READY |
| B-001 | Team B | Recover accepted Light/Oto persona requirements and map to implementation | READY |
| B-002 | Team B | Implement/test first-conversation persona behavior | READY |
| C-004 | Team C | Full Firestore Rules redesign, single-source Firebase folder, Emulator coverage | DONE — source/Emulator only |
| C-001 | Team C | Integrate A/B checkpoints and keep the release evidence truthful | ACTIVE |
| C-002 | Team C | Prepare final integrated iPhone acceptance procedure | READY |

## Confirmed project decisions

- Firebase Project: existing `light-65413`; Spark plan; no new Project.
- Existing Auth accounts and stored Firestore data are preserved in place. No migration, overwrite, or bulk deletion.
- Firestore Rules may be completely rebuilt; the old Rules text does not need to remain. The single active source is `firebase/firestore.rules`.
- `firebase/` now contains Rules, schema manifest, Emulator tests, setup instructions, and trusted setup scripts. The previous duplicate `fresh-firebase/` and `existing-project-rules/` folders were removed.
- Rules replacement blocks old `light_*` Client access except self-get of `light_admins/{uid}`. The old documents remain stored. This can stop the old client from reading them after publication.
- Legacy teacher gets manager access only within `light-music-club`; explicit legacy `developer`/`system_admin` and enabled new System Admin grants are global. Unknown/missing roles fail closed.
- Client-side club membership creation is allowed only as atomic approval of a pending join request, and only with role `member`. Privileged roles use Admin SDK provisioning.
- Model is fixed: Cloudflare Workers AI `@cf/google/gemma-4-26b-a4b-it`. AI remains disabled until the live gates pass.
- PWA runtime is iPhone; Chromebook is development only. Vanilla JS; no React/Xcode.

## Latest code verification

On code HEAD `ad3433e6d7654d4655ccf9c799a9d7c3a8213f3f`:
- App: run 53110672968 — 182/182 pass.
- Gateway: run 53110672949 — 167/167 pass.
- Firestore Rules Emulator: run 53110672997 — 65/65 pass.
- Gateway Wrangler dry-run and AI-disabled local `/health` smoke passed.

These are CI/Emulator/local-runtime checks, not live Firebase, deployed Worker, real Gemma, iPhone acceptance, or school pilot evidence.

## Known blockers / next actions

1. Team A: inspect/fill the existing Firebase Web App public config and Gateway URL; do not create a new Firebase Project.
2. Authorized owner: confirm an existing enabled System Admin Auth UID is available for the dry-run bootstrap. Do not infer from a teacher or a roleless legacy record.
3. Authorized owner: set Cloudflare secrets outside GitHub; verify the Rate Limiting namespace ID is unused; deploy Gateway with AI disabled and verify health.
4. After provider/school gates: enable the selected model and test synthetic Japanese text first, then iPhone Safari/home-screen PWA acceptance.
5. Keep the founding bandmaster policy pending; no voting, automatic assignment, or band-join approval until the policy is resolved.
6. Later features still outstanding: Google Sheets automatic timetable sync, automated notification/Push generation, conversation-driven memory consolidation, avatar upload/rendering, and remaining real-device acceptance.

## Coordination rules

- A/B own their code slices; C owns this board and the central work log.
- Before editing, read the latest PR head, this board, protocol, and relevant handoffs.
- Commit each coherent change and record exact test evidence.
- PR #4 stays Draft/open/unmerged. No production Rules publication, Firestore write, Worker/Pages deploy, AI enablement, or merge is authorized by this board.
