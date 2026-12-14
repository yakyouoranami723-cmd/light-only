RAIMEI fresh Firebase / app checks (2026-12-14 JST)

Current branch:
- raimei/app-rebuild-2026-12-14
- Draft PR #4: https://github.com/yakyouoranami723-cmd/light-only/pull/4

Latest successful GitHub Actions at the current verified code:
- App tests: 52 passed, 0 failed.
- App JavaScript syntax / DOM / PWA shell checks: passed.
- Firestore Rules Emulator: 43 passed, 0 failed.
- AI Gateway tests: 8 passed, 0 failed.

Runs:
- App: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49254258960
- Firestore Rules: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49254258932
- Gateway: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49254258927

App test coverage includes:
- Validation, conversation schema, DOM IDs, workspace access policy, PWA manifest and service-worker shell cache.
- Personal backup encryption/decryption, wrong-passphrase rejection, scope/UID validation, duplicate matching, Vault chunk boundaries and integrity.
- PDF metadata/chunk validation, band/event/equipment/trouble schemas, operational Nightfall/Daybreak parser.

Firestore Rules Emulator coverage includes:
- UID owner-only personal profile/conversation/memory/PDF access.
- User cannot write assistant-role messages; archived conversation cannot receive new messages.
- Personal memory and PDF parent/chunk deletion is owner-only.
- Owner-only encrypted backup vault and read-only restored conversation archives.
- Club/band knowledge, events, announcements, timetables are append-only where designed.
- Band formation approval, initial master vote, join approval/resubmission and manager boundaries.
- Equipment, two-axis trouble statuses with paired immutable audit events, personal notifications with monotonic read/completed flags.

Gateway tests:
- Firebase token signature/audience checks, Bearer parsing, CORS, payload limits and fail-closed AI_DISABLED behavior.

Important limitations:
- Tests run in Node and Firestore Emulator/demo project. They do not validate real Firebase credentials, project deployment, real user accounts, iPhone Safari Home Screen installation, or Cloudflare production deployment.
- The AI Gateway deliberately returns AI_DISABLED; no provider call is made.
- PWA shell caches static assets and allowlisted CDN JavaScript after controlled requests. Firestore/Auth data APIs remain online-only.
- PDF processing extracts text locally in the browser. Original PDF binaries are not uploaded; OCR for scanned-image PDFs is not implemented.
- Encrypted personal backup uses Web Crypto PBKDF2-SHA-256 (600,000 iterations) and AES-256-GCM. Passphrase is 16-128 characters and is never stored. Only personal memory, PDF extracted text and conversation history are included; profile/membership/shared data are excluded. Vault stores ciphertext only, but metadata such as time/size/cipher/chunk count remains visible.
- Restored conversations are read-only archives, not live chat sessions.

Still pending:
- Create a new Firebase Project, configure Auth/Firestore/Authorized Domains, run bootstrap and initial-club scripts on that new empty project.
- Deploy Firestore Rules/Indexes after project ID verification.
- Implement and audit trusted server features, AI provider/privacy/cost policies, photo/voice/VRM, full audit/admin, notification generation and scheduled backup operations.
- Perform iPhone Safari acceptance tests, including PBKDF2 performance and local file flows.
- Old Firebase light-65413, deployed main, and Pages production remain untouched.
