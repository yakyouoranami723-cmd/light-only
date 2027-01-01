# Team C Handoff — C-003 Firestore Rules rebuild

TASK: C-003
STATUS: IN_PROGRESS
OWNER: Team C / integration
UPDATED_UTC: 2027-01-01T05:50:00Z
BRANCH: work/team-c/C-003-firestore-rules-rebuild
BASE_SHA: ec502a3b39e4c22364d61ee392bb828d5e6d10d8
COMMIT_SHA: pending initial checkpoint
FILES: docs/architecture/firestore-rules-rebuild-plan.md; RAIMEI_HANDOFFS/C-003-FIRESTORE.md
RESULT: User reconfirmed that Firestore Rules and repository folder structure may be rebuilt from scratch. The project and existing data remain; old Rules text/overlay is not a preservation requirement. Initial static audit identified missing legacy admin-role Rules paths and missing membership enforcement for client-created conversations/messages.
TESTS: GitHub tree/PR inspection; Firestore path inventory from App/Gateway source; static Rules/test inventory. No emulator run yet.
NOT_TESTED: Firestore Emulator on rewritten Rules; Firebase live project; Worker deployment; real Gemma; Pages; iPhone.
NEXT: Rewrite single canonical Rules and replace split fresh/overlay Firebase folders with one existing-project firebase/ source of truth; add regression tests for every verified mismatch.
BLOCKER: none for source work. Emulator CI will be the validation gate.
USER_ACTION: none at this checkpoint.
NEXT_READER: Team C / integrator
DISCOVERABILITY: Draft PR to integration branch will be created after this initial checkpoint.
