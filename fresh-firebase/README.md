# Raimei Firebase — Clean Start

This directory is the single active Firebase foundation for Raimei.

- Create a **new, empty Firebase project** dedicated to Raimei.
- Do not connect this app to the previous `light-65413` project.
- Do not import, migrate, restore or delete previous Light OS users, records, conversations, memories, photos, bands or history.
- The old Firebase project is left untouched. It is not part of this app.
- `firestore.rules` is the complete Firestore Rules file to copy into the new project's Rules editor.
- `firestore.indexes.json`, `firebase.json`, `schema/manifest.json`, `scripts/` and `tests/` are the corresponding setup/test files.

Read [the Japanese setup guide](./README_SETUP_JA.md) before creating the Firebase project or setting the app config.

## Verify the Rules

Requires Node.js 24 or newer.

```sh
npm install --no-audit --no-fund
npm run check:setup
npm run test:emulator
```

Tests use the local/demo Firestore Emulator only. They do not write to any live Firebase project.

## Important gates

- The bootstrap script refuses the previous `light-65413` project and refuses to modify a non-empty Firestore database.
- The initial bootstrap creates a System Admin grant only. It does not create a teacher account or teacher membership.
- The initial club script creates the club root only, with band formation closed by default.
- The System Admin can grant `teacher` / `club_admin` using `npm run grant:club-manager` after the target person creates their own Auth account. The script does not create Auth users or personal profiles; conflicts are not overwritten.
- AI activation remains disabled by default. The approved model setting is `@cf/google/gemma-4-26b-a4b-it`; this repository does not deploy a Worker or activate live AI.
- No Firebase Rules deployment is performed by this repository workflow.
