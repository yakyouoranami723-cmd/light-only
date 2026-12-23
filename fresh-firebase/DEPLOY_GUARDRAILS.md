# Deployment guardrails

1. Never select `light-65413`.
2. New Firebase project only.
3. Deploy Firestore rules/indexes only. This package has no Firebase Hosting, Functions, Storage, or Auth deployment configuration.
4. Run Emulator tests before deploy.
5. Verify the active Project ID immediately before `firebase deploy`.
6. The bootstrap script writes only four initial documents and refuses any non-empty database.
7. The initial club script creates a new club only when its target ID does not exist.
8. Client-side writes can never create or modify `system_admins`.
9. No legacy import, migration, purge, or delete scripts are included.
