# Team C Handoff — C-003 Firestore Rules rebuild

TASK: C-003
STATUS: CHECKPOINT
OWNER: Team C / integration
UPDATED_UTC: 2027-01-01T05:56:00Z
BRANCH: work/team-c/C-003-firestore-rules-rebuild
BASE_SHA: ec502a3b39e4c22364d61ee392bb828d5e6d10d8
COMMIT_SHA: fefc9dda4eba9691363816bb264b6ea1c9e866c4
FILES: firebase/**; docs/architecture/firestore-rules-rebuild-plan.md; README.md; RAIMEI_FIREBASE_STATUS.md; RAIMEI_MORNING_CHECKPOINT_20270101.md; RAIMEI_WORK_LOG_CURRENT.md; RAIMEI_COORDINATION_BOARD.md; RAIMEI_HANDOFFS/C-003-FIRESTORE.md
RESULT: Canonical Firestore Rules and Firebase sources now live under firebase/. Rebuilt legacy role mapping, owner-only legacy grant reads, membership gates, and preserved pre-approval personal memory/history/backup access. Retired the old fresh/overlay split.
TESTS: GitHub Actions run 53096950044 on this exact commit — npm run check PASS; Firestore Emulator 66/66 PASS (59 Rules + 4 setup policy + 3 manager grant policy).
NOT_TESTED: Live light-65413 Rules publish, production data writes, create-only setup apply, Cloudflare Worker deploy, real Gemma, Pages publish, iPhone acceptance, school trial.
NEXT: Complete path-by-path read/write field audit against all active app modules, add any missing negative/positive tests, verify index requirements, then prepare user-facing paste-ready Rules and exact manual publish/rollback checklist.
BLOCKER: none for source audit; production publish remains a separate user decision.
USER_ACTION: none.
NEXT_READER: Team C / integrator.
DISCOVERABILITY: Draft PR #10 — https://github.com/yakyouoranami723-cmd/light-only/pull/10
