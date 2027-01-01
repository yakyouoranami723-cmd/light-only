# Raimei Firebase

The **single canonical Firebase configuration** for the existing project `light-65413` (Spark).

- `firestore.rules`: the complete replacement Rules source; there is no overlay.
- `schema/manifest.json`: collection and permission inventory.
- `tests/firestore.rules.test.mjs`: Emulator security tests.
- `scripts/`: non-destructive setup/provisioning scripts.

Existing Auth accounts and Firestore documents are not migrated, overwritten or deleted. The new Rules deny Raimei client access to legacy `light_*` data except a read-only self-get of `light_admins/{uid}`. Publishing Rules changes access, not stored documents.

Read [README_SETUP_JA.md](./README_SETUP_JA.md) before any Console operation.

## Verify

Node.js 24.12+:

```sh
npm install --no-audit --no-fund
npm run check:setup
npm run test:emulator
```

CI runs only the Emulator tests. It never publishes Rules or writes to the live Firebase project.
