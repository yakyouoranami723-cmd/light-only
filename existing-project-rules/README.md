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
