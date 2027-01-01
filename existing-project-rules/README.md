# Existing Firebase compatibility (light-65413)

This is the active Rules compatibility layer for the existing Firebase project. It is not a replacement for the published Rules and is not publishable by itself.

## Safety boundary

- Keep the existing Firebase project ID `light-65413` and existing Spark plan.
- Do not create a new Firebase project for Raimei.
- Never publish `fresh-firebase/firestore.rules` to `light-65413`.
- Never publish `firestore.rules.overlay` by itself.
- The user's currently published Rules are a private input. Do not commit them, a test copy of them, or the composed full document to this public repository.
- Existing `light_*` rules and data remain intact. The overlay adds UID-first `users/{uid}` and `clubs/{clubId}` paths and explicitly does not translate legacy band memberships into club memberships.
- No script in this folder deploys or publishes Firestore Rules.
- PR #4 remains Draft and must not be merged automatically.

## Files

- `firestore.rules.overlay`: additive Raimei Rules. It contains the legacy `light_admins/{uid}` role bridge, personal account/memory, club, band, equipment, trouble, knowledge, history and audit policies.
- `compose.mjs`: validates a private base Rules document and inserts the overlay before its single final legacy catch-all. It never deletes the old rules or writes to Firebase.
- `tests/fixtures/light-legacy-baseline.rules`: a deliberately simplified synthetic legacy Rules fixture used by public CI. This is not the user's current deployed Rules.
- `fresh-firebase/tests/existing-project-compatibility.test.mjs`: emulator regression suite for the overlay against the synthetic fixture by default; it can use a private exact source when explicitly configured.
- `private-rules-input.mjs` and the private Emulator runner: fail closed if no explicit private source is given, and reject the known stale November sources using the recorded 2026-12-22 size/line metadata.

## Verification meaning

Public CI exercises the overlay against the synthetic fixture. This catches regressions in additive policy behavior but does **not** prove compatibility with the current deployed `light-65413` Rules.

The exact 2026-12-22 Console export previously recorded was 60,907 bytes / 1,122 lines. That metadata is a guard against accidentally substituting old November drafts, not proof that the Rules have not changed since then. Before the final paste, export the *currently published* Rules again and confirm the source identity with the user. If its metadata differs, stop and re-audit the base rather than weakening the guard.

## Final Rules handoff

When the exact current base is available and passes the private local Emulator run:

1. Save a private backup of the current Rules from Firebase Console.
2. Generate one complete replacement Rules document locally from that exact base plus this overlay.
3. Check that all original `light_*` match blocks are unchanged and the old catch-all remains last.
4. Give the user the single complete document and a diff summary.
5. The user publishes only after personally reviewing and deciding to do so.

Until then, no Rules are ready to paste or publish. Never substitute the synthetic fixture for the private base.
