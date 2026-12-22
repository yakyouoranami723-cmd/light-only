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
