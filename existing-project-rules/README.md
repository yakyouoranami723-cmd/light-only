# Existing light-65413 Rules compatibility work

This directory contains an **additive Rules overlay**, a local composer, and the regression-test fixture for preserving the existing Light OS collections while introducing the Raimei UID-first paths.

## Safety boundary

- Never deploy `fresh-firebase/firestore.rules` to the existing `light-65413` project.
- Never replace the current published Rules with the overlay by itself.
- Keep the published `light-*` matches, helpers, and final catch-all deny intact.
- The overlay must be inserted inside the existing `match /databases/{database}/documents` block. The composer does this without rewriting the old text.
- The complete Rules text copied from Firebase Console is a private local test input. Do not commit it, upload it to GitHub, or put credentials/user data in it.
- No script in this directory deploys or publishes Rules. It only composes source text.

## Files

- `firestore.rules.overlay`: additive `system_*`, `users`, and `clubs` rules. It has unique `raimei*` helper names and bridges enabled legacy administrators using the existing `isAdmin()` helper.
- `compose.mjs`: validates expected markers and inserts the overlay before the documents block's closing brace, after the legacy catch-all.
- `tests/fixtures/light-legacy-baseline.rules`: synthetic baseline used by CI. It is not a copy of the user's full published Rules.
- `fresh-firebase/tests/existing-project-compatibility.test.mjs`: positive and negative emulator tests. CI uses the synthetic baseline; a local run can instead load the exact Rules text from a file path outside the repository.

## Verify against the exact currently published Rules

On the development machine, save the full text copied from Firebase Console to a private file outside the cloned repository, for example:

```text
~/light-65413-current.rules
```

Then from the repository root, install the test dependencies once and run the emulator suite:

```sh
cd fresh-firebase
npm install --no-audit --no-fund
RAIMEI_LEGACY_RULES_PATH="$HOME/light-65413-current.rules" npm run test:emulator
```

The test harness composes that private source with `existing-project-rules/firestore.rules.overlay` and supplies the combined source to the **local Firestore Emulator**. It does not connect to or modify the real Firebase project.

The test input is checked for the expected legacy helper and match declarations before composition. A mismatch stops the run instead of guessing where rules should be inserted.

To use only the synthetic CI fixture, run:

```sh
npm run test:emulator
```

## What the regression suite covers

- Legacy `light_users` / `light_memories` owner access remains unchanged.
- Legacy shared club/band scope and band membership do not become new Raimei club membership.
- Enabled legacy `light_admins` grants are recognized by new admin rules; disabled grants are not.
- New user profiles, conversations, user messages, memories, and club/band knowledge enforce owner/member boundaries.
- Client-created assistant messages and self-approved club membership are denied.
- Club manager approval and member provisioning work only through the approved path.

The CI fixture is intentionally synthetic. Only a local run with `RAIMEI_LEGACY_RULES_PATH` validates the exact current Rules text supplied by the user.
