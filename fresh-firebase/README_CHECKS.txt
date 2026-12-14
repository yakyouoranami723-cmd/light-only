RAIMEI fresh Firebase / app checks (2026-12-14 JST)

Current branch:
- raimei/app-rebuild-2026-12-14
- Draft PR #4: https://github.com/yakyouoranami723-cmd/light-only/pull/4

Latest successful GitHub Actions at commit 752695acbd3a1e9ed13a36574e2c4329c11026b3:
- App unit / schema / markup / access-policy / PDF / PWA tests: 41 passed, 0 failed.
- App JavaScript syntax checks: passed (including src modules and sw.js).
- Firestore Rules Emulator: 41 passed, 0 failed.
- AI Gateway tests: 8 passed, 0 failed.

Runs:
- App: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49250259834
- Firestore Rules: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49250259905
- Gateway: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49250259705

Coverage includes:
- UID owner-only personal profile/conversation/memory/PDF access.
- User cannot write assistant-role messages; archived conversation cannot receive new messages.
- Personal memory and PDF parent/chunk deletion is owner-only.
- Club/band knowledge, events, announcements, timetables are append-only where designed.
- Band formation approval, initial master vote, join approval/resubmission and manager boundaries.
- Equipment, two-axis trouble statuses, personal notifications with monotonic read/completed flags.
- PWA manifest, service worker syntax, duplicate/missing DOM IDs and coverage of all app source files in shell cache.

Important limitations:
- Tests run in Node and the Firestore Emulator/demo project. They do not validate real Firebase credentials, actual Firebase project deployment, real user accounts, iPhone Safari Home Screen installation, or Cloudflare production deployment.
- The AI Gateway is a fail-closed skeleton and deliberately returns AI_DISABLED; no provider call is made.
- The app shell caches static assets and allowlisted CDN JavaScript after controlled requests. Firestore/auth data APIs remain online-only.
- PDF processing extracts text locally in the browser. Original PDF binaries are not uploaded; OCR for scanned-image PDFs is not implemented.

Still pending:
- Create a new Firebase Project, configure Auth/Firestore/Authorized Domains, run bootstrap and initial-club scripts on that new empty project.
- Deploy Firestore Rules/Indexes after project ID verification.
- Implement and audit trusted server features, AI provider/privacy/cost policies, photo/voice/VRM, audit/admin, backups and restore.
- Perform iPhone Safari acceptance tests.
- Old Firebase light-65413, deployed main, and Pages production remain untouched.
