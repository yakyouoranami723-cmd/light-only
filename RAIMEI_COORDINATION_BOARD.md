> **運用・進捗記録／製品仕様の正本ではない**
> この文書は作業経緯・テスト・担当・次の手順を記録する補助資料です。製品仕様の判断権限はありません。作業開始時は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` を読み、機能の採否・人格・教育方針・保存範囲はMasterに従ってください。ここに古い方針や当時の状態が残っていても、現行判断へ持ち込まないでください。

---

# RAIMEI Coordination Board

Updated: 2027-01-01  
Integration branch: `raimei/app-rebuild-2026-12-14`  
Current verified code HEAD: `d8fb20f1773a81daf14d6c2ac515f97ca73f6c21`  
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
| A-001 | Team A | Existing Firebase public config populated; set Worker URL after user-owned deployment | CONFIG READY / URL BLOCKED ON DEPLOY |
| A-002 | Team A | Complete PWA → Gateway → Gemma → PWA text request/response | SOURCE/CI READY; LIVE DEPLOYMENT NOT DONE |
| B-001 | Team B | Recover accepted Light/Oto persona requirements and map to implementation | SOURCE COMPLETE / CI VERIFIED |
| B-002 | Team B | Implement/test first-conversation persona behavior | SOURCE COMPLETE / CI VERIFIED |
| C-004 | Team C | Full Firestore Rules redesign, single-source Firebase folder, Emulator coverage | DONE — 69/69 Emulator tests on current source |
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

On exact branch HEAD `d8fb20f1773a81daf14d6c2ac515f97ca73f6c21`:
- App PR run 53121319408 — 182/182 pass; App push run 53121314932 — success.
- Gateway PR run 53121319434 — 167/167 pass; Wrangler bundle dry-run and AI-disabled local workerd `/health` smoke pass.
- Firestore Rules PR run 53121319409 — 69/69 pass; trusted setup-script syntax checks pass.
- Gateway Wrangler dry-run and AI-disabled local `/health` smoke passed.

These are CI/Emulator/local-runtime checks, not live Firebase, deployed Worker, real Gemma, iPhone acceptance, or school pilot evidence.

## Known blockers / next actions

1. Team A: existing Firebase public Web App config is populated from the current production entry point. After user-owned Worker deployment, copy the actual Worker URL to `raimei-app/gateway-config.js`.
2. Authorized owner: confirm an existing enabled System Admin Auth UID is available for the dry-run bootstrap. Do not infer from a teacher or a roleless legacy record.
3. Authorized owner: set Cloudflare secrets outside GitHub; verify the Rate Limiting namespace ID is unused; deploy Gateway with AI disabled and verify health.
4. After provider/school gates: enable the selected model and test synthetic Japanese text first, then iPhone Safari/home-screen PWA acceptance.
5. Keep the founding bandmaster policy pending; no voting, automatic assignment, or band-join approval until the policy is resolved.
6. Remaining first text-release gates: user-owned Firebase Rules publication, Cloudflare Secrets and namespace check, Worker deployment with AI disabled, actual Worker URL, live Firebase/Worker/Gemma test, and iPhone Safari/home-screen PWA acceptance.
7. Separate later milestones: Google Sheets auto-sync, automated notification/Push generation, conversation-driven memory consolidation, voice/camera, and avatar upload/3D rendering. Founding bandmaster policy remains pending.

## Coordination rules

- A/B own their code slices; C owns this board and the central work log.
- Before editing, read the latest PR head, this board, protocol, and relevant handoffs.
- Commit each coherent change and record exact test evidence.
- PR #4 stays Draft/open/unmerged. No production Rules publication, Firestore write, Worker/Pages deploy, AI enablement, or merge is authorized by this board.
