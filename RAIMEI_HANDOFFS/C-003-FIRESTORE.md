# Team C Handoff — C-003 Firestore Rules rebuild

TASK: C-003
STATUS: IN_PROGRESS
OWNER: Team C / integration
UPDATED_UTC: 2027-01-01T05:49:00Z
BRANCH: work/team-c/C-003-firestore-rules-rebuild
BASE_SHA: ec502a3b39e4c22364d71ee392bb828d5e6d10d8
COMMIT_SHA: e9290aa597d54a4700b7cb80f23235b3e79dff81 (Rules source checkpoint; folder migration follows)
FILES: fresh-firebase/firestore.rules; fresh-firebase/tests/firestore.rules.test.mjs; docs/architecture/firestore-rules-rebuild-plan.md; RAIMEI_HANDOFFS/C-003-FIRESTORE.md
RESULT: Implemented legacy role bridge, self-only legacy admin reads, active-club-membership checks for client conversation/message creation, and default-deny. Added tests for legacy role separation, disabled/unknown roles, pre-approval chat denial while personal memory and encrypted backups remain usable, and no inherited membership from old Light OS data.
TESTS: Commit 6aa2e819cdc088581dc88441c52bbedb2be9d3e3 — GitHub Firestore Emulator CI 106/106 passed. Commit e9290aa597d54a4700b7cb80f23235b3e79dff81 adds additional assertions; its CI must be checked.
NOT_TESTED: Live light-65413 project; actual production Rules; deploy; real Gemma; Pages; iPhone acceptance.
NEXT: Consolidate all Firebase config, Rules, schema, setup scripts and Emulator tests into firebase/ and run the canonical-only workflow on moved paths.
BLOCKER: none for source work.
USER_ACTION: none.
NEXT_READER: Team C / integrator.
DISCOVERABILITY: Draft PR #10 — https://github.com/yakyouoranami723-cmd/light-only/pull/10
