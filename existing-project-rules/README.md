# Existing light-65413 Rules compatibility work

This directory contains the additive Raimei Rules, a local composer, and synthetic regression fixtures for extending the existing Firebase project without replacing its legacy data model.

## Non-negotiable safety boundaries

- The production project remains the existing Firebase project `light-65413`.
- Never deploy `fresh-firebase/firestore.rules` as a replacement to `light-65413`.
- Never publish the overlay file by itself. It is only a component of the full replacement Rules document.
- The published `light_*` helper functions and match blocks must be retained exactly during the compatibility integration. Do not mix legacy band membership with new club membership.
- The actual Rules text supplied by the user is a private source input. Do not commit it, a test copy, or a combined document containing it to this public repository.
- No script in this directory deploys or publishes Firestore Rules.
- PR #4 remains Draft. Do not merge or deploy from this branch.

## Files

- `firestore.rules.overlay`: additive Raimei paths using namespaced `raimei*` helpers and the existing `isAdmin()` bridge.
- `compose.mjs`: validates the legacy base and inserts additive rules inside the existing documents block **before** the final legacy catch-all.
- `tests/fixtures/light-legacy-baseline.rules`: simplified synthetic baseline used by public CI. It is not the user's full published Rules.
- `fresh-firebase/tests/existing-project-compatibility.test.mjs`: compatibility tests. Public CI uses the synthetic fixture unless a private local Rules path is explicitly supplied.

## Current verification status

Public CI is useful for checking the app code and the overlay against a synthetic legacy fixture. It does **not** prove that the exact 2026-12-22 published Rules have passed the Firestore Emulator.

The exact published Rules supplied by the user are not stored in this repository, so no CI job may silently substitute the synthetic fixture and report it as an exact-production-rules test. Any final handoff must state this distinction explicitly.

## User-side workflow

The user is not required to run the composer or edit individual Rules fragments. When the complete replacement document is ready:

1. Save a private backup of the currently published Rules from Firebase Console.
2. Receive one complete replacement Rules document (not this overlay).
3. Paste that complete document into the existing project's Firestore Rules editor and review the diff before publishing.
4. Publish only after the user explicitly decides to do so.

Until then, no live Rules have been changed. If a Rules test cannot be run against the exact private source in the current environment, that limitation must be stated rather than hidden.

## Compatibility principles

- Keep the legacy `light_*` paths and behavior intact.
- New profiles, conversations, and memories use UID-first `users/{uid}` paths.
- Old passphrases are not reused as new Firestore document IDs.
- A legacy band membership does not create a new club membership.
- Club membership approval and member creation must be one atomic operation.
- New band member creation must be tied to an approved request and an active club membership.
- Existing membership records are never overwritten automatically.
- Timetables are a read-only mirror: the teacher-managed Google Sheet remains authoritative.


## 2026-12-23 verification update

- Current additive overlay + synthetic legacy fixture: GitHub Actions run `51216158044`, **60/60 tests passed**. Three new tests harden equipment-proposal access and atomic approval boundaries.
- The private user-supplied base Rules plus latest overlay were regenerated outside the public repository and passed static preservation/structure checks. The private source and combined output must not be committed.
- The exact private combined Rules have **not** passed Firestore Emulator. The current local environment lacks a compatible Node.js >=24.12 and Firebase CLI; npm package retrieval failed. The synthetic fixture CI result must not be represented as an exact-production-Rules test.
- No Firebase Rules were deployed or changed. The private combined file is not ready to publish; exact-source Emulator verification and user review remain mandatory.


## 2026-12-23 final checkpoint (after work-log commit)

- Work log: `RAIMEI_WORK_LOG_20261223.md`.
- Latest Firestore Rules compatibility test commit: `7fae7f8339b956802a5d197fbf9f730d38dc6997`; GitHub Actions run `51216751822`: **62/62 pass, 0 fail** against the synthetic legacy fixture + current overlay. This includes five new equipment-proposal boundary tests. It is not a test of the exact private published Rules source.
- The private combined Rules were statically checked and remain outside the public repository. Exact-source Emulator verification is still blocked by the current execution environment (Node 22.16 vs required >=24.12; Firebase CLI absent; npm DNS `EAI_AGAIN`).
- **New product decision needed:** before club approval, the personal workspace's memory/PDF/backup/history areas are accessible, but opening a new personal conversation enables the composer while the Gateway rejects inference unless the user has active club membership. Decide whether AI conversation itself should be allowed before approval (then revisit the Gateway gate) or remain locked until approval (then align the UI). No change has been made pending user decision.
- PR #4 remains Draft/open/unmerged. Firebase/Worker/AI/Pages production actions remain untouched.


## 2026-12-23 follow-up — existing-project provisioning plan (not executed)

- A dedicated non-destructive Admin SDK procedure was added for existing project `light-65413`. It is separate from the historical fresh-project bootstrap scripts, which continue to reject `light-65413`.
- Initial System Admin can only be provisioned if their UID is an enabled Email/Password Auth user and an existing `light_admins/{uid}` grant has `enabled: true` (or a matching valid `system_admins/{uid}` already exists).
- Initial Teacher must be an enabled Email/Password Auth user with an existing owner profile in `users/{uid}`. The script does not create Auth accounts or profiles.
- The script is dry-run by default. With an explicit apply token it performs a single create-only Firestore transaction for missing system-admin, initial club (only if absent), and teacher-membership documents. It never updates/deletes existing docs, never touches legacy `light_*` records, and refuses to promote an existing member or reactivate an inactive club.
- Added 10 pure planner policy tests. Rules workflow run `51227539766`: **72/72 combined tests passed** (62 Emulator Rules assertions using the synthetic fixture + 10 pure provisioning policy tests). Local Node 22.16 run also passed 10/10 policy tests; syntax checks for both scripts passed.
- A separate `test:existing-project:emulator` command now accepts `RAIMEI_LEGACY_RULES_PATH` to test the exact private Rules source + current overlay with synthetic data. It does not contact or deploy to production. The command is documented but has not been executed against the private source in this runtime.
- No real UIDs were looked up or changed and no Auth/Firestore data or settings were modified. Preparing an actual dry-run requires an authorized operator to choose the existing enabled legacy-admin UID and an already registered Teacher UID/profile; values need not be pasted into chat.


## 2026-12-23 user correction — no operation or pilot has ever occurred; no teacher account prerequisite

This section supersedes the earlier provisioning notes in this file where they required an already-existing Teacher Auth user, `users/{uid}` profile, or teacher membership.

- User explicitly corrected that Raimei has **never been operated and has never had a school/club pilot or trial**. CI, unit tests, Emulator fixture tests, static checks, and code inspection are development verification only. No iPhone acceptance test has happened.
- Do not assume the teacher has a Firebase Auth account. The teacher has not used Raimei, and an account must not be invented or treated as existing.
- Initial administrative work is handled through the existing administrator website / authorized system-admin identity. Do not create a separate teacher account or teacher membership just to bootstrap management.
- The existing-project Admin SDK provision policy has now been corrected. It only considers the existing authorized Admin Auth identity, its enabled legacy `light_admins/{uid}` grant, the normalized `system_admins/{uid}` document, and the `clubs/light-music-club` root. It no longer asks for or creates a teacher Auth user, profile, or membership.
- The Admin SDK script remains dry-run by default and create-only. It has not been run against Firebase. No UID has been supplied or looked up; no Auth/Firestore write or deployment has occurred.
- Important UI distinction found during review: the repository-root `admin.html` is the existing legacy Light OS administrator site and still targets `light_*` collections. It does not yet query or manage the new `clubs/*` schema. The new Raimei app currently contains the new-schema join-request manager, but its workspace visibility is profile-gated. Do not claim the old site already manages the new schema. This mismatch is a development item to resolve without requiring a teacher account.
- Current PR remains Draft/open/unmerged. Firebase Rules/data/config, Worker, AI, Pages and production services remain untouched.


## 2026-12-23 follow-up — new Raimei membership approvals are now available from the existing admin site

- The legacy root `admin.html` remains the existing management entrypoint. A new, clearly separated card now connects it to the UID-first `clubs/light-music-club/join_requests` queue.
- The new card reuses the existing Email/Password administrator session and does not require a teacher Auth user, a new `users/{uid}` profile, or teacher membership.
- Added `raimei-app/src/admin-site.js` as a dependency-injected manager adapter. It accepts only a matching enabled `system_admins/{uid}` record or an active `teacher/club_admin` membership. The sign-in session for the current root admin site is separately gated by its existing legacy `light_admins` check.
- Approval reuses the same server-side-validated atomic transaction pattern: pending request is read with the target membership; a pre-existing membership stops processing; request review metadata and member creation are written together. Rejection only updates the request. No membership is overwritten or deleted.
- Added seven unit tests for role gating, pending-only listing, atomic approve, existing-membership conflict, rejection, and stale/invalid request rejection; two more markup/syntax tests cover the root admin page wiring.
- The new module is in the app syntax-check list and PWA shell v12. The root admin HTML module script has a dedicated syntax test.
- This does not imply production deployment or trial operation. No real Firebase data is read/written by the new card in this development run, no teacher account was created, and no actual pilot or iPhone acceptance test has occurred.
- The older app-side admin area remains available for member/teacher workflows subject to its current profile/workspace access; the standalone site card currently adds the new-schema join-request workflow only. It is not yet a complete migration of every teacher-facing management function.


## 2026-12-23 latest correction — use the existing administrator site; no teacher account, no prior pilot

This section is the current authority over older notes in this file that described a teacher Auth UID/profile/membership requirement or stated that the admin site only handled join approvals.

- The user explicitly reconfirmed that Raimei has never been operated or trialed in the school/club. No iPhone acceptance test has occurred. Treat all CI/unit/emulator fixture checks only as development verification.
- Do not assume or create a teacher Firebase Auth account for initial setup. The teacher has not used Raimei. The user says the existing administrator site is sufficient for administrative tasks.
- The existing repository-root `admin.html` is now the single standalone administrator entrypoint for the new Raimei `clubs/*` management workflows, while retaining its prior legacy `light_*` management features. It uses the existing enabled legacy `light_admins/{uid}` administrator login. No separate teacher profile or club membership is required.
- The new standalone Admin site exposes these already-existing Raimei flows (not new product capabilities): club membership application review and active member list; band formation application review; band join review; equipment register/status and correction-proposal review; trouble reports, status/history; band knowledge and activity history; club knowledge and announcements; read-only timetable mirror. It uses existing schema validators, current transaction rules, and append-only audit/provenance behavior.
- First bandmaster policy remains undecided: new band creation leaves `masterUid: null` and `masterElectionStatus: "pending_policy"`; no vote, automatic selection, or role promotion was introduced. Band join remains blocked by the current Rules until that policy is resolved.
- Timetable remains read-only; the teacher-managed Google Sheet remains source of truth and there is no automatic sync. Shared PDF remains unavailable because text-only extraction would discard visual information.
- `raimei-app/src/admin-site.js` is dependency-injected and has no browser CDN import, so its manager logic can be unit-tested in Node. The standalone `admin.html` module and key controls are syntax/markup tested. The PWA shell is v16 and includes the module.
- Latest verification for branch HEAD `7543b22cef7211305bce21ccd1dddc0b36c04ce4`: App **123/123 pass** and `npm run check` pass; AI Gateway **28/28 pass**; Firestore Rules **73/73 pass** against the synthetic legacy fixture + overlay. These are CI checks only; the user's exact actual Rules file has not yet been run in Emulator.
- No live Rules deployment, Firebase document/Auth write, Worker deployment, AI enablement, Pages deployment, PR merge, or real-member operation occurred. The admin workflows will only access new Raimei data after the reviewed Rules are published and the branch is released; do not treat the UI code as already operational.
- The existing-project Admin SDK script is now optional normalization only. An enabled legacy `light_admins/{uid}` account is accepted directly by both the new Rules helper and the management adapter; creating `system_admins/{uid}` is not mandatory for existing admin-site use. The script has not been run.
- PR #4 remains Draft/open/unmerged. Use the branch head/CI status as live truth, not older historical counts or previous work-log notes.
