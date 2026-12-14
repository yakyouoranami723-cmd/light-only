RAIMEI fresh Firebase / app checks (2026-12-14 JST)

Current branch:
- raimei/app-rebuild-2026-12-14
- Draft PR #4: https://github.com/yakyouoranami723-cmd/light-only/pull/4

Latest successful GitHub Actions:
- App tests: 55 passed, 0 failed.
- App JavaScript syntax / DOM / PWA shell checks: passed.
- Firestore Rules Emulator: 39 passed, 0 failed.
- AI Gateway tests: 8 passed, 0 failed.

Runs:
- App: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49276061092
- Firestore Rules: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49276061024
- Gateway: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49276061025

App test coverage includes:
- Validation, conversation schema, DOM IDs, workspace access policy, PWA manifest and service-worker shell cache.
- Personal backup encryption/decryption, wrong-passphrase rejection, UID/scope validation, duplicate matching and encrypted Vault chunk integrity. Backup includes personal memories and conversation history only.
- Local PDF metadata, IndexedDB device-only record boundaries, PDF.js page inspection without text extraction, Canvas rendering/page-size limit and invalid-page rejection.
- Band, event, equipment, trouble schemas and Nightfall/Daybreak parser.

Firestore Rules Emulator coverage includes:
- UID owner-only personal profile/conversation/memory access.
- Client cannot write assistant-role messages; archived conversation cannot receive new messages.
- Personal memory create/read/update/delete ownership boundaries.
- Legacy text-only PDF Firestore document/chunk paths are denied for both personal and band scopes. PDF original binaries/pages are not written to Firestore.
- Owner-only encrypted backup vault and read-only restored conversation archives.
- Club/band knowledge, events, announcements and timetables are append-only where designed.
- Band formation approval, initial master vote, join approval/resubmission and manager boundaries.
- Equipment, two-axis trouble statuses with paired immutable audit events, personal notifications with monotonic read/completed flags.

Gateway tests:
- Firebase token signature/audience checks, Bearer parsing, CORS, payload limits and fail-closed AI_DISABLED behavior.

Current PDF policy:
- The old PDF.js text extraction + Firestore chunk implementation was retired because it discarded diagrams, tables, wiring diagrams, photos and layout.
- Personal PDF: original Blob is stored only in this browser's IndexedDB. PDF.js 3.4.120 renders the original pages to Canvas on demand; only the displayed page is rasterized. It does not reduce the source document to extracted text.
- Limits: 20MB/file, 100 pages/document, 100 documents per UID in this browser; each page raster is capped at approximately 4.2 million pixels.
- Original PDF is not uploaded to Firebase or sent to any AI. No cross-device sync. Browser site-data removal/storage eviction can delete local copies; persistence permission may be denied by the browser.
- PDF originals are not included in the current encrypted personal backup.
- Band PDF sharing is disabled until a visual-preserving storage location and suitable policy-compliant processing method are established.
- Automatic AI interpretation of diagrams/tables is not implemented. No text-only or guessed visual summary is substituted.

Important AI restrictions:
- AI Gateway is intentionally fail-closed and returns AI_DISABLED; no provider call is made.
- Gemini API terms require users to be 18+ and disallow integration into applications likely to be accessed by under-18s, so Gemini API is not used for RAIMEI.
- No external provider is enabled until age eligibility, provider terms, data handling and costs are established.

Important infrastructure limitations:
- Tests run in Node and Firestore Emulator/demo project. They do not validate real Firebase credentials, project deployment, real user accounts, iPhone Safari Home Screen installation, or Cloudflare production deployment.
- PWA shell caches static assets and allowlisted CDN JavaScript after controlled requests. Firestore/Auth data APIs remain online-only.
- Firebase Storage requires Blaze; R2 free monthly usage has payment method/billing setup conditions. Neither has been enabled or assumed free.
- Old Firebase light-65413, deployed main, and Pages production remain untouched.

Still pending:
- Create a new Firebase Project, configure Auth/Firestore/Authorized Domains, run bootstrap and initial-club scripts on that new empty project.
- Deploy Firestore Rules/Indexes after project ID verification.
- Trusted server features, permitted AI provider/privacy/cost policy, photo/camera, voice, VRM/3D, full audit/admin, notification generation, scheduled backup and restore audit.
- iPhone Safari acceptance tests, including IndexedDB quota/persistence, PDF page rendering, PBKDF2 performance and local file flows.
