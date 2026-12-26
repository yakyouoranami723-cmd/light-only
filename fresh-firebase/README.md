# Raimei Fresh Firebase Foundation

Clean Firebase project only. No legacy migration. See [README_SETUP_JA.md](./README_SETUP_JA.md).


## 既存Project向け Admin SDK provision

`light-65413` のRaimei管理は既存 `admin.html` の管理者ログイン（`light_admins/{uid}.enabled == true`）を使用する。先生用Authアカウント・プロフィール・membershipは不要。既存Project向けAdmin SDKスクリプトは任意の正規化のみで、管理サイト利用の前提ではない。新規Firebase専用の `bootstrap` / `create:club` は既存Project IDを拒否するため流用しない。Raimeiの実運用・部内試用・iPhone実機受入テストは一度も実施していない。


## 2026-12-23 final correction — administrator site, role split, and actual pilot status

This entry supersedes earlier statements in this file that treated every enabled legacy administrator as System Admin, assumed a teacher account/profile/membership already existed, or described the admin-site integration as join-approval-only.

- User reconfirmed: Raimei has **never been used in real operation and has never been piloted/trialed** in the school or light-music club. iPhone physical-device acceptance testing has also never been performed. CI/unit/emulator checks are development verification only.
- No teacher Firebase Auth account exists by assumption and none was created. Do not ask for a teacher UID or create an account merely for initial setup. Use the existing root `admin.html` management site.
- Legacy `light_admins/{uid}` roles are distinct: role missing (legacy developer) / `developer` / `system_admin` = System Admin; enabled `teacher` = club-operations manager only; disabled or unrecognized role = denied. An explicit teacher role overrides any conflicting stale `system_admins/{uid}` grant.
- Teacher access is limited to club operations. The existing admin site has 16 developer/System Admin panels hidden from teachers and 2 club-manager panels visible to teachers. Teacher login skips all old private-data, personal-memory, AI/provider, and technical-settings loads. The two new panels connect already-approved product flows: club applications/roster; band formation and join applications; equipment register/status/correction review; trouble records/status/history; band knowledge and activity log; club knowledge and announcements; read-only timetable mirror.
- The existing data validators, append-only provenance, audit updates, and atomic approval transactions are reused; no new voting or automatic first-bandmaster selection was introduced. New bands keep `masterUid: null` and `masterElectionStatus: "pending_policy"`. Band join stays subject to the existing unresolved bandmaster policy.
- Teacher is not a System Admin. The Rules overlay, synthetic legacy fixture, admin-site adapter and optional provisioning script now preserve that separation. The optional Admin SDK normalizer rejects teacher grants and is not required for using the existing admin website.
- Latest checked branch HEAD: `3fe683b25b75cbb23b0f75d4542258c838cf4447`. CI on that exact commit: App **127/127 PASS** (including syntax checks); AI Gateway **28/28 PASS**; Firestore Rules Emulator **80/80 PASS**.
- The 80 Rules tests run against the synthetic legacy fixture plus the new overlay. They are **not** a test of the user's exact private, currently deployed Firestore Rules source. The exact latest Rules file is still required for a source-preserving composition, legacy privacy review, and Emulator validation before release. This is a blocker for release, not a request for any account detail.
- No Firestore Rules deployment, Firebase Auth or document write, Cloudflare Worker deployment, AI activation, Pages deployment, PR merge, live operation or club trial occurred. PR #4 remains Draft/open/unmerged. No changes have been made to live Firebase data/configuration.


## 2026-12-24 current branch addendum
- Personal-memory suppression uses an owner-only event collection plus a transactionally maintained active pointer per memory. Both are content-free, owner-only and non-deletable; the event history is included in personal backup envelope v3.
- Personal-memory physical deletion is denied by default. The student-facing delete operation has been removed pending an authorized audited workflow.
- Personal memory create/list/backup/restore share a 500-record client-side limit; it is not server-enforced.
- The current code-bearing PR CI commit is `620f384fdd8d86eb2078870d251814ef85c12e73`: App 165/165, Firestore Rules 101/101 and Gateway 51/51 passed. Rules CI uses the synthetic baseline and overlay, not the exact private production Rules source.
- These source-level tests do not constitute a release. Exact private Rules Emulator verification, App Check and Firebase configuration review, Cloudflare Worker secrets/deployment, privacy/school approvals, and iPhone acceptance testing are still outstanding.
