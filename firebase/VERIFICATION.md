# Firestore Rules 検証記録

## Latest canonical CI

- Commit: `fefc9dda4eba9691363816bb264b6ea1c9e866c4`
- GitHub Actions: [run 53096950044](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/53096950044)
- Setup script syntax checks: **PASS**
- Firestore Emulator: **66 passed / 0 failed**
  - Canonical Rules tests: 59
  - Existing-project setup policy tests: 4
  - Club manager grant policy tests: 3
- Emulator uses `demo-raimei-firestore-rules` and synthetic data only.

## Confirmed coverage

- Legacy `light_admins/{uid}` self-get only; no list, other-user read, or client write.
- Legacy System Admin roles (role missing / `system_admin` / `developer`) and Teacher roles are separate.
- Disabled/unknown legacy roles do not gain club manager rights.
- Unapproved accounts cannot create AI conversations or user messages.
- Before approval, owners can still read their conversation history and memories and create encrypted backup records/chunks.
- Active membership allows the conversation/message path.
- Legacy Light OS data does not confer new Raimei membership and remains unreadable by new client rules.

## Limitations

This is Emulator coverage, not live Firebase connection or production Rules publication. It does not validate live documents, Cloudflare deployment, real Gemma inference, Pages deployment or iPhone acceptance.
