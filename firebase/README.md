# Raimei Firebase — existing project

This is the **single canonical Firebase source folder** for Raimei. It targets the existing Firebase project `light-65413` on the Spark plan.

- `firestore.rules` is the complete replacement Rules document, not an overlay.
- Existing Auth users/UIDs, old Firestore documents and Storage objects remain in place; no migration or deletion is performed.
- Legacy Light OS data is not part of new Raimei membership. The only legacy client-side read retained is a signed-in user's own `light_admins/{uid}` role record.
- The Japanese setup guide explains manual Rules replacement, rollback backup, Emulator verification and the create-only setup helper.
- No script in this folder publishes Rules or writes to production automatically.

## Verify

Requires Node.js 24.12 or newer.

```sh
npm install --no-audit --no-fund
npm run check
npm run test:emulator
```

The Emulator uses demo project `demo-raimei-firestore-rules`; it does not connect to the live Firebase project.

## Guardrails

- Do not create a replacement Firebase project; keep `light-65413`.
- Setup helper is dry-run by default and only creates missing `system/config`, `system/schema` and `clubs/light-music-club`. It never updates/deletes existing documents, creates Auth users, or creates memberships.
- Optional manager grant script requires an existing System Admin and an existing target Auth user; it never creates either account.
- AI remains disabled until separate provider, school, privacy and device acceptance gates are met.
