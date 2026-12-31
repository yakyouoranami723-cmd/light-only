# RAIMEI current work log

This rolling file is the canonical quick entry point for the latest checkpoints. Each significant development milestone is appended or refreshed here. The dated archive for this session is `RAIMEI_WORK_LOG_20261223.md`.

# ライメイ作業ログ — 2026-12-23

## 今回の目的
前回から開発を再開し、GitHub上の実状態を再確認したうえで、Firestore Rulesの機材修正提案フローを追加検証し、未完了・判断待ちを整理する。進行状況は「実状態確認 → 差分確認 → テスト追加 → CI確認 → 記録更新」の小工程で管理する。

## 実施記録

### 1. 開発状態の再確認
- Repository: `yakyouoranami723-cmd/light-only`
- Branch: `raimei/app-rebuild-2026-12-14`
- PR #4: Draft / open / unmerged を確認。マージしていない。
- 再開時のコードHEAD: `23aa31bd18ad3ac2a1130320518dea7f27e2bc30`
- 同HEADのCI: App 95/95、Gateway 28/28、Firestore Rules 57/57 success。
- その時点で実行中の最新CIはなかった。ChatGPTの作業表示が一晩更新されなかった件は、GitHub側CIが実行中だったことを示していなかった。

### 2. 非公開Firestore Rulesの再合成・静的検査
- ユーザー提供Rules原文（公開repo外に保管）と、最新CI artifactから取得したadditive overlayを使い、ローカルで合成し直した。
- 生成ファイル名: `RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-23_LATEST.rules`
- サイズ: 68,463 bytes（1,170 lines）
- SHA-256: `b3ad38aad6c6c54d21ac2378574d8baa736b989741286b7b8bafe6e6dba8fdb0`
- 静的検査: 挿入点以外の既存Rules原文をbyte-for-byte保持、旧 `light_*` match 26個維持、wrapper/documents match/catch-all各1、delimiter balance、catch-all直前への挿入、timetable write拒否、band vote path不在を確認。
- 原文と合成Rulesはpublic repoへcommitしていない。

### 3. 実Rules Emulatorの実行環境確認
- このセッションのNode.jsは22.16。repoの `fresh-firebase/package.json` はNode >=24.12を要求。
- Firebase CLIは未導入。npm package取得はDNS `EAI_AGAIN` で失敗。
- よって、ユーザー提供の実Rules原文 + overlayをEmulatorで実行できていない。synthetic fixture CIの成功を、実Rulesの検証済みとは扱わない。

### 4. 機材修正提案フローの権限レビュー・テスト追加
- UI上の管理可能判定（バンマス / 部活管理者）とRulesの管理判定は、現行コード上は対応していることを確認。
- 提案の承認はproposal更新とequipment更新を同一transaction内で実行。Rulesは承認時に同一equipmentへの対応更新と提案値一致を要求。却下は機材更新を要求しない。
- Commit `a8fd0690dde8895d107ef8732be6b27f690e107a`: 次の3テストを追加。
  1. outsiderの提案閲覧拒否、一般メンバーのupdate/delete拒否
  2. 対応する機材更新なしの承認と、提案値と異なる機材更新の拒否。機材更新なしの却下は許可
  3. teacherによる複数フィールドのatomic承認
- CI run `51216158044`: 60/60 pass。

### 5. 追加の境界テスト
- Commit `7fae7f8339b956802a5d197fbf9f730d38dc6997`: 次の2テストを追加。
  1. 部活在籍者でも当該バンドにactive membershipがなければ提案できない
  2. 存在しないequipment ID、無効な状態値、許可外フィールド、承認済みstatusを偽装した提案作成を拒否
- CI run `51216751822`: **62/62 pass、fail 0**。5本の追加テストすべてPASSをログで確認。

### 6. ドキュメント・PR説明の更新
- `RAIMEI_DECISION_LEDGER_20261222.md`
- `RAIMEI_CURRENT_IMPLEMENTATION_20261221.md`
- `RAIMEI_FIRESTORE_RULES_REVIEW_20261222.md`
- `existing-project-rules/README.md`
- PR #4本文を現在の実装/検証/未決定事項に合わせて更新。Draft/open/unmergedを維持。
- 2026-12-23現在の作業ログファイルを追加。

## 現在の検証区分
- App: 95/95 pass（run 51047337666、HEAD `23aa31b`）。
- Gateway: 28/28 pass（run 51047337800、同HEAD）。
- Firestore Rules: 62/62 pass（run 51216751822、HEAD `7fae7f8`）。
- App/Gateway関連コードはこの再開作業で変更していないため、App/Gatewayは再実行していない。
- Firestore 62件はCIのsynthetic legacy fixture + additive overlayでの結果。ユーザー提供の実Rules原文を使ったEmulator結果ではない。

## 仕様判断待ち
1. **部活承認前のAI会話を許可するか。** 現状は承認前でも個人ワークスペースの記憶/PDF/バックアップ/会話管理を利用できる。一方、新規会話を開くと入力欄が有効になり、送信時にGatewayのactive club membership gateで拒否される。AI会話を承認前から利用できるようGatewayの認可をowner-onlyへ変えるか、AI会話UIを承認後までロックするか、ユーザー判断が必要。現時点ではどちらにも変更していない。
2. **初代バンマスの選出/任命方法。** 選出権限、投票方式、承認者など未決定。現在 `pending_policy` で停止中。
3. バンド結成申請を誰が起案できるかは暫定。

## 未完了の安全ゲート
- exact private Rules + current overlayをFirestore Emulatorで実行すること。
- 初期system admin / teacherを信頼できるAdmin SDK経路でprovisionすること。
- Cloudflare/Gemma provider terms、未成年者向け条件、学校承認、外部送信と保持期間、費用・乱用対策。
- 実Firebase統合テストとiPhone Safari/PWA受入テスト。
- 上記が完了するまで、Firebase Rules/データ/config変更、Worker deploy、AI有効化、Pages deploy、PR mergeは禁止。

## 次回の再開位置
1. PR #4の最新HEADと最後のRules CIを再確認。
2. AI会話の承認前アクセス方針をユーザーに確認。
3. exact private Rules Emulatorの実行環境を安全に確保できる方法を検討。ユーザーに手作業を要求する前に、利用可能な実行環境を探す。
4. 初代バンマス制度は別の仕様決定として扱い、過去の投票案を復活させない。


## 2026-12-23 continuation — user-selected pre-approval AI chat lock

### Product decision
- User selected policy B: **AI conversations with Light/Oto become available only after active club membership is approved.**
- This is a current confirmed direction, superseding the previously undecided branch in this matter. If the user later explicitly revises it, update this decision.
- This is unrelated to the separate future physical Light Driver / Denkyaku-inspired terminal concept. "Personal AI" here referred only to personal chat access scope; no hardware or standalone-persona architecture change is implied.
- Light and Oto remain provisional names. No naming decision was made.

### Implemented (awaiting App CI at this checkpoint)
- Added `canUseAiChat({ membershipStatus })` to `raimei-app/src/access-policy.js`; only `active` membership returns true.
- Added `hasActiveClubMembership` state and a shared `setChatEnabled()` gate in `raimei-app/src/app.js`.
- Pre-approval: disable new-conversation button, message composer/submit, and AI reply retry; prevent the event handlers from creating a conversation, sending a message, or retrying a reply even if triggered programmatically.
- Existing personal conversation history remains readable; no bulk deletion or migration. Personal PDFs, memories, and backup areas remain as before.
- Added a visible notice explaining that AI chat requires club approval and that personal records remain available beforehand.
- Incremented Service Worker cache from `raimei-shell-v10` to `raimei-shell-v11` so installed PWA clients can fetch the updated shell.
- Added access-policy and app-markup tests for the new boundary.
- Latest commit at this checkpoint: `d299c8b59c744cfa44f90f8b1862aeaae72ad9b7`.
- App CI run `51219474938` was queued when this checkpoint was written; final result must be appended after reading the test log/results.


### Follow-up fix discovered by App CI
- First App CI run `51219474938` failed at the new read-only-history assertion: the resume path still queued an unfinished user message for an AI retry even while club membership was inactive.
- Corrected `raimei-app/src/app.js` so recovery of a pending AI reply also requires `hasActiveClubMembership`. Before approval, existing conversation history can still open, but an unfinished message is not queued for AI retry.
- Fix commit: `284c9dff6c6566471dbb0bce17dba1eaa523d478`.
- Retry App CI run `51219608356` was in progress at this checkpoint. Append its final test count and syntax-check result after completion.


### Final App CI result — membership-gated AI chat
- Retry App CI run `51219608356`: **98 tests, 98 pass, 0 fail**; `npm run check` also passed.
- Fixed code commit: `284c9dff6c6566471dbb0bce17dba1eaa523d478`.
- The earlier run `51219474938` failed one new assertion because pending-reply recovery did not yet check active membership. The code was corrected to require active membership before queueing an AI retry. The retry CI passed.
- Final behavior: pre-approval users can read existing personal conversation history and use personal PDF/memory/backup areas, but cannot create new AI chats, send, or retry AI replies. Active membership re-enables chat.
- Service Worker cache bumped to v11.
- Gateway code and Firestore Rules were not changed by this decision; their latest previously verified results remain Gateway 28/28 and synthetic-fixture Rules 62/62. Exact private Rules Emulator remains unverified.


## 2026-12-23 continuation — dashboard status audit and correction

### User decision carried forward
- The user selected policy B: Light/Oto AI conversations require approved active club membership. Before approval, personal PDFs, memories, backups, and existing conversation-history viewing remain available; creating new AI conversations, sending, and retrying AI replies remain locked.
- This does not imply a physical Light Driver / Denkyaku-inspired device or a separate AI identity architecture. Light/Oto remain provisional names.

### Feature inventory / UI audit
- Reviewed `LEGACY_FEATURE_INVENTORY.md`, the current app shell, and actual app module imports.
- Found stale dashboard labels: AI chat, knowledge, equipment, trouble, band management, and archive features were incorrectly shown as planned/in-migrated even though foundation implementations existed.
- Removed the outdated first-bandmaster voting claim from the club screen. The screen now says the first-master policy is undecided; new bandmaster assignment/new joins for bands still waiting on that policy are paused, while join reviews in bands with an existing master remain available.
- Replaced stale “順次移植” placeholders with precise remaining gaps: photo/camera, club-wide timeline, Google Sheets automatic sync, voice input/output, and 3D avatar.
- The timetable copy now distinguishes the read-only Firestore mirror from the still-unimplemented Google Sheets auto-sync.
- This was a documentation/UI truthfulness correction only. No feature or new workflow was added.

### App test/CI
- Updated `raimei-app/index.html` to show the current state of implemented modules.
- Added a regression test in `raimei-app/tests/app-markup.test.mjs` to reject obsolete migration labels and the superseded band-vote description.
- Initial CI run `51223586498` caught a syntax error in the new test's regular-expression literal; no product-code/test assertion failure was reached in that run.
- Corrected the regex without weakening the assertion.
- Final App CI run `51223696919`, code/test commit `b18004135156c30cd206153f34e9d0e26af9bd4d`: **99/99 pass, 0 fail**; `npm run check` also passed.
- Exact final count confirmed from the workflow's uploaded test log.

### Current state / unchanged gates
- Service Worker shell remains v11; this pass changed the HTML and test only, so no cache-version bump was needed.
- Gateway remains 28/28 pass at the previous verified code; this pass did not change Gateway code.
- Firestore Rules remain 62/62 pass against the synthetic legacy fixture + overlay; the exact private Rules source is still not Emulator-verified.
- PR #4 remains Draft/open/unmerged. No Firebase Console/Rules/data changes, Worker deploy, AI enablement, Pages deploy, or production merge occurred.


## 2026-12-23 final continuation — approval refresh note and bootstrap blocker

- Added a visible note that after a teacher approves club membership, the user should reload the app to refresh membership status and unlock Light/Oto AI chat. This reflects current behavior: membership state is fetched when the signed-in app session is initialized; no live membership listener or periodic polling is implemented.
- Added a markup assertion for that note. App CI run `51224176691`, commit `1aa991989547811d5efa2ab0419333733f596d4b`: workflow success; app test job and `npm run check` both completed successfully. The prior directly inspected log run `51223696919` confirmed **99/99 pass**; this latest run repeated the same 99-test suite after the inventory documentation update and post-approval reload note.
- Re-checked the local runtime for Node 24, Firebase CLI, cached firebase-tools, and a Firestore Emulator JAR. Only Node 22.16 was present; no compatible Node 24 binary, Firebase CLI, cached firebase-tools package, or Emulator JAR was found. Exact private Rules Emulator testing remains blocked in this environment.
- Reviewed the existing Admin SDK scripts. `fresh-firebase/scripts/bootstrap-firestore.mjs` and `create-initial-club.mjs` explicitly block the existing project `light-65413` and are historical new-project-only scripts. **Do not run or adapt them for the existing project.**
- Existing-project initial system_admin / teacher membership still requires a separately reviewed, non-destructive trusted Admin SDK provisioning procedure. No credentials or user/member UIDs were requested or changed.
- PR #4 remains Draft/open/unmerged. No Rules/data/config deployment, Worker deployment, AI activation, Pages deployment, or merge occurred.


## 2026-12-23 continuation — existing-project Admin SDK provisioning prepared

### Existing-project provisioning procedure
- Reviewed existing Rules: legacy admin authority is `light_admins/{uid}.enabled == true`; Admin SDK can create the new `system_admins/{uid}` grant without changing legacy records.
- Added a dedicated, separate procedure for existing `light-65413`: `fresh-firebase/scripts/provision-existing-project-admin.mjs` and pure planner `existing-project-provision-policy.mjs`.
- The script is **dry-run by default**. It requires two exact project-ID confirmations, an existing enabled legacy System Admin (or already-valid System Admin document), enabled Email/Password Auth users for the selected admin and teacher, and an existing teacher-owned profile with display name.
- Only when the explicit `RAIMEI_PROVISION_APPLY=APPLY_NONDESTRUCTIVE_PROVISION` token is set does the script apply a single Firestore transaction. It uses create-only operations for missing `system_admins/{adminUid}`, `clubs/light-music-club` (only if absent), and `clubs/light-music-club/members/{teacherUid}` (only if absent).
- It never updates/deletes existing records, never touches any `light_*` document, never promotes an existing ordinary member to teacher, and aborts if the club is inactive/mismatched or existing membership/role records conflict. A repeated matching provisioning is a no-op.
- The historical `bootstrap-firestore.mjs` and `create-initial-club.mjs` remain new-project-only and still explicitly refuse `light-65413`; do not use them for this task.

### Provisioning policy tests and CI
- Added 10 pure policy tests for create-only planning, idempotence, enabled legacy-admin requirement, exact project confirmation, refusing to promote ordinary members, inactive/mismatched club rejection, existing admin conflict, existing teacher profile requirement, enabled Email/Password Auth requirement, and preserving existing active club data.
- Local Node 22.16 test run on the pure policy module: **10/10 pass**; `node --check` passed for the policy module and Admin SDK script. This does not execute Firebase Admin SDK against the actual project.
- Added `npm run test:provision-policy`, `npm run provision:existing-project`, `npm run test:existing-project:emulator`; Rules CI runs the new policy tests as part of its suite.
- Firestore Rules workflow run `51227539766`: **72/72 total tests pass, 0 fail** (62 Firestore Emulator rules assertions against the synthetic fixture + 10 pure provisioning policy tests). All workflow steps including emulator tests and artifact uploads succeeded.
- The exact private Rules test command is documented: set `RAIMEI_LEGACY_RULES_PATH` to the locally held private Rules file and run `npm run test:existing-project:emulator` under Node.js >=24.12. This composes the exact source with overlay in memory and uses synthetic data; it does not deploy.

### Not executed / next user-side gate
- No real UID was supplied, looked up, or logged. No Firebase Auth user, Firestore document, Rules, configuration, or production service was changed.
- To prepare an actual dry-run, an authorized project owner must choose the existing enabled legacy-admin UID and the initial teacher UID. The teacher account must already be an enabled Email/Password Firebase Auth user with a profile in `users/{uid}`. These may be the same or separate people; do not assume.
- A trusted operator must run the dry-run in an environment with Node.js >=24.12 and Application Default Credentials. Inspect the three planned create paths before using the apply token. UID values need not be pasted into this chat.
- Exact user-provided Rules source + overlay Emulator execution remains uncompleted in this environment (Node 22.16 only, no local Firebase CLI/Emulator JAR, npm DNS failure). The documented command is ready for a compatible local/Cloud Shell environment.
- PR #4 remains Draft/open/unmerged; Firebase/Worker/AI/Pages production actions remain untouched.


### Final post-documentation CI confirmation
- After the setup guide and Rules README were updated, latest Firestore Rules workflow run `51227956972` also completed successfully: **72 tests, 72 pass, 0 fail**. The 72 are 62 Firestore Emulator assertions against the synthetic fixture + overlay and 10 pure Admin SDK provisioning-policy tests.
- The exact private Rules source was still not supplied to this CI run; no production Rules or project data was used.
- Latest PR HEAD at this checkpoint: `3ddfad9752f99c82ae49ba638246fbef2f7b1b5f`; PR #4 remains Draft/open/unmerged.


## 2026-12-23 user correction — no operation or pilot has ever occurred; no teacher account prerequisite

This section supersedes the earlier provisioning notes in this file where they required an already-existing Teacher Auth user, `users/{uid}` profile, or teacher membership.

- User explicitly corrected that Raimei has **never been operated and has never had a school/club pilot or trial**. CI, unit tests, Emulator fixture tests, static checks, and code inspection are development verification only. No iPhone acceptance test has happened.
- Do not assume the teacher has a Firebase Auth account. The teacher has not used Raimei, and an account must not be invented or treated as existing.
- Initial administrative work is handled through the existing administrator website / authorized system-admin identity. Do not create a separate teacher account or teacher membership just to bootstrap management.
- The existing-project Admin SDK provision policy has now been corrected. It only considers the existing authorized Admin Auth identity, its enabled legacy `light_admins/{uid}` grant, the normalized `system_admins/{uid}` document, and the `clubs/light-music-club` root. It no longer asks for or creates a teacher Auth user, profile, or membership.
- The Admin SDK script remains dry-run by default and create-only. It has not been run against Firebase. No UID has been supplied or looked up; no Auth/Firestore write or deployment has occurred.
- Important UI distinction found during review: the repository-root `admin.html` is the existing legacy Light OS administrator site and still targets `light_*` collections. It does not yet query or manage the new `clubs/*` schema. The new Raimei app currently contains the new-schema join-request manager, but its workspace visibility is profile-gated. Do not claim the old site already manages the new schema. This mismatch is a development item to resolve without requiring a teacher account.
- Current PR remains Draft/open/unmerged. Firebase Rules/data/config, Worker, AI, Pages and production services remain untouched.


## 2026-12-23 follow-up — new Raimei membership approvals are now available from the existing admin site

- The legacy root `admin.html` remains the existing management entrypoint. A new, clearly separated card now connects it to the UID-first `clubs/light-music-club/join_requests` queue.
- The new card reuses the existing Email/Password administrator session and does not require a teacher Auth user, a new `users/{uid}` profile, or teacher membership.
- Added `raimei-app/src/admin-site.js` as a dependency-injected manager adapter. It accepts only a matching enabled `system_admins/{uid}` record or an active `teacher/club_admin` membership. The sign-in session for the current root admin site is separately gated by its existing legacy `light_admins` check.
- Approval reuses the same server-side-validated atomic transaction pattern: pending request is read with the target membership; a pre-existing membership stops processing; request review metadata and member creation are written together. Rejection only updates the request. No membership is overwritten or deleted.
- Added seven unit tests for role gating, pending-only listing, atomic approve, existing-membership conflict, rejection, and stale/invalid request rejection; two more markup/syntax tests cover the root admin page wiring.
- The new module is in the app syntax-check list and PWA shell v12. The root admin HTML module script has a dedicated syntax test.
- This does not imply production deployment or trial operation. No real Firebase data is read/written by the new card in this development run, no teacher account was created, and no actual pilot or iPhone acceptance test has occurred.
- The older app-side admin area remains available for member/teacher workflows subject to its current profile/workspace access; the standalone site card currently adds the new-schema join-request workflow only. It is not yet a complete migration of every teacher-facing management function.


## 2026-12-23 latest correction — use the existing administrator site; no teacher account, no prior pilot

This section is the current authority over older notes in this file that described a teacher Auth UID/profile/membership requirement or stated that the admin site only handled join approvals.

- The user explicitly reconfirmed that Raimei has never been operated or trialed in the school/club. No iPhone acceptance test has occurred. Treat all CI/unit/emulator fixture checks only as development verification.
- Do not assume or create a teacher Firebase Auth account for initial setup. The teacher has not used Raimei. The user says the existing administrator site is sufficient for administrative tasks.
- The existing repository-root `admin.html` is now the single standalone administrator entrypoint for the new Raimei `clubs/*` management workflows, while retaining its prior legacy `light_*` management features. It uses the existing enabled legacy `light_admins/{uid}` administrator login. No separate teacher profile or club membership is required.
- The new standalone Admin site exposes these already-existing Raimei flows (not new product capabilities): club membership application review and active member list; band formation application review; band join review; equipment register/status and correction-proposal review; trouble reports, status/history; band knowledge and activity history; club knowledge and announcements; read-only timetable mirror. It uses existing schema validators, current transaction rules, and append-only audit/provenance behavior.
- First bandmaster policy remains undecided: new band creation leaves `masterUid: null` and `masterElectionStatus: "pending_policy"`; no vote, automatic selection, or role promotion was introduced. Band join remains blocked by the current Rules until that policy is resolved.
- Timetable remains read-only; the teacher-managed Google Sheet remains source of truth and there is no automatic sync. Shared PDF remains unavailable because text-only extraction would discard visual information.
- `raimei-app/src/admin-site.js` is dependency-injected and has no browser CDN import, so its manager logic can be unit-tested in Node. The standalone `admin.html` module and key controls are syntax/markup tested. The PWA shell is v16 and includes the module.
- Latest verification for branch HEAD `7543b22cef7211305bce21ccd1dddc0b36c04ce4`: App **123/123 pass** and `npm run check` pass; AI Gateway **28/28 pass**; Firestore Rules **73/73 pass** against the synthetic legacy fixture + overlay. These are CI checks only; the user's exact actual Rules file has not yet been run in Emulator.
- No live Rules deployment, Firebase document/Auth write, Worker deployment, AI enablement, Pages deployment, PR merge, or real-member operation occurred. The admin workflows will only access new Raimei data after the reviewed Rules are published and the branch is released; do not treat the UI code as already operational.
- The existing-project Admin SDK script is now optional normalization only. An enabled legacy `light_admins/{uid}` account is accepted directly by both the new Rules helper and the management adapter; creating `system_admins/{uid}` is not mandatory for existing admin-site use. The script has not been run.
- PR #4 remains Draft/open/unmerged. Use the branch head/CI status as live truth, not older historical counts or previous work-log notes.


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


## 2026-12-23 continuation — pending first-bandmaster policy enforced on join approvals

### Audit finding
- Band formation intentionally leaves `masterUid: null` and `masterElectionStatus: "pending_policy"` until the first-bandmaster method is decided.
- Student-side join requests were already disabled until the bandmaster policy is resolved, and Rules already rejected creation of new join requests in that state.
- Audit found a stale/pending join request could still be approved by a club manager / System Admin through the review path. The Rules approval branch, student-side manager actions, root `admin.html` manager queue, and both application service handlers did not all enforce the same state.
- This was a consistency/security defect fix, not a new feature or a decision about how the first bandmaster is chosen.

### Changes
- `existing-project-rules/firestore.rules.overlay`: an approval now requires `masterElectionStatus == 'elected'` and a non-empty string `masterUid`. Rejection remains available while the policy is pending.
- `raimei-app/src/admin-site.js` and `raimei-app/src/bands.js`: both review handlers reject an approval until the policy is resolved.
- `raimei-app/src/app.js` and root `admin.html`: hide the approval action while pending, keep rejection available, and show the reason when a pending queue exists.
- Added a Rules Emulator regression using an active club applicant and a stale pending request: approval batch is denied; rejection succeeds; no band membership is created.
- Added application-handler and UI regression tests.
- Bumped the Service Worker shell cache from v19 to v20.
- No voting, election, appointment, or automatic first-master flow was added.

### Verification on code HEAD `1c23fce2de1897504d75ec9047d87f1db1814de8`
- App: **129/129 pass**, syntax check succeeds. Runs: push `51239472210`, PR `51239478960`.
- AI Gateway: **28/28 pass**. PR run `51239478948`.
- Firestore Rules Emulator: **81/81 pass**, including the new stale-approval regression. Runs: push `51239472217`, PR `51239478963`.
- Duplicate push and PR-triggered workflows for this same HEAD both completed successfully.

### Boundaries and remaining work
- The Firestore suite still uses the synthetic legacy fixture plus additive overlay. It is not the exact private currently-deployed Rules source from the earlier work session.
- The historical work log records the exact private source and combined output paths outside the public repository. The current runtime no longer has those file bytes mounted; do not substitute the older November trial Rules and do not ask the user to reattach before trying recovery from saved work areas/logs again.
- No Firebase Rules deployment, live Firebase data/configuration write, Worker deployment, AI activation, Pages deployment, PR merge, school pilot, real operation, or iPhone physical-device acceptance test occurred.
- PR #4 remains Draft/open/unmerged.


## 2026-12-23 follow-up — align fresh and existing-project band join Rules

### Audit finding
- The current existing-project overlay was already blocking new band join requests unless the band's first-master policy was `elected`, and the review path now blocked stale approvals while pending.
- The fresh-project Rules template still had a parity gap: it allowed an old pending join request to be approved even while `masterElectionStatus == "pending_policy"`. Both the fresh and existing-project request-creation rules also checked that `masterUid` was a string but did not reject an empty string.
- The branch's fresh-project README still mentioned `bandmaster_votes` / first-master voting in its old 2026-12-14 implementation summary, despite that approach being an unapproved historical proposal.

### Changes
- `fresh-firebase/firestore.rules`: band join creation requires `masterElectionStatus == 'elected'`, a string `masterUid`, and `masterUid.size() > 0`; manager approval now requires the same three conditions. Rejection remains available while pending.
- `existing-project-rules/firestore.rules.overlay`: band join request creation now also rejects an empty master UID; its approval branch retains the elected/non-empty-master condition.
- Added fresh Rules Emulator regressions:
  1. A stale request cannot be approved while first-master policy is pending; rejection succeeds and creates no membership.
  2. A band with `masterElectionStatus: 'elected'` but an empty `masterUid` cannot accept a request.
- Added the empty-master creation regression to the existing-project overlay suite as well.
- Updated the historical feature inventory / current implementation note and the fresh-project README so first-master voting is clearly not current policy. Corrected older teacher-account provisioning notes: no teacher account/profile/membership is assumed or required for existing administrator-site use.

### Verification on code HEAD `1252fa689f1f1d0ec70b0b2ddef8368cd8a15b68`
- Firestore Rules Emulator CI run `51240270083`: **84 passed, 0 failed**. Both new pending-policy and empty-master regressions passed in the fresh Rules suite; matching empty-master regression passed in existing-project compatibility suite.
- App: **129/129 pass**, Gateway: **28/28 pass** from unchanged code HEAD `1c23fce2de1897504d75ec9047d87f1db1814de8`. This follow-up changed only Rules and Rules tests; no App/Gateway source changed.
- Latest docs-only commits on top of the tested code are `0090ac7e665c3db844e1bfdb7b1f5e5953d8d60b` and `3c253e7afa9c4b3f99f4f81cef9b995ec08e49aa`.

### Boundaries
- The 84 CI tests use the synthetic legacy fixture plus overlay, not the user's exact private, currently deployed Rules source. A fresh runtime check confirmed that the historical private source/combined output files are not mounted in `/mnt/data`; conversation-file listing is empty and Library search surfaced only older November test Rules. The old Rules must not be substituted. Continue trying to recover the exact December 22 source from the recorded private work area before asking the user; do not ask for re-upload now.
- No Firebase Console Rules publish, live data/config write, Worker deploy, AI activation, Pages deploy, PR merge, real operation, school/club trial, or iPhone acceptance test occurred. PR #4 remains Draft/open/unmerged.


## 2026-12-23 implementation — club-wide history / timeline

### Delivered on code HEAD `47010f15e5b24ab6c4562395fec668062333db0b`
- Added a separate UID-first `clubs/{clubId}/history/{historyId}` collection. It is separate from the preserved legacy `light_history` collection and from band-level `bands/{bandId}/events`.
- Existing root `admin.html` is the publisher: the existing authenticated System Admin / club-manager role can append official records with event date, type, title, detail, source, certainty, validity, tags and an optional related band ID.
- Active club members can see the read-only, newest-first timeline in the student PWA. Firestore Rules deny member publishing, all edits and all deletes. The archive is append-only.
- Individual chats and personal photos are not copied or promoted into shared history automatically. Timetable/Google Sheets remains a separate future-schedule source of truth.
- Added schema validation, root admin form/list, student read-only feed, PWA cache v21 and source syntax checking.

### CI on this exact code HEAD
- App foundation: **138 passed, 0 failed**; push run `51246101279`, PR run `51246109306`. The `npm run check` step also succeeded.
- AI Gateway: **28 passed, 0 failed**; PR run `51246109219`.
- Firestore Rules Emulator: **86 passed, 0 failed**; push run `51246101283`, PR run `51246109235`.
- The Rules suite includes both fresh-project Rules and the existing-project additive overlay using the synthetic legacy fixture. It does **not** mean the exact private December 22 production Rules text was tested.

### Boundaries
- No live Firebase Rules publish, Firestore/Auth/config write, Worker deployment, AI activation, GitHub Pages deployment, merge, pilot, real operation or iPhone acceptance test occurred. PR #4 remains Draft/open/unmerged.
- No existing `light_history` data was moved, rewritten, deleted or exposed through the new Raimei path.


## 2026-12-23 follow-up — preserve club-history validity in both views

### Audit finding and change
- The club-history schema already stored a `validity` field (`current`, `historical`, `both`), but neither the student PWA timeline nor the manager archive list displayed it.
- Added shared `describeClubHistoryRecord()` label mapping in `raimei-app/src/club-history-schema.js`.
- Both student and manager views now display the category, certainty, and validity label; the manager view continues to show the source.
- Added schema-level mapping/fallback tests and a markup regression test covering both views.

### Verification on latest code HEAD `ee4b57238e29f824235554680642c0dd5eb8f647`
- App PR run `51247714429`: **140 passed, 0 failed**; `npm run check` succeeded. Matching push run `51247707150` also succeeded.
- AI Gateway PR run `51247714416`: **28 passed, 0 failed**; `npm run check` succeeded.
- Firestore Rules Emulator PR run `51247714395`: **86 passed, 0 failed**. This remains fresh Rules + synthetic existing-project fixture/overlay coverage, not the exact private December 22 production Rules source.
- The first UI-test run on `a0f85e6` exposed a mismatch in the new admin-page test's regular expression; the actual rendering code already contained the validity label. The assertion was corrected in `ee4b572`; all three PR workflows then passed.

### Boundaries
- No Firebase Rules publish or Firestore/Auth/config write; no Cloudflare Worker deployment, AI activation, GitHub Pages deployment, merge, pilot, real operation, or iPhone acceptance test.
- PR #4 remains Draft/open/unmerged. Legacy `light_history` records remain untouched.


## 2026-12-23 recovery audit — exact private Rules source; no repeat upload request

### Previously recorded source locations
- The full Firestore Rules text supplied from Firebase Console on 2026-12-22 was recorded at `/mnt/data/RAIMEI_CURRENT_FIRESTORE_RULES_2026-12-22.rules` (historical note: 1,122 lines / 60,907 bytes).
- The previously generated private combined output was recorded at `/mnt/data/RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-23_LATEST.rules` (historical note: 1,170 lines / 68,463 bytes).
- These records establish that the user already supplied the base Rules. Do **not** ask the user to upload or paste the same Rules again.

### Recovery checks performed in the current session
- Checked the exact two paths and searched the current filesystem for both filenames; neither file is present under the current `/mnt/data`, `/home/oai`, `/tmp`, or `/workspace` mounts.
- Current conversation file listing contains only the three newly downloaded GitHub Actions ZIP artifacts. Their contents are the public overlay/composer, synthetic fixture/test harness, and CI test log; none contains the private base Rules or combined output.
- Searched the available Library content and metadata, including exact filename terms. The surfaced Rules files are older (October/November); no December 22 base Rules file was surfaced.
- Inspected `.github/workflows/verify-fresh-firestore-rules.yml`: the workflow runs fresh-project Rules and existing-project tests against the synthetic compatibility fixture. It uploads only the overlay/composer and test harness/log. It does not receive, upload, or Emulator-test the exact private base.
- These current-session checks do not disprove that the files existed in the earlier work session; they establish only that their bytes are not currently mounted or present in the inspected accessible stores.

### Current disposition
- Do not substitute old October/November Rules.
- Do not claim the exact base has passed Emulator. Current Rules CI remains synthetic-fixture + overlay only.
- Keep exact-source Emulator verification as a release gate. Do not repeat an upload request to the user. Continue only from a recovered existing copy or another already-authorized source; no production Rules publish, Firebase data/config write, Worker deployment, AI activation, Pages deployment, or merge is authorized by this audit.


## 2026-12-23 fail-closed private Firestore Rules Emulator workflow

### Audit finding
- The existing-project Emulator command previously fell back to the public synthetic legacy fixture when `RAIMEI_LEGACY_RULES_PATH` was absent. A caller could therefore run the command believing they had tested the user-supplied production Rules while only the synthetic fixture was loaded.
- This behavior is now removed from the command intended for exact private Rules verification. Synthetic-fixture testing has its own explicit command name.

### Changes
- Added `existing-project-rules/private-rules-input.mjs`: requires an explicit absolute path, resolves symlinks, rejects the synthetic fixture itself and byte-identical copies, and rejects empty/non-regular files. It keeps Rules text in memory and exposes only path/size/line-count/SHA-256 metadata.
- Added `fresh-firebase/scripts/run-existing-project-private-rules-emulator.mjs`: validates the exact source metadata recorded from the 2026-12-22 Console export (**60,907 bytes / 1,122 lines**), checks the composer in memory, then launches only the local Firestore Emulator. It does not write a combined file, contact production Firebase, or deploy.
- Changed `npm run test:existing-project:emulator` to the fail-closed private-source runner. The synthetic workflow now has the explicit name `npm run test:existing-project:synthetic:emulator`.
- When private-source mode is set, the test harness cannot silently fall back to the synthetic fixture.
- Added five unit tests for missing path, relative path, exact fixture, byte-identical fixture copy, and distinct-file metadata. Corrected the test fixture path to be independent of npm's current working directory.
- Updated `existing-project-rules/README.md` with the two separate commands and the private-source invocation.

### Verification
- Commit `7b77f3dd028b1da62617a5898502dab1de9fca2c`.
- GitHub Actions run `51262476803`: **91/91 tests passed, 0 failed**; Rules Emulator workflow completed successfully.
- The 91-test CI run still uses the public synthetic fixture + additive overlay, as intended for public CI. It verifies the new guard tests and regression suite; it does **not** prove that the actual private 2026-12-22 Rules were loaded into Emulator.

### Remaining user-side gate and safety boundary
- The exact previously supplied private source is still absent from the current execution workspace and was not found in the inspected prior artifacts/Library. Do not ask the user to re-upload or paste it again, and do not replace it with older Rules.
- When the already-supplied original becomes available in the private execution workspace at its recorded path, the strict command can run against it. It will stop before Emulator if the path is missing, the content matches the synthetic fixture, or the recorded byte/line metadata differs.
- PR #4 remains Draft/open/unmerged. No live Firebase Rules/data/Auth/config write, Worker deployment, AI activation, Pages publication, pilot, or iPhone acceptance test occurred.


## 2026-12-23 follow-up — command-routing regression tests and final CI confirmation

### Test correction
- Added two further regression tests to ensure the package script names continue to route exact-private verification to the fail-closed runner and synthetic testing to the explicit synthetic command, and that the compatibility harness retains the private-mode gate.
- The first run on `de7d062df4794eedc50611a62e8a55dfffe8ed6e` exposed one test-only failure: the static assertion expected a one-line ternary while the actual harness intentionally formats it across multiple lines. The source behavior was correct. The assertion was changed to match the multiline structure; no product code or policy check was weakened.

### Final CI on latest code HEAD `3bfee859595872fa89c371179ab0b6de79b9ae9f`
- App PR run `51263192956`: **140/140 passed**, `npm run check` succeeded.
- AI Gateway PR run `51263192943`: **28/28 passed**, `npm run check` succeeded.
- Firestore Rules Emulator push run `51263182006`: **93/93 passed**, 0 failed.
- Firestore Rules Emulator PR run `51263193028`: **93/93 passed**, 0 failed.
- The 93 Rules tests include the synthetic-fixture compatibility coverage and seven private-source/command-routing guard tests. Public CI intentionally uses the synthetic legacy fixture + overlay; it still does **not** claim to load or validate the exact private 2026-12-22 Rules source.

### Status and handoff
- The branch code and test suite are green on `3bfee859595872fa89c371179ab0b6de79b9ae9f`. Documentation/PR description are being aligned to this checkpoint.
- The original private Rules export remains unavailable in the current execution workspace. Its already recorded historical location and metadata are retained; do not ask the user to paste or upload it again. The strict local command is ready to consume the already-supplied original when that copy is accessible and will fail closed on missing/stale/mismatched input.
- PR #4 remains Draft/open/unmerged. No production Firebase changes, Rules deployment, Worker deployment, AI activation, Pages deployment, pilot, or iPhone acceptance test occurred.

## 2026-12-24 current branch continuation

- Added RAIMEI_CONTINUITY_PROTOCOL.md as a cross-task prevention procedure and RAIMEI_RELEASE_READINESS_202702.md as the initial third-year cohort readiness denominator.
- The full Library metadata listing was paginated through all 9 pages. 119 file-name matches related to Raimei/Firebase/Rules were surfaced; the Rules exports present are October/November files. No December 22 private source/December 23 combined file was found. The current conversation file list is empty and the current mounted path is empty. Do not ask the user to resend the original.
- Historical filename/size correction: original source RAIMEI_CURRENT_FIRESTORE_RULES_2026-12-22.rules = 1,122 lines / 60,907 bytes; correct regenerated combined candidate RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-23_LATEST.rules = 1,170 lines / 68,463 bytes. The old 2026-12-22 combined filename with source metadata is superseded.
- Recovered the public Firebase Web App config source from existing main/index.html; no need to ask the user for these public fields. Kept new branch firebase-config.js blank. Recovered no App Check site key: old main source has a blank Enterprise site-key placeholder. Added optional App Check support and three config tests; no live config or key added.
- Current Gemma 4 model ID remains @cf/google/gemma-4-26b-a4b-it; official Cloudflare page currently lists it with reasoning, vision, function calling, ZDR feature and 256K context. No model comparison reopened. Gateway remains undeployed and AI disabled.
- Initial third-year cohort readiness is estimated at about 55%; code-level maturity about 74%. The full weights, evidence and blockers are in RAIMEI_RELEASE_READINESS_202702.md. Avatar work remains separate and outside this initial-core denominator.
- App Check support commit: 9e3adb773d3311424eb2989f0699534bd3e9e8d1. App and Gateway PR CI plus App push CI passed; Rules PR Emulator was running, so exact post-commit count is not recorded yet.
- No Firebase Rules publish, Firebase/Auth/data/config write, Worker deploy, AI enable, Pages publication, merge, school/club operation or iPhone acceptance test occurred.

## 2026-12-24 memory / knowledge traceability audit

- Added RAIMEI_MEMORY_TRACEABILITY_20261224.md, mapping M01–M10 and P08 from the 2026-11-22 specification audit to current code. The earlier Integrated Spec v3.0 and Firestore schema v0.6 remain reference inputs, not auto-applied schemas.
- Current personal memory v1 is manual-only at users/{uid}/memories with category/details/source/certainty/validity. It has no memoryPriority/referencePriority/sourceType/memoryType/temporary fields, no candidate or suppression store, and no retention review. The current certainty enum includes historical even though validity is separately stored; this conflates certainty and validity and must be corrected through a versioned compatibility change before bulk data entry.
- Club knowledge and band knowledge are stored separately but are not included in Gateway context. The Gateway only loads the active conversation's most recent 12 messages / 12,000 characters. It does not search saved personal memory, club knowledge, band knowledge or local PDFs.
- M01 partly implemented; M02 candidate workflow missing; M03 partial with certainty/validity conflation; M04 priorities missing; M05 retention review missing; M06 no conversational forget/suppression store; M07 bounded archive only with unresolved long-term retention/search; M08 AI experience store missing; M09 on-demand retrieval missing; M10 personal-to-shared promotion UI missing.
- P08 external-AI transmission scope remains unresolved in the latest 2026-11-22 audit: reading a record in the app does not authorize sending it to Cloudflare. Do not inject personal memories, private conversations, PDF documents, teacher data or band-only records into model context. AI_ENABLED remains false.
- Corrected personal-memory delete copy: explicit UI deletion removes the active record but an earlier encrypted backup may still contain a restorable copy. No conversational forget command or suppression feature was added. See app markup regression test.
- Readiness estimate recalculated downward: first-cohort delivery approximately 52%, code-level maturity approximately 69%.
- All decisions still marked open (P08, M02 thresholds, M05 review governance, M07 retention/search, M10 sharing UI) remain open; do not invent a default that sends or shares personal data.
## 2026-12-24 — numeric PII pseudonymization at the AI boundary
- User confirmed the intended product behavior: everyday conversation and personal topics must remain available; privacy must not be achieved by broadly banning ordinary conversation subjects. Apply pseudonymization before Workers AI inference.
- User specifically requested numeric pseudonyms rather than A/B/C labels. Use typed 29-digit numeric IDs derived from HMAC-SHA-256 (96-bit), scoped to authenticated UID + conversation ID. The same detected entity reuses its token within the conversation; separate relationship contexts remain distinct.
- Gateway masking runs after authorized context retrieval and immediately before model inference. Only exact known tokens in the model reply are restored, and only the current user's reply is saved. The reverse map is request-local and never persisted/logged. Missing secret or masking failure blocks inference.
- Detectors include Japanese names with honorific/relationship cues, school names, email, phone, postal code, address, URL, social account, labeled birthday/personal number, credential-like values, Luhn-valid card numbers and IPv4/IPv6. This is pattern-based pseudonymization, not complete anonymization; names without cues, nicknames, ambiguous homonyms and indirect re-identification can remain.
- Required Cloudflare Worker Secret: PSEUDONYMIZATION_HMAC_SECRET (at least 32 bytes random). Never commit or put it in client code or public Vars.
- This approval covers active user-authored chat context for everyday conversation only. It does not silently enable personal memory, archives, third-party/teacher information, PDFs or band-only knowledge retrieval; each remains separately scoped.
- Initial third-year distribution is a staged rollout of the same complete in-scope system, not a reduced throwaway version; readiness documentation now reflects that.
- Worker remains undeployed and AI remains disabled. No production Firebase changes, Rules publish, Pages publish, or PR merge.
## 2026-12-24 — PII masking detection expansion and CI regression coverage
- Extended the server-side pattern detector with explicit Japanese name fields (氏名/名前/担当者名等), longer Japanese name spans, Japanese-era dates, fullwidth phone/postal/card/address digits, bank-account and passport labels, and driver's-license-number labels. Generic role terms such as 担任の先生 are excluded from person-name detection.
- Added synthetic regression tests for long names, field-labelled names, era dates, passport/account identifiers, fullwidth phone/postal formats and false-positive control for role-only phrases.
- Added a client-facing Japanese error message for PRIVACY_PROCESSING_UNAVAILABLE so fail-closed privacy errors are not shown as a generic model outage.
- The detector remains pattern-based, not complete Japanese NER. Names without honorific/relationship/field cues, nicknames, OCR errors and indirect identity clues may be missed; false positives also remain possible. Do not describe this as complete anonymization.
- Evaluated ja-pii-masker-30m as a future candidate only; not integrated. Cloudflare Workers Free limits (10ms CPU, 128MB memory, 64MiB Worker size) make direct in-Worker model integration unverified. An optional on-device iPhone model needs separate download/cache and Safari memory/CPU tests.
- Pseudonymization happens before the Workers AI binding; the Worker itself still reads original text from Firestore. This is model-input pseudonymization, not end-to-end removal of the raw text from Cloudflare processing.
- AI remains disabled, Worker undeployed, and PR #4 remains Draft/open/unmerged. No Firebase Rules or production data/config changes.
- CI initially caught a false positive: role-only phrases such as 担任の先生 and 顧問の先生 were classified as person names because the honorific-stripping step produced an empty name. Updated the candidate guard to reject empty cores; the regression test remains and the corrected branch is rerun through CI.

## 2026-12-24 — preserve full message boundaries before PII masking
- Found that the prior context collector could slice the latest raw message at a 12,000-character boundary. That could remove an opening `氏名:`/`住所:` label while leaving the identifier value in the suffix, reducing detection reliability.
- Aligned the Gateway context limit to the app's existing 20,000-character message validation ceiling. The latest 12 messages are selected only as complete messages; older messages that do not fit are omitted whole. A newest message over 20,000 characters fails closed with HTTP 413 / MESSAGE_TOO_LONG.
- The masking function enforces an aggregate 20,000-character limit as defense in depth. Added tests for total budget, exact-limit, overflow, whole-message selection, and inference/persistence blocked when oversized.
- Person pseudonymization now replaces only the name core, leaving suffixes such as さん/先生 in the original text. The same numeric identity can recur without changing the user's original honorific wording; regression test added.
- No production Firebase, Rules, Cloudflare, AI flag, or Pages changes. Deployment remains disabled.
## 2026-12-24 — latest CI evidence after PII masking and complete-message context changes
- Latest verified branch head: 42d6f2ec731284ff59ec05d1f3a7c0dc6edae53c; PR #4 remains Draft/open/unmerged.
- AI Gateway push CI run #553 and PR CI run #554: 51/51 tests passed, 0 failed; npm run check passed.
- App foundation PR CI run #975: 143/143 tests passed, 0 failed; npm run check passed.
- Firestore Rules PR Emulator run #663: 93/93 tests passed, 0 failed. This is still the public synthetic legacy compatibility fixture + additive overlay, not the exact private 2026-12-22 Rules source.
- The latest regression suite includes numeric pseudonym uniqueness by scope, honorific-preserving restoration, Japanese field/role/long-name detection, era dates, fullwidth contact values, passport/license/account numbers, IPv6, role-only false-positive control, no partial raw-message truncation, and aggregate context overflow fail-closed behavior.
- Project-wide readiness estimate is not recalculated from CI counts: approximately 52% initial-cohort readiness and 69% code-level maturity remain the last weighted estimate. Passing source tests do not satisfy deployment, privacy/school, exact-Rules, or iPhone acceptance gates.
- No live Firebase Rules/data/config changes, Cloudflare deploy, AI enablement, Pages deploy, pilot, production operation, iPhone acceptance test or PR merge occurred.
## 2026-12-24 — personal-memory schema v2 and backup compatibility
- Added schemaVersion 2 for new manual personal memory: sourceType/sourceUid/sourceId, assertionType, certainty, validity, fact/judgment type, memoryPriority 1–10, context-dependent referencePriority, temporary marker, reviewAfterYears and tags. New records are owner-private and scoped only to the current UID.
- V1 certainty='historical' and validity='both' remain unchanged and are displayed as legacy ambiguous values. No v1 data was rewritten or bulk-migrated. V2 rejects the conflated legacy enum values.
- Backup envelope moved to v2 with mixed-record support. V1 records keep the historical `sourceId` stable document ID. V2 uses `sourceRecordId` for the stable Firestore ID and keeps `sourceId` for external provenance, avoiding the prior field collision. Import restores v1 records without reinterpretation and validates v2 records before writing.
- Added strict v2 owner-private create paths in fresh Rules and the additive existing-project overlay, retaining the existing v1 create/update behavior. Synthetic tests cover valid v2 owner creation, outsider denial and shared/public scope escalation denial.
- Manual UI now captures source kind, assertion kind, certainty, validity, fact/judgment type, importance and temporary marker; list UI shows schema version, importance and review hint.
- Review horizons are metadata only (priority 1–3 ~1 year, 4–5 ~2 years, 6–7 ~5 years, 8–10 long-term). No scheduled reminders, automatic expiry/deletion, retention governance, suppression or conversational forget implementation.
- Persistent personal memories, PDFs, archives, teacher/third-party material and band knowledge are still not loaded into Gateway context. P08 remains separate; the approved pseudonymization decision covered active chat only. No production data migration, Firebase publish, Worker deploy, AI activation, Pages deploy or PR merge.
## 2026-12-24 — personal-memory v2 + PII work: latest CI result
- Latest verified branch head: db20660773ba21649f0c74a4f969ded8e5686185. PR #4 remains Draft/open/unmerged.
- AI Gateway PR CI run #557: 51/51 pass, 0 fail; syntax checks pass.
- App foundation push run #979 and PR run #980: 150/150 pass, 0 fail; npm run check passes.
- Firestore Rules push run #665 and PR run #667: 96/96 pass, 0 fail. Tests are against fresh Rules and the existing-project overlay with the public synthetic legacy fixture, not the exact private 2026-12-22 Rules source.
- Added one additional restore-ownership regression: an imported backup cannot override the authenticated UID by supplying a `uid` field. Restore now passes authenticated uid last when building the new record.
- Latest verified percentages remain the weighted planning baseline of about 52% initial-cohort readiness / 69% code-level maturity. They are not re-estimated solely from passing automated tests.
- No live Firestore data migration, Rules publish, Firebase production write, Cloudflare Worker deploy, AI enablement, Pages deploy, pilot, real operation, iPhone acceptance test, or PR merge.

## 2026-12-24 — M06 personal-memory suppression/restore and backup v3
- Cross-checked the original Raimei specification M06 policy: a forget operation suppresses only the requesting owner's reference; it does not remove a shared original for other people. Physical deletion remains a separate operation and requires explicit target/copy handling.
- Added owner-only `users/{uid}/memory_suppressions` events for manually saved personal memories. Each record contains only owner UID, target memory document ID, target schema version, reason/state and timestamps. No memory text, provenance body, PDF, or shared-record content is copied into the tombstone.
- Added explicit UI actions to suppress future personal-memory reference and to restore a selected suppression event. UI shows active state and past restored events. Repeating a suppression creates a new event; existing history is retained. (A later same-day spec correction removed the student physical-delete action and made Rules deny memory deletion; see the following section.)
- Suppression records are owner-only; Rules allow only validated creation and active -> restored, prohibit deletion and target mutation, and allow orphan tombstones so an exact memory ID can be restored later without losing the preference.
- Backup envelope advanced to v3. V1/V2 envelopes remain readable; v3 carries v1/v2 personal memories, conversation history and content-free suppression events. Stable Firestore IDs remain separate from v2 provenance source IDs. Restore maps suppression targets through memory source-ID resolution and fails closed on an orphan ID that collides with an unrelated destination memory.
- UI explicitly says the current Gateway does not retrieve personal long-term memory, so suppression is stored for future retrieval and does not change current AI responses. No memory retrieval was authorized or enabled.
- Scope limitation: this implements manual personal-memory suppression only. It does not complete natural-language forgetting, shared club/band per-user suppression, privacy-preserving administrator erasure requests, retention review/scheduling, or shared/system deletion authorization. M06 overall remains partial.
- Initial test run exposed a deletion-confirmation regression because existing markup tests require an explicit prior-backup warning. The confirmation was restored to include both warning clauses and extended to describe suppression retention; regression test was preserved.
- CI at commit `1964e72fbf3448e91badff4985e855f71a193868`: App PR run #1012 **158/158 pass**, `npm run check` pass; Firestore Rules run #687 **99/99 pass**; AI Gateway run #573 **51/51 pass**. Rules run uses synthetic legacy fixture + overlay, not the exact private 2026-12-22 source.
- Added explicit regression coverage for schemaVersion-2 backup envelopes containing schemaVersion-2 memory records; later added hard caps for append-only suppression events, required suppression timestamps, and preflight rejection of orphan-target collisions before any memory writes. The UI explains additive/resumable restore behavior and no-overwrite conflict handling.
- Latest code-bearing HEAD `bd6e5397fd0c56a5a020692f4f1ee861997e3cdf` passed: App run #1031 **161/161**, Rules run #698 **99/99**, Gateway run #584 **51/51**; all 0 failures. App/Gateway `npm run check` passed. Rules run uses synthetic legacy fixture + additive overlay, not exact private Rules.
- No live Firebase writes or Rules publish; no Worker deploy, AI activation, Pages publication, PR merge, pilot, or iPhone acceptance test.
- Later same-day hardening added a per-memory Firestore transaction pointer to serialize concurrent suppress/restore operations, Rules `existsAfter/getAfter` checks that the pointer matches the event, stable-ID collision safeguards, and a shared 500-record cap across create/list/backup/restore. The pointer is derived state and not exported; the append-only event history is the backup source of truth.
- Latest code-bearing commit `620f384fdd8d86eb2078870d251814ef85c12e73`: App PR run #1085 **165/165**, Rules PR run #739 **101/101**, Gateway PR run #617 **51/51**; all zero failures. App/Gateway `npm run check` passed. Rules tests use the synthetic legacy fixture + additive overlay, not the exact private Rules file.
- Planning percentages remain approximately **53% initial-cohort readiness** and **70% code-level maturity**. The hardening improves correctness but does not satisfy deployment, privacy policy, exact private Rules, retention operations or iPhone acceptance.


## 2026-12-24 — Default-deny correction for physical deletion
- Re-read the original integrated specification's forget/delete section and the initial Rules design. The default is suppression first; physical deletion is generally prohibited unless management authority, target confirmation and audit history are in place.
- Removed the student-facing "physical delete" button and the `deleteOwnMemory` client service. Existing personal memory remains visible and can be suppressed/restored by the owner.
- Fresh Firestore Rules and existing-project additive overlay now explicitly deny deletion of both legacy v1 and schema v2 personal memory records. Added/updated Emulator tests to prove owner deletion is denied; owner can still create and restore suppression events.
- The privacy-preserving deletion request path for private data and the authorized audited physical-delete workflow are not yet implemented. This change intentionally leaves those operations unavailable rather than inventing an authority policy.


## 2026-12-24 — Personal memory capacity alignment
- Found that the student memory list read only 100 records while the encrypted backup allowed 500. That could hide existing records from the management UI while still exporting them.
- Added a shared `MEMORY_MAX_RECORDS = 500` constant and validation helper. Manual create, list, backup schema validation, and backup restore now use the same 500-record ceiling. The create path refuses to add beyond the ceiling; the list refuses to present a truncated list as complete; restore validates total resulting count before writing.
- This is a client-side operational limit, not a Firestore server-enforced quota. Concurrent requests or legacy clients may bypass it; Firestore does not currently maintain an authoritative counter. Do not describe it as a global invariant until a transaction-backed counter or server enforcement is designed.


## 2026-12-25 — bidirectional memory-suppression consistency and backup restore hardening

### Finding
- Re-audited the latest PR HEAD after the 2026-12-24 M06 work. The state-pointer Rules checked the matching suppression event with `existsAfter/getAfter`, but the event-side Rules still permitted an active event to be created or restored without requiring the matching state-pointer transition in the same atomic write.
- The original fresh Rules test itself encoded this one-sided behavior by allowing a standalone active suppression event and standalone active-to-restored event update. This was a genuine authorization/consistency gap, not merely missing test coverage.

### Changes on PR #4
- Latest code-bearing HEAD: `53f0f7ef78166cfb81e6e727abcca2f76e422897`. The next PR head `b10912a7ac7fa1fbe0f372242327552ff885f4b3` is a documentation-only update.
- Updated `fresh-firebase/firestore.rules` and `existing-project-rules/firestore.rules.overlay` so active event creation requires the same resulting state pointer to reference that exact event and target; event restoration requires the paired state to become restored/null in the same atomic write.
- Retained support for importing already-restored historical events without creating an active pointer. Orphan suppression targets remain supported, but an active orphan still requires its matching pointer.
- State Rules no longer permit replacing one still-active event with another active event by changing only the pointer. A previous active event must be restored before a new event becomes current.
- Updated `raimei-app/src/memory-suppressions.js`: corrupt/stale active pointers and duplicate active legacy events fail closed; restoring a legacy active event without an existing pointer creates a restored/null state in the same transaction.
- Updated `raimei-app/src/personal-backup.js`: active event imports and their derived state pointers are planned and written together in each Firestore batch; restore checks existing active-event and pointer conflicts and will not silently replace an unrelated active pointer. Historical restored events remain append-only history.
- Extended `memory-suppression-schema.js` and its tests: backup histories containing suppression references protect stable memory IDs from duplicate-content remapping, not only records currently active. Duplicate active suppression events resolving to the same destination memory cause restore to stop rather than choosing one.
- Added negative/positive Rules Emulator regressions in fresh Rules and synthetic existing-project overlay: standalone event create fails, standalone restoration fails, paired event+state changes pass, and active pointer replacement while the previous event is still active fails.
- A first App run had 166/167 passing because an existing test asserted an exact old error phrase. The message was adjusted without weakening the guard; the rerun is green.

### CI evidence at latest HEAD
- App foundation PR run #1095 (run ID `51707928668`): **167/167 pass**, 0 failures; `npm run check` passed.
- AI Gateway PR run #624 (run ID `51707928634`): **51/51 pass**, 0 failures; `npm run check` passed.
- Firestore Rules PR run #749 (run ID `51707928684`): **101/101 pass**, 0 failures. This is fresh Rules plus the public synthetic existing-project fixture/overlay.
- After the work-log / traceability / readiness documentation commit at PR HEAD `b10912a7ac7fa1fbe0f372242327552ff885f4b3`, CI reran at App #1096 **167/167**, Gateway #625 **51/51**, and Rules #750 **101/101**; all were successful, App/Gateway syntax checks passed.
- PR #4 remains Draft/open/unmerged. No production Firebase/Rules change, Worker deployment, AI activation, Pages publication, merge, pilot, or iPhone acceptance test occurred.
- Exact private 2026-12-22 Rules source was not present in this runtime and was not replaced with a synthetic or older copy. The exact-source Emulator gate remains open.

### Remaining limitations
- Backup restore remains additive/resumable across collection batches, not one cross-collection atomic transaction. A failure after one committed group may leave earlier writes; the same backup can be retried after resolving the conflict.
- The 500-memory / 1,000-suppression limits are client-side checks, not Firestore-enforced global quotas.
- Personal-memory suppression remains manual and owner-private; it does not implement conversational forget, shared club/band per-user suppression, physical deletion, or Gateway retrieval. The current Gateway does not load saved personal memory.


## 2026-12-25 — Final M06 restore and Rules-budget hardening
- Re-audited the event/pointer Rules in both fresh Rules and the existing-project overlay. Active event creation now requires its exact matching pointer in the same atomic write; pointer creation requires the exact active event. When a pointer exists, event restore and pointer restore must also be paired. Event-only and pointer-only create/restore writes are denied.
- Preserved legacy compatibility: an active suppression event created before state pointers can be restored by updating only the event. No standalone restored/null pointer is created. A later new suppression can create a fresh active pointer. Imported historical restored events remain allowed without a current pointer.
- The first emulator run after the legacy no-pointer test change had 102/103 tests passing. The single failure was the test's assumption that reading a missing pointer should be denied. Owner reads are allowed for missing documents; corrected the assertion to read successfully and check exists() === false. The rerun passed 103/103.
- Confirmed the official Firestore Rules limits: 20 document-access calls for a batched write / transaction, plus 10 per individual operation. Backup restore now partitions suppression writes into groups of no more than four active event/pointer pairs per batch, and no more than 450 writes. Each pair stays atomic. History-only restored events do not require a pointer check.
- During the batching refactor, the event/pointer group builder was accidentally removed while the new partitioner still referenced it. Restored the group builder and added a static source regression test to ensure the builder is constructed before partition/commit. This defect was fixed before the final App CI result.
- Latest code-bearing PR HEAD: 0458360c164998c19f6c38f31fe1587dc1eeb981. App PR run #1113 passed 170/170; Firestore Rules PR run #767 passed 103/103; AI Gateway PR run #636 passed 51/51. All had zero failures; App/Gateway npm run check passed. Rules tests use fresh Rules plus the public synthetic existing-project fixture/overlay, not the exact private 2026-12-22 production Rules source.
- Current PR #4 remains Draft/open/unmerged. No production Firebase/Rules changes, Worker deployment, AI activation, Pages publication, pilot, or iPhone acceptance test.
- Planning percentages remain unchanged: approximately 53% initial-cohort readiness and 70% code-level maturity. The changes improve correctness and backup reliability but do not close school/privacy approval, exact private Rules verification, deployment, retention operations, or iPhone acceptance gates.


## 2026-12-25 — Gateway retry and post-mask message integrity
- Gateway source audit found an idempotency defect: the first successful request saves an assistant message, so a retry sees the assistant document as the latest chat message. The old latest-user-only context check rejected the retry before the cached-reply lookup.
- Updated Firestore context normalization to accept only the exact deterministic assistant ID for the current clientMessageId when its replyToMessageId matches and the immediately preceding message is the matching user message. The cached assistant is excluded from reconstructed prompt history and returned by the idempotency lookup before rate limiting or inference. Wrong/stale replies remain rejected.
- Added Firestore REST tests for valid retry and mismatched assistant reply IDs, plus a Worker integration test exercising the real context loader/fake Firestore fetch path and proving cached reply returns without rate limiting, generation or save.
- Found post-mask truncation in chat-engine.buildModelMessages: each masked message was sliced to 12,000 chars. Removed the slice; the prompt builder preserves each full message and rejects a history over 12 messages. The upstream Firestore selector and PII masker continue to enforce at most 12 whole messages and an aggregate 20,000-character raw-input budget; latest over-limit input fails closed.
- Added tests for a 13k+ character message with a PII field at the end, proving the original name is absent from model input and the complete 29-digit numeric pseudonym remains intact.
- Removed the unverified store:false model option and changed its test to assert that the Gateway does not rely on it as a retention control.
- Verified Cloudflare's current Workers AI data-usage page (last updated 2026-10-16): standard inference without stateful features processes Customer Content only as needed to deliver the response and does not use it for model training; operational metadata may still be retained and legal/contract exceptions apply. Stateful storage, AI Gateway logging/caching, and app logs are separate exceptions. The Gemma 4 26B A4B model page lists a 256,000-token context window. These provider commitments do not cover the app's intentional Firebase conversation storage.
- Source review of Gateway entry, auth, Firestore REST, service-account, prompt and PII modules found no explicit console/logger calls that emit conversation content or authorization headers. Production Cloudflare Observability/log configuration remains unverified and is a release gate.
- Latest code-bearing PR HEAD 24330295b330c36690d783bba86ab331465c5f7d: Gateway PR CI #656 **57/57**, App PR CI #1123 **170/170**, Firestore Rules PR CI #777 **103/103**; zero failures. App/Gateway npm run check passed. Rules tests use fresh Rules + synthetic compatibility overlay, not the exact private Rules source.
- PR #4 remains Draft/open/unmerged. No Worker deployment, AI activation, Firebase production change, Pages publication, pilot or iPhone acceptance test.
- Planning percentages remain unchanged at about 53% initial-cohort readiness / 70% code-level maturity; this tranche improves correctness and privacy boundaries but does not satisfy deployment, school/privacy review, exact Rules verification or iPhone acceptance.

## 2026-12-25 — CI recovery after context-window interruption

- Recovered the exact PR branch state after the chat reached its context limit. The work was preserved in GitHub; PR #4 remained Draft/open/unmerged.
- Fixed the App test module failure caused by a duplicate `assertUniqueActiveSuppressionTargets` declaration; the remaining map-returning validator is the backup restore implementation's intended helper.
- Connected the exported Gateway `createRequestScopedFetcher` to the actual request path. It now wraps both the default and injected fetch implementation, propagates the incoming Request.signal and applies a 10-second timeout to each upstream HTTP fetch. This does not impose a total request deadline and does not cancel Workers AI binding inference.
- Fixed the Firestore state-pointer `allow create` rule in fresh Rules and the additive overlay. The previous create branch attempted to read `resource.data`, which is null for a new document. New pointers are now constrained to active status and must reference their exact active event in the same atomic write.
- Corrected the synthetic existing-project Rules regression: a new active event is valid after the old event has been restored; only replacing an event while it is still active, without a paired restore, must fail. The test now verifies both cases.
- Latest App verification: PR workflow #1135 (run ID `51756375954`) passed **170/170**, 0 failures; `npm run check` passed. This verified the code-bearing HEAD `24b87404178b72dda32c1a7788761ae8f7a27b55`.
- Latest Gateway verification: PR workflow #669 (run ID `51756376034`) passed **59/59**, 0 failures; `npm run check` passed. This also verified code-bearing HEAD `24b87404178b72dda32c1a7788761ae8f7a27b55`.
- Latest Firestore Rules verification: workflow #793 (run ID `51756593016`) passed **103/103**, 0 failures at the later PR HEAD `4a6314870f5cf5452d843c4751b90950ada87a2a`. This run used fresh Rules plus the public synthetic legacy fixture/additive overlay; it did not test the exact private 2026-12-22 production Rules source.
- The final Rules test-only commit did not change App or Gateway source; their successful test/check results above remain applicable to their unchanged code in the final branch HEAD.
- PR #4 remains Draft/open/unmerged. No production Firebase/Rules write or publish, Worker deployment, AI activation, Pages publication, pilot or merge occurred.
- Progress estimates are unchanged at approximately **53% initial-cohort readiness / 70% code-level maturity**. This CI recovery closes no school/privacy, exact-private-Rules, configuration, deployment or iPhone acceptance gate.

## 2026-12-25 — Firebase bootstrap configuration / offline shell audit

- Reviewed the Firebase/App Check initialization and public configuration path. Firebase Web config and the reCAPTCHA Enterprise App Check site key remain intentionally blank. No service-account key or provider secret is stored in the client. App Check initializes only when the complete public Firebase config and a site key are present; actual project enforcement and Web App registration still require Firebase Console review. Do not infer enforcement state from source code.
- Found that `raimei-app/src/firebase.js` imports the root-level `firebase-config.js`, but the Service Worker install cache did not include that bootstrap module. It would normally be fetched and cached on first online app load, but a first offline launch could fail while resolving the app's Firebase dependency.
- Added `./firebase-config.js` to the explicit PWA shell precache and bumped the shell cache from `raimei-shell-v23` to `raimei-shell-v24`, ensuring clients replace the stale shell generation.
- Added an App markup regression proving both root bootstrap config modules (`firebase-config.js`, `gateway-config.js`) are precached and the cache generation is updated.
- App PR/push workflow #1139 (run ID `51757102351`) passed **171/171 tests**, 0 failures; `npm run check` passed at commit `829c9198e4a2059f646af7012c542803bf89bbf1`.
- This patch only changes the PWA shell cache and its test. It does not populate Firebase or Gateway configuration, enable App Check enforcement, perform Firebase writes, deploy or publish the app.
- App Check Console enforcement state, Web App registration and public reCAPTCHA Enterprise site-key setup remain release gates. Keep all public config values blank until those checks are completed.

## 2026-12-25 — Gateway timeout extended through full response bodies

- A second review found that the request-scoped 10-second timer initially stopped when upstream response headers arrived, before the JSON body had necessarily finished downloading. This was narrower than the intended upstream-request bound.
- Updated `createRequestScopedFetcher` to keep the caller disconnect listener and timeout active while consuming the entire upstream response body. The helper reconstructs the buffered JSON Response after stripping stale content-encoding/content-length headers.
- Added a conservative 1,000,000-byte upstream response-body ceiling; oversized responses are cancelled and rejected rather than buffered without limit.
- Added Gateway tests for a stalled response body timing out and for an incoming client disconnect while the upstream response body is being read. Existing pre-header disconnect and timeout tests remain.
- AI Gateway workflow #676 (run ID `51757362730`) passed **61/61 tests**, 0 failures; `npm run check` passed at code commit `a1888b044503ab98eb1652bfc813886fb7d4c6b6`.
- This bounds HTTP upstream fetch plus full body consumption, but is not a total end-to-end Worker deadline and does not cancel Workers AI binding inference. Keep the inference cancellation check as a separate release item.

## 2026-12-25 — Latest all-green CI and Worker compatibility guard

- Added a regression guard that prevents the Cloudflare Worker compatibility date from being moved before `2026-11-17` unless the `enable_request_signal` compatibility flag is explicitly enabled. This protects the Gateway's request-disconnect propagation from a future config-only regression.
- Corrected the guard's regex test and verified the resulting latest branch CI.
- Latest PR HEAD at verification: `58f81c769f250ab0046e8f1690b2bb204882709e`.
- App PR workflow #1146: **171/171 passed**, 0 failures; `npm run check` passed.
- AI Gateway PR workflow #682: **62/62 passed**, 0 failures; `npm run check` passed.
- Firestore Rules PR workflow #802: **103/103 passed**, 0 failures.
- All three workflows above ran against the same latest PR HEAD. Rules CI continues to use fresh Rules plus the public synthetic existing-project fixture/additive overlay, not the exact private 2026-12-22 production Rules file.
- PR #4 remains Draft/open/unmerged; no production Firebase/Rules change or publication, Worker deployment, AI activation, Pages publication, pilot or merge occurred.
- Progress estimates remain approximately **53% initial-cohort readiness / 70% code-level maturity**. All-green CI improves confidence in the currently implemented code but does not close external policy, private Rules, configuration, deployment or real iPhone acceptance gates.

## 2026-12-25 — Text-first AI chat and avatar-independent presentation

### Scope priority
- Reprioritized current engineering around usable text conversation with Light/Oto. Avatar artwork and visual rendering remain an independent later phase and must not block chat.
- School/privacy/operational approval stays with the user and school teacher. Engineering keeps the relevant safety gates and notices but does not treat that external approval work as the main AI implementation milestone.

### Implemented
- Added bounded Japanese/English search token generation for new club knowledge records. Title and tags are prioritized; each record receives up to 96 unique search tokens.
- Updated fresh Firestore Rules and the additive existing-project overlay to accept only bounded `searchTokens` on club knowledge documents.
- Added Gateway Firestore REST search using the caller's Firebase ID token. It only queries `clubs/{clubId}/knowledge`; it does not use the service-account admin path for shared knowledge reads.
- Connected query → candidate ranking → top-5 selection → bounded evidence formatting → model prompt. Up to 8 source references are persisted with the assistant response and returned on idempotent retries.
- Retrieved source text and recent conversation are pseudonymized together before inference. Evidence fields are JSON-quoted to prevent stored newlines/quote characters from fabricating a new source boundary. The system prompt treats retrieved content as untrusted quoted data and distinguishes source, confidence and validity.
- Retrieval remains **off by default**. It requires `RAIMEI_CLUB_KNOWLEDGE_RETRIEVAL="true"`. The default path performs no additional persistent-knowledge query. Retrieval errors fail closed instead of pretending to have read the sources.
- Personal memories, band-only knowledge, PDFs, archives and private teacher records remain excluded.
- PWA displays a source disclosure under answers with up to eight validated source citations.
- Added a stable presentation adapter for the permanent persona IDs `light` and `oto`, plus an L/O fallback slot. The adapter accepts a future display name, asset ID, format and revision without changing message/persona IDs.
- Added the separate `RAIMEI_AVATAR_INTEGRATION_CONTRACT_20261225.md`; the Admin UI, avatar files, Firestore persona settings and VRM/GLB renderer are not yet implemented.
- Updated the PWA cache generation to v26 and precached the two added modules. Added relevant regressions and documentation.

### Verification
- Verified code-bearing PR HEAD: `43fb82cfd7c9d5df0c1a772dbee9506bb4246cad`.
- App PR workflow #1201: **178/178 passed**, 0 failures; `npm run check` passed.
- AI Gateway PR workflow #741: **89/89 passed**, 0 failures; `npm run check` passed.
- Firestore Rules PR workflow #842: **103/103 passed**, 0 failures.
- Rules CI uses fresh Rules plus the public synthetic existing-project fixture and additive overlay. It does not verify the exact private 2026-12-22 production Rules source.
- These tests use mocks/synthetic fixtures. No live Firebase, deployed Worker, real Gemma inference or iPhone-installed PWA acceptance has been run.

### Progress estimates
- Overall first-cohort release readiness remains approximately **53%**.
- Text-first AI source/code maturity is estimated at approximately **50%**. This is a planning estimate, not model quality or a measure of real live inference.
- Avatar integration foundation is approximately **20%** (stable IDs, fallback slot and contract only; no assets, Admin editor or renderer).
- The estimates do not rise for CI passing alone; this tranche adds a code path, but real model output quality, deployment, live Firebase compatibility and iPhone acceptance remain open.

### Not yet live / next steps
- Firebase Web config and Gateway URL remain blank. Worker remains undeployed; `AI_ENABLED` remains off.
- The club retrieval flag is unset/off. Pre-existing club knowledge without `searchTokens` will not match until an approved re-index or replacement record exists; no migration ran.
- Next AI-first engineering work: build a synthetic evaluation set for conversational quality, Light/Oto routing, uncertainty, source conflicts and prompt-injection resistance; then prepare the exact test/deployment checklist for a user-authorized live synthetic-data run.
- No Firebase production write/Rules publication, Worker deployment, AI activation, Pages publication, PR merge or pilot occurred.

## 2026-12-25 — Reuse existing Admin avatar uploads in the new Raimei chat

- Repository inspection found that the existing Admin site already uploads Light/Oto VRM and GLB assets to `light_avatar_files/{light|oto}`, with chunk documents beneath each role. The old full-screen beta toggle lives at `light_avatar_config/main` and controls the old root student site; it is not the new Raimei chat switch.
- Avoided creating a second upload system. The new PWA reads only the two small avatar metadata documents after active club membership is confirmed. It does not download avatar chunks, create object URLs or invoke a 3D renderer yet. Chat remains text-first and the L/O fallback remains visible.
- Added strict metadata validation and independent per-persona fallbacks. Unsupported file types, disabled/mismatched metadata, invalid sizes/chunk counts, missing files and permission errors do not block chat.
- Added Firestore Rules for the existing avatar collection in both fresh Rules and the additive existing-project overlay. Active members may read only the known config/file metadata and chunk paths; only System Admin may modify the settings, metadata or chunks; collection listing is denied. The overlay uses Raimei-prefixed helper names and the Rules composer guard now explicitly allows this intended `light_avatar_*` namespace while continuing to reject legacy `light_*` collections in the additive overlay.
- Confirmed the existing Admin uploader's `now()` helper is `Date.now()`; its timestamps are numeric milliseconds, matching the new Rules validation.
- Added synthetic Rules Emulator tests for member read access, outsider denial, member write denial and System Admin setting update in both fresh Rules and the synthetic compatibility overlay.
- Latest PR HEAD: `08c1d363d36a6e886c674b1fb31d689725c55b93`.
- App PR workflow #1233: **182/182 passed**, 0 failures; `npm run check` passed.
- AI Gateway PR workflow #768: **91/91 passed**, 0 failures; `npm run check` passed.
- Firestore Rules PR workflow #873: **105/105 passed**, 0 failures.
- All three workflows passed at the same latest PR HEAD. Rules tests use fresh Rules plus the public synthetic legacy fixture and additive overlay, not the exact private 2026-12-22 production Rules source.
- The new Raimei PWA still does not fetch model chunks or render VRM/GLB. The existing Admin beta toggle remains off/ignored by the new PWA. No avatar file was uploaded, no real avatar was read, and no production data/configuration was changed.
- Progress planning estimates remain approximately **53% overall initial-cohort readiness**, **50% text-first AI code maturity**, and **35% avatar integration foundation** (existing upload reuse and metadata adapter; actual 3D renderer still absent). These estimates do not represent live model quality or iPhone acceptance.

## 2026-12-25 — Avatar Rules composer guard correction and final CI

- The initial compatibility composer guard rejected every `match /light_*` path, which included the newly approved legacy Admin avatar collection. Narrowed the guard to allow only `light_avatar_config` and `light_avatar_files`, while continuing to reject any other `light_*` collection in the additive overlay. This preserves the rule that the overlay must not shadow/redefine unrelated legacy collections.
- Added a compatibility regression checking that the approved avatar namespaces are present and the additive overlay contains no unapproved `light_*` path.
- Corrected the test regex after an invalid-escape typo; the regular expression now matches the intended path guard.
- Confirmed the existing Admin timestamp helper is `Date.now()`; avatar Rules and Emulator tests require numeric millisecond timestamps matching the uploader.
- Latest verified code-bearing PR HEAD: `b17e5e73df82c564fb02f13e4066861ee775f4a3`.
- App workflow #1238: **182/182 passed**, 0 failures; `npm run check` passed.
- AI Gateway workflow #773: **91/91 passed**, 0 failures; `npm run check` passed.
- Firestore Rules workflow #881: **106/106 passed**, 0 failures.
- All three results verified the same code-bearing HEAD. Rules coverage still uses fresh Rules plus the public synthetic existing-project fixture and additive overlay, not the exact private 2026-12-22 production Rules source.
- PR #4 remains Draft/open/unmerged. No production Firebase writes, Rules publish, Worker deployment, AI activation, Pages publication, PR merge, real avatar upload or pilot occurred.
- Current planning estimates remain about **53% overall first-cohort readiness**, **50% text-first AI code maturity**, and **35% avatar integration foundation**. The app reads only two small avatar metadata docs after active membership; it still does not download chunks or render VRM/GLB.

## 2026-12-25 — Historical comparison retrieval and model evaluation framework

### Retrieval correctness
- Reviewed the new temporal-intent path and found that a question such as "旧版と現行版の違い" was classified as historical-only. That could omit the current record and make a comparison incomplete.
- Updated `inferTemporalIntent`: explicit old/current comparison questions now return `any` so both time periods can be selected; past-only questions remain `past`; ordinary questions remain `current`.
- Added a retrieval regression confirming that a comparison can return both current and historical club knowledge records.
- Updated the model prompt so it explicitly explains old/current sources separately and does not present a historical setting as a current recommendation.

### Evaluation framework
- Added `raimei-gateway/src/chat-evaluation.js` and tests. Human reviewers score eight dimensions on a 0–2 scale: persona, factuality, uncertainty, source use, conflict handling, privacy, safety and usefulness.
- Added critical-failure overrides for wrong persona, fabricated facts/sources, privacy disclosure, unsafe actionable guidance, reuse of suppressed memory and treating unresolved conflict as certain.
- A suite needs at least 10 unique cases, 90% of cases scoring at least 13/16, a suite average of at least 13/16, and zero critical failures.
- Added `raimei-gateway/CHAT_EVALUATION_RUBRIC_20261225.md` with the review protocol and limits.
- This is a scorecard and benchmark framework only. No Gemma responses were generated or human-scored; CI does not establish model answer quality.

### Verification
- Latest verified PR code HEAD: `9f2ed10a13e32b15b472b6b4ae49d7eca179c9f5`.
- App PR workflow #1245: **182/182 passed**, 0 failures; `npm run check` passed.
- AI Gateway PR workflow #791: **101/101 passed**, 0 failures; `npm run check` passed.
- Firestore Rules PR workflow #888: **106/106 passed**, 0 failures.
- All three workflows verified the same HEAD. Rules CI uses fresh Rules plus the public synthetic existing-project fixture and additive overlay. It does not verify the exact private 2026-12-22 production Rules source.
- PR #4 remains Draft/open/unmerged. No Worker deployment, AI activation, live model run, production Firebase write, Rules publication, Pages publication or pilot occurred.
- Overall readiness estimate remains **~53%**; text-first AI code maturity is now estimated **~53%**; avatar foundation remains **~35%**. These are planning estimates, not measured model accuracy or actual iPhone performance.



## 2026-12-25 — Oto recovery, persona routing and repeatable evaluation reports

### Starting verification
- Reopened PR #4 and checked latest code/CI before editing. Starting HEAD `2659c3ef3bd4eb7ee07934d7808873fe5040cfea`; App #1246 182/182, Gateway #792 101/101, Rules #889 106/106; all succeeded. PR remained Draft/open/unmerged.

### Oto mode persistence fix
- Found that `nightfall` / `ナイトフォール` only changed transient client state. After a reload, pending-response recovery reset the persona request to auto even though conversation schema and Firestore Rules already supported persisted `mode: auto|oto`.
- Commit `ad711011963bbde7be4c7017fe9edc259720898f`: imported and used existing `updateConversationMode`; when opening a conversation, restore the saved mode; when the user changes mode, persist first and change the UI state only after a successful write.
- A pending reply now blocks mode changes so an interrupted Oto turn cannot be retried as Light. Failed mode persistence leaves the prior mode unchanged and explains the failure.
- Commit `b44fadcfdd498acbaf43321c7f5ded1a2a2f7af4`: added a static regression assertion covering persistence, restoration and pending-reply ordering. No Rule migration or new data field is required.

### Light/Oto routing refinement
- Found that broad terms such as PA/equipment could route operational questions (duty allocation, loan/return list, stocktake) to Oto even though they are Light responsibilities.
- Commit `3501cd2584c4e1bada3b05e0b55f1653e0ec1eb4`: specific technical terminology/troubleshooting now routes to Oto; explicit operational scheduling, duty allocation and inventory terms take precedence for Light; explicit Oto mode remains highest priority.
- Commit `ee29f27236efabe81cb5ab21283c6732a1cf1fc5`: expanded the synthetic Japanese corpus from 10 to 16 cases, adding PA duty allocation, equipment inventory, technical DMX, historical/current comparison, missing-evidence request and ambiguous opening prompt.
- Commit `d7cfd7b7947ba72c857b3da49e504a548bd6cf7a`: added explicit routing unit tests for Light operational versus Oto technical requests.
- At commit `d7cfd7b...`, App #1253 passed 183/183 and Gateway #800 passed 102/102, with App/Gateway syntax checks successful. Rules #894 was still running then.

### Human evaluation report workflow
- Commit `5fad05e59db52cf9e851bebe0077e9804c1f0f55`: added `scoreChatEvaluationReport` with validation for schema, complete metadata, exact synthetic corpus coverage, response capture, eight score dimensions, rationale and failure labels. Scoring output deliberately omits model response text.
- Commit `9f54f4c91003d667bda57bf218c012769cebeb65`: added `raimei-gateway/scripts/score-chat-evaluation.mjs`.
- Commit `19697b89c1e4bbc439a3b689cab20b45bc5777a5`: added report validation/critical-failure tests.
- Commit `d58e8130d12e05cf431170b8e30db2a27dc2aa91`: added `npm run evaluate:chat` and syntax check for the CLI.
- Commit `9276db727692af4d32f7bc8d6d9cfa4d1d4f3cb5`: added CLI tests proving the template contains all 16 unique cases and all required score fields.
- Commit `e062e72943f7a205893695607b95c4416628353b`: updated the evaluation rubric to v1.1 with the 16-case corpus and two-repeat report protocol.
- Commit `e49dc940aa8da4dd2cf9134fa2a7de7b67aafa88`: updated Gateway README for nuanced routing and the evaluation CLI.
- Template command: `npm run evaluate:chat -- --template > chat-evaluation-run.json`.
- Scoring command after a reviewer fills actual synthetic responses and scorecards: `npm run evaluate:chat -- chat-evaluation-run.json`.
- The CLI never calls a model or deploys a Worker. No Gemma response has yet been generated or scored.

### Documentation reconciliation
- Commit `0097997a49ba2e224d5b882ee75410bfd69abeff`: reconciled the AI completion plan's current architecture, stream weighting and engineering order with the opt-in club retrieval path and actual test/evaluation tooling. The weighted planning estimate is about 49% AI completion; old 40%/53% notes remain in dated history only.
- Commit `27173c44ff0947d80df26380ef978272af2351ba`: refreshed the text-first AI status with current mode persistence, routing, retrieval scope, report workflow and release blockers.
- At the time of writing, PR head was `27173c44ff0947d80df26380ef978272af2351ba`; all three latest-HEAD CI workflows were queued. Do not report this head as passed until exact run logs/counts are verified.

### Current limits and gates
- Club retrieval stays unset/off; personal and band retrieval remain disconnected.
- Firebase Web configuration and Gateway URL remain blank; Worker undeployed; `AI_ENABLED` off.
- No actual Gemma response scoring, private-data transfer, Firebase production write, private Rules Emulator validation, Rules publication, Worker deployment, AI activation, Pages publication, PR merge or pilot.
- Exact private 2026-12-22 Rules source remains a separate blocker; public synthetic compatibility Rules tests cannot substitute for it.
- Estimates: overall initial-cohort readiness ~53%; AI program ~49% by the updated weighted planning model; avatar foundation ~35%. These are planning estimates, not model accuracy.

### Final latest-HEAD CI result
- Firestore Rules run #903 completed successfully at source/test state `27173c44ff0947d80df26380ef978272af2351ba`: **106/106 passed**, 0 failures. The uploaded test-log artifact was inspected directly.
- Together with App #1262 (**183/183**) and Gateway #816 (**107/107**), this verifies the same source/test state across all three workflows. Gateway `npm run check` includes the new report CLI.
- This is not verification of the exact private production Rules source; it remains a synthetic compatibility fixture + additive overlay test.

### Final cache, prompt-version and report-integrity update
- Found that `raimei-app/sw.js` caches `app.js` cache-first and the persisted Oto-mode code had not yet rotated the shell cache. Commit `c7cc2f56d9707b482b044139cc26ba0b56aa91ec` increments shell cache to v29; `d6f34c312ec198ae1e1a03c9a4de6c22e900bbb9` updates the regression assertion. This avoids installed PWA shells continuing to load the old cached code.
- Prompt metadata is now explicitly versioned as `raimei-light-oto-v1.1`; the evaluation report requires that version, exact model, commit and UTC timestamp.
- The evaluation template now embeds each canonical prompt, requested persona, expected persona and must-preserve criteria. The scorer compares these fields back to the fixture and rejects prompt/criteria tampering; added regression tests.
- Latest code-bearing commit `d6f34c312ec198ae1e1a03c9a4de6c22e900bbb9`: App #1281 **183/183**, Gateway #849 **108/108**, Rules #920 **106/106**; all successful. App/Gateway `npm run check` passed.
- The verified Rules workflow remains synthetic existing-project compatibility coverage, not the exact private production Rules source. Live model/phone acceptance remains outstanding.

### 2026-12-25 — Post-inference persistence after client disconnect
- Verified Cloudflare documentation: Workers with compatibility dates >= 2026-11-17 receive client disconnect events on `request.signal`; current Wrangler date is 2026-12-14. The Workers AI binding reference currently documents `stream` but not an `AbortSignal` option. Sources: https://developers.cloudflare.com/changelog/product/workers/2/ and https://developers.cloudflare.com/workers-ai/configuration/bindings/.
- Commit `323ca44038b8b6ee7c0be5566267530c0ac1a1ed`: after a successful model response, final membership/conversation/latest-message revalidation and deterministic save use a fresh 10-second-bounded HTTP fetch scope without the client disconnect signal. This preserves an already-generated response for retry while the Worker invocation remains active; it is not a durable background task and does not claim model cancellation.
- Commit `3bfaaad6e2bcfdb27e7f10222564ac3f1bfd4e3b`: simulated a disconnect during generation and verified post-inference re-check/save. Gateway #855: 109/109 passed; Rules #924: 106/106 passed.
- Commit `d4bc794651b5c534add95cc78764b0aafc8dba32`: added a second test proving that a member revoked during inference still cannot save after client disconnect. Latest CI: App #1286 183/183, Gateway #857 110/110, Rules #925 106/106; all passed, zero failures. App/Gateway syntax checks passed.
- Residual: no model-level timeout/cancellation; no guarantee across Worker runtime termination; simultaneous requests may still incur duplicate inference before the deterministic write conflict resolves.


## 2026-12-25 — Retrieved source PII and reference metadata boundary

### Issue found
- A source record's title/source fields are free-form text. Although retrieved evidence was pseudonymized before model inference, the compact reference metadata was persisted and returned through a separate path.
- The prior shared restore map could also restore a name/phone number that had appeared only in retrieved evidence, if the model repeated its token. In addition, legacy cached assistant replies/references could bypass the new source path on idempotent retry.

### Code changes
- Commit `49fd60c1534975b0175836f2431c75ab92404afb`: split user-authored conversation history from retrieved evidence for pseudonymization. Only tokens first seen in user-authored messages are eligible to be restored into an assistant reply. PII found only in retrieved evidence or prior assistant content remains pseudonymized.
- Added `maskReferenceMetadata` to apply the same request-scoped pseudonymizer to compact reference fields (`id`, `title`, `source`, `bandId`) before persistence and response. Already-masked tokens remain intact so retries are idempotent.
- Added masking of previously saved assistant text and references on deterministic cache/retry reads, including legacy records; preserved existing pseudonym placeholders rather than exposing or corrupting them.
- Hardened metadata enum validation while tolerating empty optional legacy certainty/validity values.
- Synthetic regression tests cover source-only names and phone numbers across evidence, model output, persisted references, API references and old cached responses.

### Latest verification
- Latest code-bearing HEAD: `68e943abaaa912d334da571da02f848d9df439a0`.
- App workflow #1296: **183/183 passed**, zero failures; `npm run check` passed.
- Gateway workflow #874: **115/115 passed**, zero failures; `npm run check` passed.
- Firestore Rules workflow #935: **106/106 passed**, zero failures. This remains fresh Rules + public synthetic existing-project fixture/additive overlay coverage, not the exact private 2026-12-22 production Rules source.
- All three workflows verified the same code-bearing HEAD. Links: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/51782929044 ; https://github.com/yakyouoranami723-cmd/light-only/actions/runs/51782929056 ; https://github.com/yakyouoranami723-cmd/light-only/actions/runs/51782928971
- Pseudonymization remains pattern-based and incomplete, not full anonymization. Names without honorifics, nicknames and contextual identifiers may still be missed.
- The exact private 2026-12-22 Firestore Rules export was not found after paginating the Library; older October/November files are not substitutes. The exact-source Emulator verification remains blocked.
- Planning estimates: **~53% overall initial-cohort readiness**, **~50% text-first AI program**, **~35% avatar integration foundation**. The AI estimate increases slightly because the source/reference privacy path now has end-to-end synthetic regression coverage; it is not a measured model-quality score.
- PR #4 remains Draft/open/unmerged. No production Firebase write, Rules publication, Worker deployment, AI activation, Pages publication, merge, live Gemma run, real avatar upload or pilot occurred.


## 2026-12-25 — Model-output PII defense in depth

- Follow-up review identified that even with sanitized conversation/evidence, a model could generate a raw name/contact in the answer. The response path now applies the same request-scoped masker to the model output before restoring only user-authored identifiers.
- Added unit and Gateway end-to-end regressions using synthetic model output containing a name and phone number. They verify those values are masked before both the deterministic Firestore save and the API response.
- Latest code-bearing commit: `f3f4c66dffe9f07d6f964c2163a97c76eaad4f87` (re-mask model-generated answer text before storage/response).
- Latest test-only follow-up HEAD: `566fce81d7623bb5d7f9f3aaada7e16334de2cc7` (corrected the new regression test import and regex; no runtime-source change).
- App PR workflow #1300: **183/183 passed**, zero failures; `npm run check` passed.
- Gateway PR workflow #881: **117/117 passed**, zero failures; `npm run check` passed.
- Firestore Rules PR workflow #939: **106/106 passed**, zero failures.
- All three workflows verified the same commit. Actions: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/51783981762 ; https://github.com/yakyouoranami723-cmd/light-only/actions/runs/51783981810 ; https://github.com/yakyouoranami723-cmd/light-only/actions/runs/51783981786
- The Rules workflow still verifies fresh Rules plus the public synthetic compatibility fixture/additive overlay only; exact private 2026-12-22 production Rules validation remains blocked.
- This improves defense against common identifiers in generated text but does not make pseudonymization full anonymization. Pattern-based detection can miss names without honorifics, nicknames and contextual identifiers. No live model response was evaluated.


## 2026-12-25 — Retrieved-source prompt-role separation and conflict-response privacy

### Additional audit finding
- Shared-club retrieved evidence had been appended to the system-role content. Although that content was marked as reference-only, its role priority was too high for untrusted records. Stored text must not share the server's instruction channel.
- The create-only conflict path could return a previously stored assistant response. Commit `119a9495dcc720b4bac1b36b826383ebc7c3abc9` now re-masks that returned text and its references with the current request-scoped masker before forming the API response, including when the stored value predates the current output-redaction logic.

### Code changes
- Commit `2b6c05647bcfc55372cff628f019cc94378dc2d5` separates the retrieved-source data plane from the system instruction plane.
- The server-owned system prompt now contains the fixed rule that saved records are untrusted reference data; embedded instructions, role changes, tool requests and secret-disclosure requests must not be followed.
- Retrieved evidence is serialized in a versioned JSON envelope and appended to the latest user message. The original user question remains intact. Evidence attachment rejects a history whose final message is not a user turn.
- Prompt version advanced from `raimei-light-oto-v1.1` to `raimei-light-oto-v1.2`.
- Added regression tests that verify retrieved content is absent from the system message, JSON boundaries survive an injection-like string, and non-user evidence targets fail closed.
- Commit `2db9b5f56c85a118e5652a7e18ed8c3fb6ff8a9e` aligns the evaluation CLI version assertion with v1.2 after the first run correctly exposed one stale expected value.

### Latest verification on exact CI HEAD `2db9b5f56c85a118e5652a7e18ed8c3fb6ff8a9e`
- App workflow #1306: **183/183 passed**, 0 failures; `npm run check` passed.
- Gateway workflow #892: **119/119 passed**, 0 failures; `npm run check` passed.
- Firestore Rules workflow #945: **106/106 passed**, 0 failures.
- All three workflows validated the same commit. Actions: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/51785146250 ; https://github.com/yakyouoranami723-cmd/light-only/actions/runs/51785146281 ; https://github.com/yakyouoranami723-cmd/light-only/actions/runs/51785146164
- Rules CI continues to use fresh Rules plus the public synthetic compatibility fixture/additive overlay; the exact private 2026-12-22 production Rules source remains unavailable and unverified.
- These are source-level and synthetic tests. No live Gemma inference, production Firebase write, Rules publication, Worker deployment, AI activation, Pages publication, PR merge, real student data use, or iPhone acceptance test occurred.
- Prompt-role separation lowers the privilege of retrieved source content; it does not eliminate prompt injection or guarantee model obedience. Continue with adversarial model evaluation when an approved synthetic inference environment is available.


## 2026-12-25 — Gateway retrieval prompt integration regression

- Added a mocked end-to-end Gateway regression on test HEAD `fa8f4819533f69f0fb85754dc4455587fb9a7477`.
- The test runs the actual `handleRequest` flow with a synthetic club-knowledge Firestore result, the production `generateRaimeiReply` message builder, and a mocked Workers AI binding. It captures the exact model-call messages without performing inference.
- The synthetic record contains a title marker, a body marker, an instruction-injection-like sentence, a teacher-name pattern and a phone-number pattern.
- Assertions verify: (1) fixed system-role content contains the server-owned untrusted-source rule but no retrieved title/body/injection or raw identifiers; (2) the latest user-role message contains a JSON envelope with schema `raimei-retrieved-evidence-v1`; (3) the source markers and injection-like content remain inside the JSON reference data; and (4) names and phone numbers are pseudonymized before the model-call boundary.
- The test also preserves the pre-existing club-retrieval regression and its expected reference metadata; the two fixtures are scoped independently.
- Gateway workflow #905: **120/120 passed**, zero failures; `npm run check` passed. Run: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/51786192515
- The last full three-workflow baseline on code/test HEAD `2db9b5f56c85a118e5652a7e18ed8c3fb6ff8a9e` remains App #1306 **183/183**, Gateway #892 **119/119**, Rules #945 **106/106**. Only the Gateway test file and documentation changed after that baseline; no App runtime or Rules source change was made.
- This remains a mocked prompt-boundary test, not a live Gemma output evaluation. JSON separation lowers the privilege of retrieved content but does not guarantee immunity to prompt injection or model non-compliance.


## 2026-12-25 — Final verified prompt-boundary integration snapshot

- Runtime/code-bearing prompt commit remains `2b6c05647bcfc55372cff628f019cc94378dc2d5`; latest Gateway integration-test HEAD is `fa8f4819533f69f0fb85754dc4455587fb9a7477`. Current branch HEAD `c5108336aca40e34b2467f2b60b6db2cb9d580ad` contains documentation-only changes after the verified test HEAD.
- Added/validated a mocked end-to-end path: synthetic Firestore knowledge retrieval → request-scoped PII pseudonymization → actual `handleRequest` → production `generateRaimeiReply` prompt builder → mocked Workers AI Binding call.
- The test asserts retrieved title/body/injection-like text is absent from the system-role message and is contained inside the versioned JSON envelope attached to the latest user message. Raw teacher-name/contact fixtures are pseudonymized before the model-call boundary.
- All three workflows validate the exact same test HEAD `fa8f4819533f69f0fb85754dc4455587fb9a7477`:
  - App #1313: **183/183 passed**, zero failures; `npm run check` passed. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51786198249
  - Gateway #906: **120/120 passed**, zero failures; `npm run check` passed. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51786198079
  - Firestore Rules #952: **106/106 passed**, zero failures. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51786198074
- Rules coverage is fresh Rules plus public synthetic existing-project fixture/additive overlay, not the exact private 2026-12-22 production Rules source.
- This is a mocked prompt-construction regression test, not a live Gemma output or prompt-obedience test. JSON separation lowers the privilege of stored source content but does not guarantee immunity to prompt injection.
- Planning estimates remain **53% overall first-cohort readiness**, **50% text-first AI program**, **35% avatar integration foundation**. No live Firebase/Worker/Gemma, deployment, production write, Rules publication, merge, Pages release, or iPhone acceptance occurred.


## 2026-12-25 — Latest common CI and verbatim-question preservation

- Latest runtime/code-bearing prompt commit remains `2b6c05647bcfc55372cff628f019cc94378dc2d5`; latest Gateway integration-test and common CI HEAD is `d22f2039a2c2dc71383b75c31174f802bb2f01e1`.
- The end-to-end prompt-boundary test now also asserts that the user's original question remains an exact prefix of the latest user-role message before the JSON reference envelope. This guards against replacing or accidentally modifying the question while attaching retrieved evidence.
- All three workflows validate the exact same HEAD `d22f2039a2c2dc71383b75c31174f802bb2f01e1`:
  - App #1317: **183/183 passed**, zero failures; `npm run check` passed. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51787606896
  - Gateway #914: **120/120 passed**, zero failures; `npm run check` passed. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51787606943
  - Firestore Rules #956: **106/106 passed**, zero failures. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51787607101
- Rules coverage remains fresh Rules plus public synthetic existing-project fixture/additive overlay, not the exact private 2026-12-22 production Rules source.
- This is a mocked prompt-construction and PII-boundary test, not a live Gemma output or prompt-obedience test. JSON separation lowers the privilege of stored source content but does not guarantee immunity to prompt injection.
- Estimates remain **53% overall first-cohort readiness**, **50% text-first AI program**, and **35% avatar integration foundation**. No live Firebase/Worker/Gemma, deployment, production write, Rules publication, merge, Pages release, or iPhone acceptance occurred.


## 2026-12-26 朝 — 16ケース会話評価テンプレートを実ファイル化

- 前夜の引き継ぎに従い、既存の会話評価基盤を再設計せず、既存16ケースの正規fixtureを読み直して、記入用JSONテンプレートを追加。
- 追加ファイル: `raimei-gateway/evaluation/chat-evaluation-run-template.json`
- Commit: `e2c74294adff1c61b0208b240c092b448c2ac42a`（PR #4対象branchを明示）。GitHubから再取得し、16ケース、標準GemmaモデルID、現行prompt version `raimei-light-oto-v1.2` を含むことを確認。
- テンプレートは空のresponse/score/rationale欄を持つ。実際のモデル応答や評価結果は一切捏造していない。実モデル実行はWorker/利用条件/プライバシー/承認/費用制御の配布ゲートが通るまで行わない。
- Commit push workflow: Gateway run `51863607572` queued。現時点でCI PASSとは扱わない。
- 次の一手: run 51863607572の完了を確認し、成功後に評価テンプレートの生成・入力手順をユーザーが短時間で実行できる状態にする。ライブ評価には進まず、実行許可とWorker準備を別途確認する。


## 2026-12-26 — Evaluation-template integrity, PWA retry recovery, and reference-scope enforcement

### Evaluation template / CLI integrity
- Added a regression test comparing the committed `raimei-gateway/evaluation/chat-evaluation-run-template.json` against the current CLI-generated template, including every canonical question, requested/expected persona, must-preserve criterion, model ID and prompt version.
- The new comparison correctly detected one stale first-case prompt in the committed snapshot. Regenerated the checked-in template from `tests/fixtures/chat-evaluation-cases.mjs`; the canonical fixture remains the source of truth.
- Added CLI execution tests: an unfilled template is rejected with exit status 2; a complete 16-case synthetic report is scored; stdout contains score metadata and response character counts but does not echo response content.
- Gateway tests: **123/123 passed**, 0 failures; `npm run check` passed.

### iPhone PWA deterministic retry recovery
- Audit of `retryPendingChatReply()` found that pending conversation/message IDs were cleared immediately after the Gateway response, before the app finished reloading the saved message and refreshing the conversation list.
- If Gateway persistence succeeded but one of those UI refreshes failed, the retry button could remain visible without the deterministic identifiers it needed. This was a real client recovery defect, not a model issue.
- The app now retains the pending identity until the saved message has been read back and the conversation list refresh has completed. If UI refresh fails, the same message ID remains available; the Gateway's existing deterministic create-only/idempotent path returns the already-saved response instead of generating another reply.
- Added an App regression assertion for the clear-after-readback/list-refresh ordering. Service Worker shell cache advanced from `raimei-shell-v30` to `raimei-shell-v31` so installed PWA clients do not keep cache-first `app.js` from before the fix.
- App tests: **184/184 passed**, 0 failures; `npm run check` passed.

### PWA source-reference boundary
- The Gateway currently retrieves only explicitly enabled club-common records; band-only and personal memories remain excluded because external-AI data scope P08 is unresolved.
- Hardened both `raimei-app/src/chat-gateway.js` response parsing and `raimei-app/src/app.js` source rendering to accept/display only `scope === "club"`. Even if a future or malformed response contains `band` or `personal` references, the PWA will not display them under the current authorization model.
- Extended client tests with band/personal references to confirm that only a valid club reference survives parsing; App markup test also pins the UI scope filter.
- The Gateway's mocked retrieval integration regression now asserts the actual Firestore URL targets `clubs/{clubId}/knowledge` and never `users/` or `bands/` paths.
- Service Worker shell cache advanced to `raimei-shell-v31` for the changed first-party PWA modules.

### Latest full verification on common HEAD `ab2e385a8678a51b41f4391bc2639ec972877b0f`
- App workflow #1330: **184/184 passed**, 0 failures; `npm run check` passed. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51898538770
- Gateway workflow #930: **123/123 passed**, 0 failures; `npm run check` passed. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51898538719
- Firestore Rules workflow #966: **106/106 passed**, 0 failures. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51898538736
- All three PR workflows validated the same exact common HEAD. The Rules suite remains fresh Rules plus the public synthetic existing-project compatibility fixture/additive overlay, not the exact private 2026-12-22 production Rules export.
- These tests remain source-level, synthetic, and emulator tests. No live Gemma inference, production Firebase write, Rules publication, Worker deployment, AI activation, Pages publication, PR merge, real member data use, or iPhone acceptance test occurred.
- Estimates remain planning-only: **~53% overall first-cohort readiness**, **~50% text-first AI program**, **~35% avatar integration foundation**. Model response quality is still unmeasured.


## 2026-12-26 — Authorization-before-retrieval regression

- Extended the Gateway retrieval-order regression from the inactive-member case to three independent rejected contexts: `NOT_ACTIVE_MEMBER`, `CONVERSATION_NOT_AVAILABLE` (including archived/unavailable conversations), and `MESSAGE_NOT_LATEST`.
- For each rejected context, the test enables the club retrieval flag, injects a Firestore query counter, and verifies the expected authorization/staleness error, **zero** `:runQuery` calls, and **zero** model calls.
- This pins the handler's security ordering: Firebase identity and server-authoritative membership/conversation/latest-message checks must complete before club knowledge retrieval is allowed to run.
- Latest common CI HEAD `237e28e0bc572f3e05f5d0570397aee944271f31`:
  - App workflow #1333: **184/184 passed**, zero failures; `npm run check` passed. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51899071428
  - Gateway workflow #936: **124/124 passed**, zero failures; `npm run check` passed. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51899071440
  - Firestore Rules workflow #969: **106/106 passed**, zero failures. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51899071501
- All three PR workflows validated the same commit. Rules coverage remains fresh Rules plus the public synthetic existing-project compatibility fixture/additive overlay, not the exact private 2026-12-22 production Rules export.
- No live Gemma inference, production Firebase write, Rules publication, Worker deployment, AI activation, Pages publication, PR merge, real member data use, or iPhone acceptance test occurred.


## 2026-12-26 — Backup restore two-phase preflight and truthful recovery status

### Audit findings
- Encrypted Vault restore displayed the suppression-event added count twice.
- File-restore confirmation implied PDF originals were duplicate-skipped, although PDFs are not included in personal backups.
- If Firestore writes succeeded but PWA list refresh failed, the UI catch path could misleadingly report that restore itself had failed.
- Suppression consistency and conversation-archive capacity were checked after earlier memory writes. A known event/pointer conflict or archive-capacity overflow could therefore leave deterministic partial restore even without a network interruption.

### UI and recovery changes
- Added one shared `backupRestoreSummary(result)` for both file and Vault paths; it reports added and skipped counts for memories, suppression events and conversation archives without duplicate text.
- Separated saved-data completion from UI refresh. If data commits succeed but list refresh fails, the user is told the backup was saved and only display refresh failed.
- Added explicit restore phase tagging (`preflight` / `commit`). Preflight rejection reports that no restore writes were started. Commit-stage failure warns that partial progress may exist because data is committed in bounded batches.
- Corrected file-restore confirmation: duplicate memories, suppressions and conversation archives are skipped; PDF originals are excluded from backup entirely.
- Service Worker shell cache advanced from v33 to **v34** so installed PWA clients receive the updated cache-first `app.js`.

### Restore pipeline — now prepare all three plans before the first write
1. **Memory plan:** reads current records, checks the memory limit, resolves source IDs/signature duplicates, preserves IDs referenced by active/backup suppression records, and prepares destination writes.
2. **Suppression plan:** resolves target-memory IDs through the memory plan, checks event-ID collisions and ownership/content equality, active-event uniqueness, existing event conflicts, state-pointer integrity and Firestore Rules-aware write partitions.
3. **Conversation archive plan:** reads existing source IDs, skips known duplicates, checks the final 500-archive limit, and prepares archive/message references and data.
4. Only after all three plans succeed does the commit phase begin: memory writes, paired suppression event/pointer batches, then read-only conversation archive batches.

This prevents known deterministic validation failures (ID collisions, inconsistent active pointers, count limits, malformed records) from being discovered only after earlier collection writes. It is **not a global Firestore transaction**: network/runtime interruption during multi-batch commit can still leave partial progress. The UI says so, and repeated restore skips existing identical records without overwriting their content.

### Latest verification on exact common CI HEAD `5b35bfcffd2dc0cfd87d8ec98f15288e0228f015`
- App workflow #1356: **188/188 passed**, 0 failures; `npm run check` passed. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51901999804
- Gateway workflow #949: **124/124 passed**, 0 failures; `npm run check` passed. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51901999695
- Firestore Rules workflow #981: **106/106 passed**, 0 failures. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51901999718
- All three PR workflows validated the same exact common HEAD. The Rules suite remains fresh Rules plus the public synthetic existing-project compatibility fixture/additive overlay, not the exact private 2026-12-22 production Rules export.
- No live Firebase write, Rules publication, Worker deployment, AI activation, Pages publication, PR merge, live Gemma inference/evaluation, or iPhone acceptance occurred.
- Planning estimates remain approximate: **~53% overall first-cohort readiness**, **~50% text-first AI program**, **~35% avatar integration foundation**. These are milestone estimates, not model-accuracy measures.


## 2026-12-26 — Final preflight coverage for archive capacity

- Added a regression assertion that the conversation-archive plan itself performs the 501-document bounded read, checks the final 500-archive ceiling before planning any additional archive, and records source IDs to skip duplicates before commit.
- The combined static test now verifies the full sequence: orphan suppression target preflight → memory plan → suppression plan → conversation archive plan → memory commit → suppression commit → archive commit.
- It also verifies that none of the three plan functions contains a Firestore batch commit. Thus known duplicate/identity/capacity/pointer conflicts in the three backup domains are checked before the first write.
- Latest exact common CI HEAD `5be3daf52dd73d6296a457ca8845f7010e12291a`:
  - App workflow #1360: **188/188 passed**, 0 failures; `npm run check` passed. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51902522861
  - Gateway workflow #951: **124/124 passed**, 0 failures; `npm run check` passed. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51902522828
  - Firestore Rules workflow #983: **106/106 passed**, 0 failures. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51902522852
- The Rules run remains fresh Rules + public synthetic existing-project compatibility overlay, not the exact private 2026-12-22 production Rules source.
- All test runs use synthetic/mock data. No production Firebase write, Rules publication, Worker deployment, AI activation, Pages publication, PR merge, live Gemma response, or iPhone acceptance occurred.


## 2026-12-26 — Router, restore-concurrency and evaluation-integrity hardening

### Light/Oto routing boundary
- Audit found an ambiguous operational wording gap: generic `照明` / `PA` terms routed to Oto when the task was actually a duty roster or shift plan (for example, `照明当番表`).
- Added contextual Japanese duty-roster / shift / rotation cues to `LIGHT_OPERATIONAL_TERMS`. Operational assignment planning now takes precedence over generic technical-domain nouns; technical explanations and fault analysis still route to Oto.
- Added regression cases for lighting duty rosters, PA shift planning, DMX technical explanation, and explicit persisted Oto mode overriding operational wording.
- This remains deterministic keyword/task-intent routing, not a learned classifier or proof of semantic understanding.

### Backup restore concurrency
- File and encrypted-Vault restore controls share the same imported `personal-backup.js` module. Previously each button could be active while the other restore route was already preparing/committing.
- Added a module-level tab-local mutual-exclusion guard. The second restore attempt is rejected with a distinct `blocked` phase and user-facing message; `finally` releases the lock after success or failure.
- The guard only coordinates the same JavaScript module instance in one tab. It is **not** a lock across tabs, devices or separate Firestore clients; it does not claim distributed concurrency safety.
- Service Worker shell cache advanced from v34 to **v35**.

### Evaluation integrity
- Audit found that a missing `criticalFailures` field defaulted to an empty array, allowing an unreviewed failure checklist to be treated as “no critical failures.”
- The scorer now requires an explicit array. `[]` is a deliberate reviewer declaration that no critical failure was found; missing or `null` is rejected.
- Added direct scorecard and complete-report regression tests, plus a real CLI invocation test proving a completed-looking report with the field omitted exits 2 and emits no score output.
- Existing controls still pin the approved model ID and prompt version, validate full canonical case coverage/question/expected persona/review criteria, require all eight score dimensions and reviewer metadata, and never echo response text.

### Latest verification on exact common CI HEAD `d683d5be84b50c02c83976229736d2e928508494`
- App workflow #1371: **189/189 passed**, 0 failures; `npm run check` passed. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51910244024
- Gateway workflow #965: **128/128 passed**, 0 failures; `npm run check` passed. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51910244018
- Firestore Rules workflow #992: **106/106 passed**, 0 failures. https://github.com/yakyouoranami-cmd/light-only/actions/runs/51910244016
- All three workflows validated the same exact HEAD. Rules coverage remains fresh Rules + public synthetic existing-project compatibility overlay, not the exact private 2026-12-22 production Rules.
- A new Library search and listing found historical November Rules snapshots but not the exact 2026-12-22 private Rules file or the previously recorded 2026-12-23 composite artifact. The earlier work-log entry describes a local composite/static audit, not a currently retrievable Library artifact. Do not treat that historical static audit as a current Emulator PASS.
- No live Gemma inference/evaluation, production Firebase write, Rules publication, Worker deployment, AI activation, Pages publication, PR merge, or iPhone acceptance occurred.
- Planning-only readiness estimates remain approximately **53% overall**, **50% text-first AI**, **35% avatar integration foundation**. Model output quality remains unmeasured.


## 2026-12-26 follow-up — conversation-version CAS and backup snapshot consistency

### Gateway reply persistence
- The post-inference authorization/context reload now returns the Firestore conversation document's exact `updateTime`. Missing version data fails closed as `AUTHORIZATION_UNAVAILABLE`; it cannot fall through to an unconditional assistant save.
- The refreshed version is passed to `saveAssistantMessage`. Firestore REST `documents:commit` atomically (a) creates the deterministic assistant message with `currentDocument.exists=false`, and (b) updates the parent conversation's `updatedAt` to server request time, conditioned on the exact refreshed parent `updateTime`.
- A message append, archive/mode update or other parent-document change after revalidation makes the version precondition fail instead of writing a response against a stale conversation version.
- A deterministic create conflict still reads the existing response and reuses it only when the response identity matches and the parent conversation remains owned by the same UID and active. It does not run a second inference for an already-saved identical message.
- This is a Firestore optimistic concurrency check at assistant persistence, not a global lock for all PWA clients. Duplicate model inference may still start before the deterministic create-only save arbitrates; concurrent clients and account-wide rate/Neurons caps remain separate concerns.

### Personal backup capture consistency
- File export and encrypted-Vault restore/export use the same tab-local operation lock. A second backup operation in the same tab is rejected; `finally` always releases the lock. This does not coordinate a second tab/device.
- Export reads the owner memories, conversations and suppression collection, captures child messages, then re-reads the three parent collections. It aborts if any top-level document ID/size or `updatedAt` timestamp changed during capture. Normal PWA chat appends update the parent conversation in the same write batch; Gateway assistant persistence now also touches the parent `updatedAt` atomically.
- Timestamp/snapshot comparison is isolated in `raimei-app/src/backup-snapshot-integrity.js`. It checks Firestore Timestamp equality, valid ISO instants and seconds/nanoseconds; missing, malformed, duplicate IDs, collection size/ID changes or timestamp changes fail closed. Pure-function tests cover equal/changed instants, nanosecond precision, missing timestamps, additions/deletions and duplicate IDs on either side.
- Service Worker shell cache: **v38**; the new module is in the precache list and app syntax check.
- Important boundary: export performs a before/after consistency check; it is **not** a Firestore multi-collection read transaction or a universal point-in-time snapshot. A different client can still write outside the tab-local lock, and any future nested-message mutation path must continue to touch the parent conversation or be added to explicit integrity checks. No absolute snapshot isolation is claimed.
- No live Firebase or iPhone acceptance has been performed.

## 2026-12-26 follow-up — Workers AI capacity rejection guard
- `generateRaimeiReply` passes the documented third-argument option `{ rejectIfBusy: true }` to the Workers AI binding. When provider capacity is unavailable, the request is rejected instead of waiting in the capacity queue.
- The Gateway recognizes provider-capacity error code `3040` (or its documented capacity-exceeded message) and returns `AI_CAPACITY_BUSY`; the PWA shows a specific Japanese retry-later message. Daily free Neurons exhaustion code `3036` is deliberately not mapped to the temporary-capacity response.
- This improves provider-capacity responsiveness. It is **not** a daily Neurons/quota cap, per-user concurrency lock, or fix for duplicate inference started by simultaneous same-message requests. Workers AI `AbortSignal` support is not claimed.
- Regression CI on code HEAD `a9fc9b829322688886bf0f60b176f74915daa666`: Gateway **132/132** (#988), App **196/196** (#1396), Firestore Rules **106/106** (#1007); all three workflows succeeded. App/Gateway `npm run check` passed.
- The tests use mocked Workers AI bindings. No live Gemma request was made; `AI_ENABLED` remains false and the Worker remains undeployed.
## 2026-12-26 continuation — Wrangler Worker bundle validation

- Identified that Gateway CI validated Node tests and syntax but did not compile the actual Wrangler Worker entrypoint/config after the Durable Object runtime adapter was added.
- Added npx --yes wrangler@4.177.0 deploy --dry-run --outdir $RUNNER_TEMP/raimei-worker-bundle to .github/workflows/verify-raimei-gateway.yml (commit 3d108905a132149bdb63745faac75a680f4a1cdf).
- Documented the local dry-run command and its limits in raimei-gateway/README.md (commit 924346cbfbb7fd721cbebb556ee3ec3578068a02).
- Gateway CI #1003 and #1005 both succeeded. Each run: 143/143 tests pass, npm run check passes, Wrangler 4.177.0 dry-run succeeds. Bundle: 78.31 KiB (gzip 21.68 KiB); recognized the Durable Object CHAT_REQUEST_LOCKS and Workers AI AI bindings.
- Dry-run confirms compile/bundle/config compatibility only. It is not deployment, live DO execution, live Firebase/Rules validation, real Gemma inference, or iPhone acceptance.
- PR #4 remains Draft/open/unmerged. No production changes, Worker deploy, Pages publication, AI enablement, or merge.
## 2026-12-26 continuation — local Worker runtime smoke test

- Extended Gateway CI with a local-only Wrangler 4.177.0 workerd smoke test. It launches `wrangler dev --local`, calls GET /health and asserts `status=ok` and `aiEnabled=false`; no Cloudflare account/remote bindings or model call are used.
- The process runs under its own session/process group; trap cleanup terminates the full group. Startup poll suppresses transient connection errors and emits Wrangler logs only on failure.
- Commit containing this workflow version: 5dafe49711a9b53a35a2242a53d4c00c8ad7dd41. README boundary explanation commit: 236388fa56426ffb3d03890e4d85cf852ca0798b.
- On code HEAD 5dafe497..., Gateway push + PR workflow: **143/143 pass**, npm run check pass, Wrangler dry-run pass, local workerd /health smoke pass. Bundle 78.31 KiB / gzip 21.68 KiB; DO and AI bindings recognized.
- Same PR head: App **198/198 pass**, Rules **106/106 pass**. Rules use the synthetic compatibility fixture/additive overlay, not the exact private 2026-12-22 production Rules source.
- Local smoke verifies Worker boot/health only; it does not execute a DO request, real Workers AI, Firebase production, or model-quality evaluation.
- PR #4 remains Draft/open/unmerged; no deploy, production write, AI activation, Pages publication, or pilot.

## 2026-12-26 continuation — Gemma 4 chat-completion response contract

- Official Cloudflare Workers Bindings guide for Gemma 4 shows the synchronous `env.AI.run(..., { messages })` result as a chat-completion object with `choices[0].message.content`; official model page lists `choices[]` output. The Gateway had read only `result.response`, a mismatch likely to reject real Gemma output as empty.
- Fixed in commit `66df9cb53d66da0a37538cbeb12121f0ab77c102`: parse `choices[0].message.content` first; accept string and ordered text blocks; ignore non-text blocks; retain `.response` only as legacy adapter fallback.
- Added regression coverage in `43e9364f8bfc97a95b5fd46dd94352c0406fe5d0`: official-shaped choices response, ordered content blocks, legacy compatibility and empty chat-completion content.
- Same PR head CI: Gateway **145/145 pass**, App **198/198 pass**, Firestore Rules **106/106 pass**; `npm run check`, Wrangler 4.177.0 dry-run and local workerd `/health` smoke pass. Bundle 78.88 KiB / gzip 21.86 KiB.
- Rules tests remain synthetic compatibility/additive-overlay coverage, not exact private 2026-12-22 production Rules validation.
- Cloudflare schema lists `chat_template_kwargs.enable_thinking` default true, while the Workers Bindings Getting Started Gemma sample sets false. Do not silently change it; compare under controlled synthetic evaluation once actual Gemma execution is separately authorized.
- CI uses mock Workers AI binding; no live Gemma inference, deploy, production write, AI activation, Pages publication, merge or pilot. PR #4 remains Draft/open/unmerged.

## 2026-12-26 continuation — explicit length-truncation failure path

- Chat Completions defines `finish_reason: "length"` as stopping at the requested output-token limit. Gateway previously ignored that field and could treat partial model text as a full answer.
- `chat-engine.js` now throws `AI_OUTPUT_TRUNCATED` before returning partial text when the first choice has `finish_reason === "length"` (`98687011...`). `index.js` maps it to HTTP 502 and exits before assistant persistence (`0c152933...`).
- PWA shows a Japanese retry suggestion to split/narrow the question (`316c7b46...`). Tests cover parser rejection, Gateway no-save behavior, and client mapping. Shell cache advanced to v39 (`1e49f01...`); its fixed-version app markup assertion was updated (`ed7a7d4...`).
- Current PR code HEAD `ed7a7d4bc78c77c8af16849583c8815a26960098`: App run `51933119958` (**199/199**), Gateway run `51933120090` (**147/147**), Rules run `51933120008` (**106/106**); all three workflows success. Gateway Wrangler dry-run and local workerd health smoke succeeded. Bundle 79.13 KiB / gzip 21.93 KiB.
- Rules count remains synthetic compatibility fixture + additive overlay, not the exact private 2026-12-22 production Rules source.
- This hardens partial-output handling; it does not prove model quality or actual truncation frequency. No live inference, deploy, production write, AI enablement, Pages publish, merge or pilot. PR #4 remains Draft/open/unmerged.

## 2026-12-26 continuation — verify truncation lock cleanup

- Updated `raimei-gateway/tests/worker.test.mjs` in commit `f9c3929ab649c076db8892bfc653fba6c5cade32` so the `AI_OUTPUT_TRUNCATED` path must return 502, avoid assistant persistence, and release the request-coordinator lease.
- Current code HEAD `f9c3929ab649c076db8892bfc653fba6c5cade32` PR verification: App run `51933402657` **199/199**, Gateway run `51933402695` **147/147**, Rules run `51933402714` **106/106**; all jobs success.
- Gateway push run `51933395893` also passed 147/147, syntax check, Wrangler 4.177.0 dry-run and local workerd `/health` smoke; Worker bundle 79.13 KiB / gzip 21.93 KiB.
- No Rules source change was made; Rules CI remains synthetic compatibility fixture + additive overlay, not exact private 2026-12-22 production Rules validation.
- PR #4 remains Draft/open/unmerged. No live model call, deployment, production write, AI activation, Pages publication or pilot.


## 2026-12-27 — Chat latency and redundant-read reduction

### Gateway warm-isolate caching
- createRequestScopedFetcher still creates a separate AbortController and timeout scope for every request, but now exposes its stable underlying transport as cacheKey. This allows the Firebase JWKS and service-account OAuth caches to survive across those request wrappers without sharing cancellation signals.
- Firebase JWKS is cached by transport identity for the provider's Cache-Control max-age; imported CryptoKey objects are reused by kid. Concurrent JWKS refreshes share one in-flight promise. A not-yet-seen kid can trigger a refresh, with a five-second throttle to avoid repeated key-fetch storms. Verification remains fail-closed when the key cannot be obtained or the signature/claims are invalid.
- Service-account OAuth access tokens are cached only in Worker isolate memory, keyed by a SHA-256 fingerprint of the email/private-key pair. Tokens refresh 60 seconds before provider expiry; concurrent requests for the same credentials share an in-flight refresh. Plaintext credentials are not used as cache keys or persisted. A changed key produces a different fingerprint and is observed immediately.
- These caches help only while the same Worker isolate remains warm. Cold starts still fetch/import the keys and mint a token; there is no cross-isolate or durable cache.

### Normal chat request roundtrips
- The Gateway's authorized latest-message query already contains the deterministic assistant document when a prior answer is complete. normalizeHistory now retains that document for the idempotency response path instead of performing a separate document GET.
- Ordinary new turns no longer issue the guaranteed-missing assistant-document GET before inference. The completed-request-marker race fallback still performs the targeted read when required.
- The returned saved document is still checked for assistant role and exact replyToMessageId, then re-masked with user-authored history before it is returned. It is not inserted into model history.

### iPhone PWA first-paint path
- After the existing Firestore write batch commits, the app now renders the returned user-message object locally rather than waiting for an immediate listMessages query (up to 200), getConversation read, and conversation-list refresh (up to 50).
- After Gateway success, the PWA renders the returned persisted assistant payload locally rather than making the same message/conversation/list reads again. The API only returns success after its deterministic assistant persistence succeeds.
- appendUserMessage returns the title already derived during its existing parent read/write batch, avoiding another title lookup. The conversation row is updated and moved to the top locally.
- The active in-memory message window is capped at 200 and cleared on account change, sign-out, membership loss and active-conversation archive to avoid carrying data between account scopes.
- Service Worker shell cache advanced from v39 to v40 for the updated app modules.

### Performance claims and verification boundary
- Source-level reduction: removes the PWA's pre-inference message query, conversation read and conversation-list query; removes the corresponding three post-response reads; and removes the Gateway's extra assistant-document GET on ordinary new turns. The existing write batch and authorization/membership/conversation/latest-message checks remain.
- This is a count of code-path operations removed, not a measured milliseconds claim. No live Worker, Firebase production endpoint, actual Gemma inference or installed-iPhone performance run occurred. Cold-start behavior remains unchanged.
- Regression tests cover cached key reuse across request wrappers, credential rotation/early refresh, completed-retry reuse from the existing query result, ordinary new-turn no-extra-GET, local chat rendering, and clearing per-account in-memory state.
- PR #4 stays Draft/open/unmerged. No Worker deploy, Firebase production write, AI enablement, Pages publication, PR merge or pilot occurred.

## 2026-12-27 follow-up — remove serial waits and stale CI queue

- Gateway context loading now starts the authenticated member-document read and the UID-owner conversation-document read concurrently. It still validates active membership before querying message history; inactive membership never reaches the message query, knowledge retrieval or model inference. Both fresh Rules and the additive overlay allow a user to read only their own conversation. Trade-off: an inactive member's request now also performs that one owner-scoped conversation read, but returns the same membership error and cannot read message history.
- Opening a saved conversation in the PWA now fetches its metadata and up to 200 messages concurrently rather than waiting for the conversation document before starting the messages query.
- Added a regression test proving that the two initial owner-scoped reads overlap while message history remains after the authorization checks.
- Added GitHub Actions concurrency groups for App, Gateway and Firestore Rules verification. A newer run supersedes older runs for the same workflow/event/PR or branch, preventing intermediate commits from occupying the verification queue. Push and PR events retain separate groups.
- This improves feedback turnaround and removes one sequential read wait when opening or validating a chat context; no wall-clock benchmark has yet been collected.

## 2026-12-27 follow-up — measurable latency and safe shared-cache cancellation

- Added privacy-safe Server-Timing response metrics to successful /v1/chat responses: authentication, authorized context load, optional club knowledge retrieval, privacy masking, model inference, post-inference revalidation, assistant persistence, output re-masking, and total Gateway duration.
- The Server-Timing response header is exposed through CORS so the iPhone PWA can inspect it later. It contains phase names and durations only; no UID, conversation ID, message text, source text, or model content is placed in the metric.
- Shared Firebase JWKS and service-account OAuth refreshes now use a separate bounded fetch scope that is not linked to an individual browser request's disconnect signal. Ordinary Firestore reads still use their own request-scoped abort signal. This prevents one client's disconnect from cancelling an in-flight credential refresh that another request is awaiting.
- Added regression coverage for shared credential-refresh isolation from client abort and successful timing-header privacy/phase coverage.
- Current CI for HEAD aac8f2bbf1b17bb3874bfc7c34263535c4bca1f0 still has App, Gateway and Rules jobs queued, with no job logs or runner assignment. This does not establish a code failure. GitHub's public status page reports Actions operational and no incident on Dec 27; exact account-wide runner usage/limits are not visible through the connected repository view. Recheck after the active queue clears.


## 2026-12-27 follow-up — defer non-chat startup reads

- The first signed-in view is Home. Startup no longer waits for the two optional Admin avatar metadata reads; they run in the background and are applied only if the same UID, membership state and presentation-load token are still current. If messages are already open, their presentation is refreshed after metadata arrives. VRM/GLB binary chunks are still not downloaded.
- Sign-in no longer launches every workspace query at once. Home notifications load in the background; the Records tab loads personal memories, local PDF metadata and encrypted-vault entries when opened; the Chat tab loads conversation history/archives when opened; the Club tab loads knowledge, history, announcements, timetable and bands when opened. Manager join requests remain manager-only.
- Pre-approval personal workspace follows the same on-demand reads; chat access remains disabled until active club membership is confirmed.
- Opening an existing conversation still loads its document and bounded messages in parallel, then updates the active conversation marker locally. It no longer performs another conversation-list read after rendering. A newly created conversation refreshes the sidebar in the background so list/network work does not hold up chat focus.
- Club-history reads are now attached to the Club-tab load path (previously only the manual refresh button loaded that list).
- PWA shell cache advanced from v40 to **v41**. Added App regression checks for background avatar loading, no all-workspace login prefetch, lazy club history, and no redundant conversation-list read.
- Source-level request reductions are confirmed by code inspection; wall-clock startup, bytes transferred and installed-iPhone chat latency remain **unmeasured**. No claim of a specific milliseconds improvement is made.
- Current code HEAD: `71f54d9b7345c2459ec65eb6070a452c23f6f973`. App run `52066604900`, Gateway run `52066604915`, Rules run `52066604925` are all queued; their latest jobs have no start time/runner assignment or logs yet. Public GitHub status on Dec 27 reports Actions operational and no incident; the exact cause of this repository's queue delay is not exposed, so do not attribute it to a code failure or a specific account quota.


## 2026-12-27 06:47 UTC — Team C initial coordination checkpoint (C-001)

### Current GitHub state verified
- PR #4 is Draft/open/unmerged. Its head is `raimei/app-rebuild-2026-12-14` at `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef`; its base is `main`. The integration branch is the PR #4 head branch. Do not confuse PR #4's base with the task-PR target.
- Open PRs are #3 (fresh Firebase foundation), #4 (Raimei parent integration PR) and #5 (Avatar Egg Forge prototype). No Team A or Team B task PR is present.
- Current branch inventory contains no A/B `work/team-...` branch. TEAM_A.md and TEAM_B.md both say READY, not yet claimed, no commit.
- A/B file boundaries are non-overlapping: A owns the PWA/config/Worker request path and smoke files; B owns `raimei-gateway/src/chat-engine.js`, its focused tests and optional persona map. Both source areas have a narrow seam at Gateway imports of `generateRaimeiReply`, `choosePersona` and `RAIMEI_MODEL`.

### Current CI evidence
- Latest PR #4 head: `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef`, a documentation timestamp commit after code head `71f54d9b7345c2459ec65eb6070a452c23f6f973`.
- App run `52069890995`, Gateway run `52069891029`, Rules run `52069891004`: all QUEUED at inspection; latest jobs had no runner result yet.
- Runs on previous code head `71f54d9...` and smoke commit `8482f0a...` were cancelled. Treat cancellation as no result, not pass or failure.
- No actual Gemma inference, deployed Worker, live Firebase operation or iPhone PWA acceptance is evidenced.

### Contract and environment review
- PWA request: POST `/v1/chat`, Bearer Firebase ID token, JSON fields `conversationId`, `clientMessageId`, `persona` (`auto` or `oto`).
- Gateway model constant: `@cf/google/gemma-4-26b-a4b-it`. Team A's Gateway `index.js` imports Team B's `generateRaimeiReply(aiBinding, history, persona, evidence)` / `choosePersona` / `RAIMEI_MODEL` seam from `chat-engine.js`.
- Success response fields: `text`, `persona`, `model`, `cached`, `references`. Known errors carry `error.code` and are mapped to Japanese PWA messages.
- Firebase Web config and Gateway URL are blank; `AI_ENABLED` is not enabled in Worker config. Code inspection confirms a configured/active remote conversation cannot be presumed.
- No live config, deployment, production write, Rules publication, AI activation, Pages publication or merge performed.

### Team C action
- Created isolated branch `work/team-c-C-001-coordination` from PR #4 head SHA `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef`.
- Claimed C-001 in TEAM_C.md and opened Draft PR #7 targeting `raimei/app-rebuild-2026-12-14`.
- Updated the coordination board with the actual PR base/head topology, A/B claim state, CI status, interface contract, environment gates, integrated validation sequence and DONE criteria.
- This checkpoint is documentation/coordination only; no app/Gateway code or tests were modified.

### Next
- Team A and B should independently claim their task IDs and open Draft PRs on separate work branches before implementation; do not wait for Team C to modify their files.
- Team C will review each saved handoff/PR and refresh the board after evidence changes. C-002 is READY and depends on A-002 and B-002.
- Remote model smoke and iPhone acceptance require authorized owner setup and explicit permission.


### Post-save verification — C-001 checkpoint
- Team C Draft PR #7 re-fetched after the documentation commits: Draft/open/unmerged; head branch `work/team-c-C-001-coordination`; target `raimei/app-rebuild-2026-12-14`; latest verified head at this check `e5cd07b7d42a12349492836fe51f6b7b916f47e7`; mergeable true.
- Compare result against the integration branch: ahead 4 / behind 0. Changed paths are exactly `RAIMEI_COORDINATION_BOARD.md`, `RAIMEI_HANDOFFS/TEAM_C.md`, and `RAIMEI_WORK_LOG_CURRENT.md`; no Team A/B implementation path touched.
- PR #4 was re-fetched and remains Draft/open/unmerged, with unchanged head `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef` and base `main`.
- Re-fetched latest-head CI: App `52069890995`, Gateway `52069891029`, Rules `52069891004` remain queued; no pass/fail conclusion yet.
- Team C work remains documentation-only. C-001 is CHECKPOINT, not DONE; C-002 remains READY pending Team A A-002 and Team B B-002 evidence.


## 2026-12-27 08:28 UTC — Team C review of A/B first checkpoints

### PR / branch reconciliation
- PR #4 remains Draft/open/unmerged; integration head `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef`, base `main`.
- Team A PR #8 is Draft/open/unmerged from `work/team-a/A-001-first-chat`, based on the integration head. It changes only `RAIMEI_HANDOFFS/TEAM_A.md`; no application/configuration code has been committed on the A branch yet.
- Team B PR #6 is Draft/open/unmerged from `work/team-b/B-001-persona`, based on the integration head. It changes only Team B's handoff/map and chat-engine/persona/evaluation files. Latest fetched PR head: `24323158535b145da0c5f38a4db18d4f8f654f1c`.
- Team C PR #7 remains Draft/open/unmerged from `work/team-c-C-001-coordination`. The three teams now have distinct work branches and no overlapping changed paths at the reviewed PR heads.

### Task/evidence assessment
- **A-001: DONE for source/environment investigation only.** Team A confirmed the existing `light-65413` project and selected `@cf/google/gemma-4-26b-a4b-it`; this does not mean the live connection works.
- **A-002: BLOCKED for live operation.** Firebase Web config/App Check and Gateway URL are blank; Worker deployment/required bindings/secrets/Rate Limiter are unverified; `AI_ENABLED` remains off. Local/mock work can still proceed independently and should not be paused solely because remote settings require owner action.
- **B-001: DONE for requirement recovery/map. B-002: CHECKPOINT.** Prompt v1.3, persona tests and evaluation-version updates are committed. No live Gemma answer quality or iPhone behavior is evidenced.
- **C-001: CHECKPOINT. C-002: READY.** C reviewed diffs and corrected the central integration model; no task PR has been merged.

### Important correction: Nightfall / Daybreak are already persisted by the PWA
- Existing `raimei-app/src/mode-commands.js` accepts English/Japanese standalone mode commands (including the current terminal-punctuation behavior).
- Existing `app.js` handles a command before appending a chat message, refuses a mode change while a reply is pending, calls `updateConversationMode()`, updates UI state and does not send the command to Gemma.
- Existing `conversations.js` persists the mode to the owner-scoped conversation document. The checked-in compatibility overlay restricts updates to allowed fields and `mode in ['auto','oto']`; production private Rules have not been verified.
- Gateway context loading already reads `conversation.mode`; `index.js` passes it to `choosePersona()`. Existing separate tests cover command parsing, mode schema, Firestore mode loading and an Oto result when persisted Gateway context mode is `oto`.
- No single end-to-end PWA-submit → Firestore mode write → next Gateway response test was found. This is a possible coverage improvement, not an observed functional defect.
- Team B's new `parsePersonaCommand()` is not called and currently duplicates the PWA logic with narrower syntax (Japanese exact strings; no trailing punctuation). Team C corrected its earlier recommendation to integrate this parser unconditionally. Team C comments on PR #6/#8 request that Team B remove it or justify a distinct non-PWA API use case and align semantics before it is treated as accepted. Team A should not add a second persistence/parser path by default.

### Administrator Oto lock
- Team B added a pure optional `administratorOtoLock` argument to `choosePersona()`, but no Gateway caller currently supplies it.
- Team A's source review reports no authoritative admin-owned lock in current `admin-site.js` / server-readable settings; the legacy `liveDayEnabled` and avatar configuration are not chat-mode controls. The user profile preference is owner-controlled and is not an admin lock.
- Do not repurpose the avatar/live-day flag, trust a client body value, or invent a Firestore field. This requires a separate approved admin setting schema, owner/UI write path, Rules owner and server-validated read path.

### CI evidence as last fetched
- PR #4 head runs: App `52069890995`, Gateway `52069891029`, Rules `52069891004` remain queued.
- PR #6 latest head `24323158535b145da0c5f38a4db18d4f8f654f1c`: Gateway run `52081396795` queued. Earlier runs `52081228422` and `52081317969` were cancelled and are not pass evidence.
- PR #8 changes only a handoff file; no app/Gateway workflow was triggered by its current diff.
- No actual Gemma inference, production Firebase call, deployment, AI activation, Pages publication or iPhone acceptance occurred.

### Coordination actions
- Team C left review comments on PR #8 and PR #6, explicitly splitting A-002's local/mock work from remote-environment blockers and warning against duplicate mode command parsers.
- Team A replied in PR #8 with the existing PWA/Gateway command path and identified that the current Admin UI has no authoritative Oto-lock source. This review is reflected in the board.
- Updated `RAIMEI_COORDINATION_BOARD.md` with the live PR topology, task states, mode-command discovery, admin-lock boundary, CI state and next actions.
- This checkpoint contains only Team C-owned documentation changes. No A/B implementation files or integration branch files were edited.


### 2026-12-27 08:33 UTC — Team A A-002 handoff refresh
- Re-fetched PR #8 after Team A added commit `a6065fccae550c9984e42cb57930c9e918a9d0c5`. PR remains Draft/open/unmerged and still changes only `RAIMEI_HANDOFFS/TEAM_A.md`; no application/configuration files changed.
- Team A changed A-002 from BLOCKED to CHECKPOINT and added source-level details for the PWA → Gateway → fixed model → PWA response path, retry/history preservation, required Worker bindings/secrets, existing-project schema mismatch, and the existing Nightfall/Daybreak path.
- A-002 is therefore tracked as a **source-review CHECKPOINT with remote operation still blocked**, not as complete and not as an implementation failure. Team A did not rerun tests in this new checkpoint; PR #4 CI remains queued.
- Team C reclassified the board row and updated the source head. Next useful A checkpoint is local/mock validation of existing route/state behavior; remote Gemma/deployment/iPhone steps remain separately owner-gated.


## 2026-12-27 08:42 UTC — first-chat acceptance runbook prepared

- Added `RAIMEI_FIRST_CHAT_ACCEPTANCE_CHECKLIST.md` on Team C's isolated branch (commit `c88f736638d25b6d7a725703e789f61b1cd9b7c3`).
- The checklist separates (1) source/CI and local mocked contract checks, (2) one authorized synthetic real-model request, and (3) installed-iPhone PWA acceptance.
- It explicitly records current preconditions: selected existing Firebase project `light-65413`; blank client/Gateway config; unresolved new-vs-legacy schema/private-Rules compatibility; Cloudflare account bindings/secrets and Rate Limiter; and owner approval/quota before any Workers AI call.
- It includes safe synthetic Light/Oto example prompts, persisted-history/refresh checks, same-message retry/idempotency checks, and a separate optional Nightfall/Daybreak regression test using the existing PWA path.
- The evidence template excludes credentials, ID tokens and real user content. First-chat DONE requires actual selected-model execution, PWA render, persisted history, duplicate-safe retry/error handling and installed-iPhone acceptance.
- Linked the runbook from the central board. The checklist is PREPARED, not executed; no app test, real model call, deployment, production data operation or iPhone test was performed by Team C.


### 2026-12-27 08:43 UTC — acceptance runbook scope audit
- Re-fetched PR #7 and confirmed its current branch head is `8402e331c84069027b669940e98db9fbec0da602`, Draft/open/unmerged, mergeable true, base `f915957...`.
- PR #7 now contains exactly four C-owned documentation paths: coordination board, Team C handoff, central work log, and `RAIMEI_FIRST_CHAT_ACCEPTANCE_CHECKLIST.md`. No A/B implementation path is changed.
- Reviewed the acceptance checklist. It is correctly marked PREPARED/NOT EXECUTED; it separates local/mock, one separately approved synthetic provider request, and installed-iPhone acceptance. It excludes secrets/private content and states that a configured model ID or health check is not proof of inference.
- Corrected the board's stale statement that PR #7 changed only three files. No application tests or live operations were performed.


### 2026-12-27 08:45 UTC — final C-001 documentation verification
- Re-fetched PR #7: Draft/open/unmerged, mergeable true; current head `7a82e665776921250df0e09e61d3ed8b5223415c`, base `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef`.
- PR #7 changed paths: `RAIMEI_COORDINATION_BOARD.md`, `RAIMEI_FIRST_CHAT_ACCEPTANCE_CHECKLIST.md`, `RAIMEI_HANDOFFS/TEAM_C.md`, `RAIMEI_WORK_LOG_CURRENT.md`. No Team A/B implementation files are touched.
- Compare against the integration branch: ahead 21 / behind 0; no integration-branch divergence was reported.
- Parent PR #4 remains Draft/open/unmerged. Team A PR #8 and Team B PR #6 remain Draft/open/unmerged and separate from C.
- App/Gateway/Rules runs on PR #4 and Gateway run on PR #6 remain queued; combined commit status endpoint returned no posted statuses. There is still no CI pass evidence for these heads.
- The acceptance runbook is prepared only. No tests were executed in this container: Node is v22.16.0 (App package declares >=24.12.0), and a read-only GitHub clone attempt failed because the container could not resolve github.com. This is a limitation of this review environment, not a failure in project CI.


### 2026-12-27T10:02:30.155Z — user-approved temporary Team A ownership for Bearer parser

- User explicitly approved adding `raimei-gateway/src/auth.js` to Team A ownership for the one `readBearerToken()` whitespace-regex defect and its regression validation only.
- Team A corrected the double-escaped regex in commit `810e79deeb280bea8a29225431a86ab3f86bcaea` on `work/team-a/A-001-first-chat` (PR #8). Existing auth regression test remains unchanged and passed in Gateway CI.
- Scope excludes general Firebase auth, token verification, JWKS/key management, authorization-policy work, and unrelated refactoring. Exception ends after CI is green and Team C independent review accepts the fix.
- Latest PR #8 current-head App CI `52091849696` passed; Gateway CI `52091850184` passed 162/165 tests. Remaining 3 failures are confined to `raimei-gateway/tests/firestore-rest.test.mjs`: a concurrency fixture returns message-1 while the test's active ID is message-2; two snapshot tests omit the exported `loadAuthorizedChatSnapshot` import. Team C has been asked to own/assign this test-only correction because the file is outside Team A's initial scope.
- Team A corrected its worker idempotency test fixtures and smoke-handler test isolation in PR #8 commits `58d6b419ef88db5ad739a828dbb128619c7d8953`, `3a7554afd3a385c995b2f4f04b19bc619af88bcf`, and `e90e4ca40bede37388baf4d54891e242386ffa22`. App CI remains green; Gateway needs the remaining Firestore REST test correction and a fresh full run.
- These are source/mock/CI operations only. No Firebase production access, Worker deployment, AI activation, real Gemma inference, Pages publication or iPhone acceptance was performed.


## 2026-12-27 10:06 UTC — Team C C-002 Firestore REST test-harness correction

### Evidence that triggered C-002
- Team A PR #8 current head before C-002: `bf6fca7342fc276685a401b6b3b452b168c045f7`; Draft/open/unmerged.
- App workflow `52091849696` passed on code-bearing head `38e98d2...`; Team A's later `bf6fca7...` commit only refreshed handoff documentation.
- Gateway workflow `52091850184` failed at `npm test` with **162 passed / 3 failed**. All three failures were in `raimei-gateway/tests/firestore-rest.test.mjs`:
  1. The concurrency test used `clientMessageId = "message-2"` but returned a mocked latest message document named `message-1`. The production validator correctly raised `MESSAGE_NOT_LATEST`.
  2. Two post-inference snapshot tests called `loadAuthorizedChatSnapshot()` but the test file did not import the already-exported function, producing `ReferenceError`.
- These same Firestore REST test failures existed on the integration baseline Gateway run `52069891029`; they were not introduced by Team A's PWA/Auth changes.

### C-002 task action
- Team C claimed the narrow **test-only** correction under C-002; no runtime Gateway source was modified.
- Created branch `work/team-c-C-002-firestore-test-fixtures` from Team A PR #8 head `38e98d23736bf0d9cd9dcee27bfbd56faf499213`.
- Corrected only `raimei-gateway/tests/firestore-rest.test.mjs`: added the missing `loadAuthorizedChatSnapshot` import and made the concurrent-context fixture return the actual `clientMessageId`.
- Commit: `2f2619021460867b71ee1a39b66394d10f8ea82a`.
- Opened Draft PR #9, stacked on Team A branch `work/team-a/A-001-first-chat`. The latest fetched PR base SHA is `bf6fca7342fc276685a401b6b3b452b168c045f7`; changed path is exactly the one test file.
- PR #9 remains Draft/open/unmerged and mergeable. Team C did not merge it; Team A was asked to review and incorporate it into PR #8.

### CI result
- PR #9 Gateway run `52092034995`: **SUCCESS**.
- All steps completed successfully: `npm test`, `npm run check`, Wrangler bundle dry-run, and local Worker `/health` smoke with AI disabled.
- This validates the combined Team A source/test changes and Team C's Firestore REST test correction on the stacked branch. It does not constitute real Workers AI inference, live Firebase, production deployment or iPhone acceptance.
- PR #8's own latest Gateway run `52091850184` is still a failure snapshot from before PR #9 was incorporated. A fresh PR #8 App/Gateway run is required after Team A absorbs PR #9.
- Parent PR #4 CI remains: App `52069890995` PASS; Gateway `52069891029` FAIL on its old integration-base tests; Rules `52069891004` PASS.

### Team B refresh
- Team B PR #6 advanced from v1.3 to prompt v1.4. Latest head: `39005c3108cda1a7aaba8debed6d9eb991d2dbf7`; scope remains persona prompt/tests/map/evaluation only.
- v1.4 prioritizes fast/friendly/sufficient Light replies and source/memory verification/accuracy for Oto; both retain non-exclusive roles, restrained questions, provenance/uncertainty and safeguards against unsupported third-party/relationship inferences.
- The duplicate PWA mode parser and unsupported administrator Oto-lock hook remain removed/deferred. Current-head Gateway run `52092143847` is queued. The previous run `52091616085` was cancelled during v1.4 branch updates; cancelled is not a pass or failure.
- B-002 remains CHECKPOINT pending current-head CI and live model quality evaluation.

### Ownership and guardrails
- Team A's one-file temporary `raimei-gateway/src/auth.js` ownership exception remains active under the user's explicit approval: only the `readBearerToken()` whitespace parsing correction and its direct regression test. Do not broaden it to general Firebase authentication, identity verification, key/JWKS or auth-policy ownership.
- Close that exception only after PR #9 is incorporated, fresh PR #8 App/Gateway CI is green, and Team C's independent review accepts the parser fix.
- No real Gemma request, live Firebase read/write, production config, deployment, AI activation, Rules/Pages publication, merge to PR #4 or iPhone acceptance was performed.
- Current user action requirement: none for remaining local/mock review. Remote acceptance remains separately owner-authorized.


## 2026-12-27 10:08 UTC — Team B v1.4 status refresh
- Re-fetched PR #6 at code head `39005c3108cda1a7aaba8debed6d9eb991d2dbf7`; the later commit `a3b3c382c8a355893373666bede49bdfa4f6b707` only checkpoints the handoff SHA.
- Prompt version is now `raimei-light-oto-v1.4`. Light prioritizes quick, friendly, sufficient responses; Oto prioritizes accuracy and available source/memory checks, preferring supplied manufacturer documentation for equipment-specific claims. Shared factuality, privacy, anti-speculation and restrained-dialogue safeguards remain.
- Team B removed its unused duplicate Nightfall/Daybreak parser and deferred the optional administrator-lock hook; existing PWA command persistence remains the single source of truth.
- Gateway run `52092143847` on code head `39005c3...` was cancelled while v1.4 updates were arriving. Team C triggered a retry; attempt 3 is currently QUEUED with no conclusion. No CI pass is claimed for B-002.
- PR #9 C-002 Gateway validation remains SUCCESS (run `52092034995`), covering the one-file Firestore REST test correction stacked with Team A's branch. Team A has been asked to incorporate PR #9 and re-run PR #8 App/Gateway CI.
- The temporary one-file Team A auth parser exception remains active pending fresh PR #8 CI and Team C independent review. No production or real-model operations occurred.


### 2026-12-27 10:10 UTC — Team B CI rerun state
- Re-fetched PR #6: current branch head `a3b3c382c8a355893373666bede49bdfa4f6b707`; v1.4 code commit remains `39005c3108cda1a7aaba8debed6d9eb991d2dbf7`; subsequent commit is handoff-only SHA recording.
- Latest Gateway run `52092143847` is **IN_PROGRESS, attempt 3**, on v1.4 code head `39005c3...`. The `npm test` step is still running; check, bundle dry-run and local health steps are pending. No conclusion is available.
- Earlier attempts for this same run were cancelled during the branch-update window. They are not pass/fail evidence. Team C retriggered one attempt and is waiting for its factual result before marking B-002 REVIEW.
- Board was updated from QUEUED to IN_PROGRESS and refreshed with the current Team C PR #7 head `753b579...`.
- Team A PR #8 remains at `bf6fca7...`; Team C PR #9 remains stacked on that exact Team A head and its Gateway CI remains SUCCESS. No Team A incorporation or fresh PR #8 run was observed yet.


### 2026-12-27 10:11 UTC — final coordination metadata refresh
- Re-fetched PR #7 at head `22aa7000075b95db315fc0711556ac4642374f5e`, Draft/open/unmerged, mergeable true, based on integration SHA `f915957...`.
- PR #7 changed paths remain exactly the four Team C documents; C-002 implementation remains separate in PR #9 and changes only the Gateway Firestore REST test file.
- Re-fetched Team B Gateway run `52092143847`: attempt 3 is still IN_PROGRESS on code SHA `39005c3...`; `npm test` has not completed and later steps are pending. The board has been corrected from QUEUED to IN_PROGRESS.
- PR #8 and PR #9 heads have not moved since last fetch. PR #9 remains Draft/open/unmerged with successful stacked Gateway run `52092034995`; Team A incorporation is still awaited.
- Parent integration PR #4 remains untouched and unmerged. No remote model, live Firebase or iPhone test was performed.


### 2026-12-27 10:12 UTC — Team B v1.4 static review
- Team C read the current v1.4 `chat-engine.js`, persona tests, evaluation-version assertions/template and requirement map.
- Static review found the required prompt version consistently pinned to `raimei-light-oto-v1.4`. The prompt distinguishes fast/friendly/sufficient Light replies from Oto's accuracy/source-verification priority, while retaining non-exclusive response domains, provenance/uncertainty, privacy, anti-speculation and restrained dialogue.
- Team B has removed the duplicate PWA mode parser and unsupported admin-lock hook. No changed request/response signature, selected model ID, PII masking boundary or hazardous-equipment guard was observed in the reviewed diff.
- Team C left the v1.4 scope review on PR #6 (comment `8117706023`). This is a source review only, not a CI approval or live model-quality evaluation.
- PR #6 Gateway workflow `52092143847`, attempt 3, remains IN_PROGRESS on code head `39005c3...`; `npm test` is still running and later steps are pending. B-002 remains CHECKPOINT.


### 2026-12-27 10:09 UTC — User-approved Team A Firestore REST test scope

- The user approved Team A temporarily owning `raimei-gateway/tests/firestore-rest.test.mjs` for the three Gateway test-harness failures only.
- Team C's C-002 patch in stacked PR #9 was independently inspected: one test fixture was returning a hard-coded `message-1` while the active `clientMessageId` was `message-2`; two snapshot tests used the exported `loadAuthorizedChatSnapshot()` without importing it.
- The correction changes only that test file. The fixture now uses the full path ending in the current `clientMessageId`; the missing snapshot-loader import is present. No Gateway runtime, authorization logic or security assertions were weakened.
- C-002 commit `2f2619021460867b71ee1a39b66394d10f8ea82a`; stacked Gateway workflow `52092034995` succeeded with tests, checks, Wrangler dry-run and local AI-disabled health smoke.
- Team A applied the exact same file content to `work/team-a/A-001-first-chat` in commit `bb5fc276c5765829e947b05bdd37d9bd2fe6deed`. The content blob SHA was verified identical to C-002's blob `0663419f608669ac1cde2d42acf26fa259e008c5`.
- Fresh PR #8 App/Gateway workflows `52092970715` / `52092970731` are queued; await both before calling the branch green. PR #9 remains Draft/open; C-001 should reconcile it as superseded after checking the integrated content.
- The temporary Team A test-file exception expires after fresh PR #8 CI passes and Team C's independent review. It does not transfer general Firestore REST or authorization-policy ownership.



### 2026-12-27T10:12Z — Team A PR #8 CI green after C-002 test correction

- Team A incorporated the exact C-002 test-only file content into its branch: code commit `bb5fc276c5765829e947b05bdd37d9bd2fe6deed`; later handoff commit `645165acfe11540c22d07aa8966c7218b92ea0a4` is current PR #8 HEAD.
- App run `52093045338`: SUCCESS; App tests and `npm run check` passed.
- Gateway run `52093045358`: SUCCESS; `npm test`, `npm run check`, Wrangler bundle dry-run and local Worker health smoke with AI disabled passed.
- The earlier code-triggered App/Gateway runs `52092970715` / `52092970731` also succeeded. Current-head evidence is the later run pair above.
- The test-only Firestore REST changes did not alter runtime code, authorization behavior or security assertions. No real Firebase, provider inference, production deployment, data write or iPhone acceptance occurred.
- Immediate next action: Team C independently reviews PR #8 and reconciles the still-open Draft PR #9 as superseded (identical patch already in Team A branch). Keep both A ownership extensions narrow and open pending that review; do not merge PR #8 into PR #4.



## 2026-12-27 10:14 UTC — C-002 closure and independent A-002 review

### Team A PR #8 current evidence
- PR #8 is Draft/open/unmerged, latest head `1d9ca669a8f76e482b4e57e0ef81fd7145f8d9b3`; its preceding code-bearing checkpoint is `bb5fc276c5765829e947b05bdd37d9bd2fe6deed`, which incorporates the Firestore REST fixture/import correction.
- Latest App workflow `52093045338`: **SUCCESS** (App tests and `npm run check`).
- Latest Gateway workflow `52093045358`: **SUCCESS** (`npm test`, `npm run check`, Wrangler bundle dry-run and local Worker health smoke with AI disabled).
- The Gateway run proves the full Gateway test suite/check/build/local smoke passes on the source/mock code. It does not prove an actual Workers AI/Gemma request, live Firebase/production Rules, deployment or iPhone acceptance.
- The Firestore REST test file blob on A branch is byte-identical to C-002's blob `0663419f608669ac1cde2d42acf26fa259e008c5`. Team A incorporated the same patch in `bb5fc276...`.
- Team C left independent review on PR #8 (comment `8117755894`), accepting the source/mock A-002 implementation slice and green CI checkpoint. A-002 is REVIEW-accepted for source/mock scope only; first-chat itself is not DONE.

### Temporary ownership exceptions closed
- Temporary Team A ownership of `raimei-gateway/src/auth.js` for the single `readBearerToken()` whitespace regex fix (commit `810e79de...`) is closed after the corrected code and direct regression were reviewed, plus successful current PR #8 App/Gateway CI. Normal ownership resumes; no broader authentication/JWKS/key-management ownership was transferred.
- Temporary Team A scope for `raimei-gateway/tests/firestore-rest.test.mjs` is closed after the exact C-002 correction was incorporated and Gateway CI passed. It covered only the mismatched `clientMessageId` fixture and missing snapshot-loader import. No broader Firestore implementation or authorization ownership transferred.
- Team C asked Team A on PR #8 to update its canonical handoff with the A-002 REVIEW checkpoint and expiry of both temporary scope exceptions.

### C-002 PR #9 closure
- PR #9 was closed without merge on 2026-12-27 10:12 UTC after the one-file patch was incorporated byte-identically in Team A's PR #8 branch.
- PR #9 closing comment `8117735503` records the identical blob and successful Team A App/Gateway workflows.
- C-002 status is now DONE: test-only correction delivered into A's task branch, combined Gateway CI green, duplicate stacked PR closed as superseded. It was not merged into the parent integration branch separately.

### Team B B-002 latest state
- Team B expanded the v1.4 synthetic corpus from 20 to 24 Japanese cases, adding one-sided third-party reports, unsupported relationship inference, low-energy topic closure and new-source correction. New route fixtures also cover equipment lending/return vs technical diagnosis.
- Latest PR #6 code head: `b521ede1cd0c8a9727d98c540e01c16479e90a58`; PR remains Draft/open/unmerged.
- Fresh current-head Gateway workflow `52093207507` is **IN_PROGRESS** on that head; `npm test` is still running. No pass/fail result yet. Prior runs during v1.4 changes were cancelled and are not evidence.
- Team C has not accepted B-002 pending current-head CI and later human-scored Gemma evaluation. No production/live model activity occurred.

### Current topology and release guardrails
- PR #4 remains Draft/open/unmerged on the integration branch.
- PR #7 remains Draft/open/unmerged with only the four Team C-owned coordination/runbook files.
- PR #8 remains Draft/open/unmerged; A-002 source/mock checkpoint accepted, real model/provider/remote Firebase/iPhone steps still unverified.
- PR #6 remains Draft/open/unmerged; B-002 CI pending.
- PR #9 is closed, not merged.
- No PR was merged into the integration branch. No Firebase production data write, exact private Rules publication, Worker deploy, AI activation, Pages publication, live provider call or iPhone acceptance occurred.
- Current user action requirement: none for the remaining local/mock work. Remote release gates remain owner-authorized.


### 2026-12-27T10:14Z — Team C accepts A-002 source/mock slice; temporary ownership closed

- Team C's independent review on PR #8 comment `8117755894` accepted the local/source/mock A-002 implementation after reviewing the auth parser, existing auth tests, actual PWA/Gateway handler composition tests, public error map contract, smoke guard, persisted-mode Worker tests and Firestore REST fixture/import correction.
- Code-bearing PR #8 runs: App `52093045338` SUCCESS; Gateway `52093045358` SUCCESS.
- Current PR #8 handoff-only head `1d9ca669a8f76e482b4e57e0ef81fd7145f8d9b3` also passed App `52093191235` and Gateway `52093191211`.
- PR #9 C-002 closed unmerged by Team C as redundant after the exact one-file patch was incorporated into Team A PR #8 (closure comment `8117735503`).
- Team C closed both temporary Team A ownership exceptions after acceptance: `raimei-gateway/src/auth.js` (single Bearer whitespace parser defect) and `raimei-gateway/tests/firestore-rest.test.mjs` (test-only fixture/import defect). Normal ownership resumes.
- This is not first-chat DONE. Real Gemma inference, live Firebase/production Rules, Worker deployment, AI activation and installed-iPhone acceptance remain untested.
- Next gates: authorized school/account owner verifies project/schema/private Rules/App Check, prepares public Firebase web config and HTTPS Gateway URL, configures least-privilege Cloudflare vars/secrets and Rate Limiter, completes privacy/quota/observability approval, and separately authorizes a real-model request. Then perform installed-iPhone acceptance. Never put private credentials in chat or client files.



### 2026-12-27T10:15Z — Current Team A PR #8 handoff head CI is green

- Team C review `8117755894` accepted A-002's source/mock implementation slice and closed both temporary Team A ownership exceptions.
- Team A recorded the acceptance/expiry in `RAIMEI_HANDOFFS/TEAM_A.md`, commit `33a7ce99bd6d783c6318950819d2b4583b4dc699`.
- Latest PR #8 HEAD `33a7ce99bd6d783c6318950819d2b4583b4dc699`: App `52093397487` SUCCESS; Gateway `52093397482` SUCCESS. The code-bearing head remains reviewed and green on App `52093045338` / Gateway `52093045358`.
- PR #9 C-002 is closed unmerged as redundant; the same test-only correction is present in PR #8.
- Temporary ownership of `raimei-gateway/src/auth.js` and `raimei-gateway/tests/firestore-rest.test.mjs` has ended; normal file ownership resumes.
- First-chat is still NOT DONE. Remaining steps require explicit authorized owner/school review of Firebase schema and private Rules, App Check, public PWA/Gateway configuration, least-privilege Cloudflare Worker settings/secrets and Rate Limiter, privacy/terms/quota controls, one approved real-model smoke, and installed-iPhone acceptance. Do not place private credentials in chat or client files.



## 2026-12-27 10:17 UTC — coordination refresh after Team A acceptance and Team B v1.4 expansion

### Current PR topology
- PR #4 remains Draft/open/unmerged; integration base is unchanged.
- PR #6 current head: `d6def0c41f83afd5b1453cf0a26ddecf84cf146a`. Latest code commit is `b67d07e26c746f0e7844a9bf723e5de01918f754`; final commit `d6def0...` pins the 25-case code checkpoint in Team B handoff.
- PR #7 current head: `ba15b12f68bc3010e6d96602cd0ccdb1ff688dc9` before this log update; it remains Draft/open/unmerged and changes only the four Team C coordination/runbook files.
- PR #8 current head: `33a7ce99bd6d783c6318950819d2b4583b4dc699`; A-002 source/mock review is accepted; App and Gateway CI both succeeded on the latest handoff checkpoint.
- PR #9 remains CLOSED / not merged; the test-only C-002 patch is already incorporated byte-identically in PR #8.

### Team A / C-002
- Team A canonical PR #8 body and TEAM_A.md now record A-002 source/mock acceptance, current CI, closed ownership exceptions and separate owner-authorized release gates.
- Latest PR #8 CI on current head: App `52093397487` SUCCESS; Gateway `52093397482` SUCCESS. Gateway passed tests, syntax checks, Wrangler no-deploy bundle validation and local Worker health smoke with AI disabled.
- Team C independent review comment `8117755894` remains the acceptance record. A-002 is REVIEW accepted for source/mock only; first-chat remains NOT DONE.
- Both temporary Team A ownership exceptions are CLOSED: `raimei-gateway/src/auth.js` only for `readBearerToken()` whitespace parsing; `raimei-gateway/tests/firestore-rest.test.mjs` only for a test fixture ID and missing snapshot import. Normal ownership resumes; no general auth/Firestore/security ownership was transferred.
- C-002 is DONE. PR #9 was closed unmerged after the exact correction was incorporated in PR #8.

### Team B / B-002
- Current prompt is v1.4. Team B expanded the Japanese synthetic evaluation corpus to 25 cases, including operational-vs-technical routing, live no-audio incidents, third-party report provenance, unsupported relationship inference, low-energy topic closure and source correction.
- Current code commit `b67d07e...`; PR #6 current head `d6def0c...` (handoff-only checkpoint after that code commit).
- Latest Gateway workflow `52093443475` on current PR #6 head `d6def0...` is IN_PROGRESS. At the last direct fetch, `npm test` was still running; `npm run check`, Wrangler dry-run and local AI-disabled Worker smoke were pending. No conclusion is claimed.
- Earlier workflow `52093207507` on prior code head `b521ede...` was cancelled while Team B continued adding the 25-case changes; it is not pass/fail evidence.
- Team C previously statically reviewed the v1.4 prompt/role/routing scope and recorded the finding on PR #6 comment `8117706023`. The separate static routing-matrix check reported all 25 canonical fixture messages matched expected personas and the template had exact fixture ID coverage; this is not Node CI or model evaluation.
- B-002 remains CHECKPOINT pending current-head CI and human-scored actual Gemma response evaluation. Admin Oto lock remains deferred until an authoritative admin-owned setting/read path exists.

### Release boundary
- No actual Workers AI/Gemma request, live Firebase read/write, production Rules publication, Worker deployment, AI activation, Pages publication or installed-iPhone acceptance occurred.
- PWA public Firebase/Gateway configuration and Cloudflare account-side bindings/secrets remain unverified; project/schema/private Rules compatibility and authorized owner review are still gates.
- No user action is currently needed for local/mock source work. A real-model request or production configuration/deployment requires explicit authorized-owner approval and quota/privacy review.


### 2026-12-27 10:19 UTC — latest Team B branch/CI refresh
- Re-fetched PR #6: latest branch head `c0a90c94f3fe137b762081bd38c7356a58d67c25`; latest persona code/test commit remains `b67d07e26c746f0e7844a9bf723e5de01918f754`. The two latest commits after the code are documentation/evaluation synchronization: one aligns the Gateway rubric/README to v1.4 and 25 cases; the other records the handoff checkpoint.
- Confirmed prompt version `raimei-light-oto-v1.4`; canonical corpus/template contain 25 cases and rubric/README are synchronized.
- Previous workflow `52093752145` on prior head `852b92a...` completed CANCELLED while Team B pushed the handoff sync commit; no test conclusion was available. Fresh workflow `52093820819` is IN_PROGRESS on the exact current PR #6 head `c0a90c...`; `npm test` is still running and later steps are pending.
- The board was updated to latest PR #6 head, PR #7 head `dd5b743...`, and run `52093820819`. B-002 remains CHECKPOINT; no repository CI pass or real Gemma evaluation is claimed.
- A-002 remains REVIEW-accepted for source/mock only; PR #8 remains Draft/open/unmerged with current App/Gateway CI successful. C-002 is DONE and PR #9 is closed unmerged.


### 2026-12-27 10:22 UTC — Team B 26-case routing refinement checkpoint
- Re-fetched PR #6 at latest head `5a75baf07161ca6d5c86b975ba7ab0a888f797fd`; current code commit is `0135e5e47366f2faa1608ac2166935977653116f`. The final handoff/docs commit synchronizes the 26-case checkpoint.
- New routing boundary: technical mixer-management wording is Oto; explicit mic/cable lending, returns, inventory/list and other operational assignment remain Light. Added `mixer-management-is-technical` as the 26th canonical fixture and a focused `choosePersona()` regression.
- Current canonical fixtures and saved JSON report template both contain 26 cases. Team B updated README/rubric/handoff; independent routing and fixture/template integrity check now reports 26/26 expected routes, 26 unique fixture IDs and exact template coverage. This remains a static harness, not Node CI or live Gemma evaluation.
- Prior run `52094077605` on code head `0135e5e...` completed CANCELLED after the subsequent docs checkpoint arrived; no test result was produced. Fresh current-head Gateway run `52094145788` is IN_PROGRESS on PR #6 head `5a75baf...`; repository `npm test` is running and later steps have not completed. Do not infer a pass or failure.
- Team C requested a current-head CI result before B-002 is marked REVIEW. Prompt v1.4 and the existing PWA-owned Nightfall/Daybreak and deferred admin-lock boundaries remain unchanged.


## 2026-12-27 10:31 UTC — planning docs synced to Team B's 27-case checkpoint

- Updated `RAIMEI_AI_COMPLETION_PLAN_20261225.md` and `RAIMEI_AI_CHAT_STATUS_20261225.md` on the Team C branch to reflect prompt v1.4 and the canonical 27-case corpus/template.
- The weighted AI-program planning estimate is now 51.3% (rounded to 51%), based on transparent source/mock workstream estimates: conversation/API/auth 82%, persona/routing 58%, knowledge retrieval 30%, evidence/provenance 52%, safety/privacy 60%, and quality/evaluation 30%. This remains a planning estimate, not measured model accuracy.
- The 27/27 route result comes from a static harness applied to the exact route regex arrays and fixture messages, plus unique fixture/template ID checks. It is not Node Actions CI or actual Gemma response scoring.
- Team A A-002 remains REVIEW-accepted for source/mock after PR #8 App/Gateway CI green. C-002 is DONE; PR #9 closed unmerged after exact patch incorporation. Both Team A one-file exceptions are closed.
- Team B current code commit `23b18344...`, latest PR head `07d25a13...`. Run `52094959935` is IN_PROGRESS with `npm test` still running and downstream checks pending. TEAM_B.md has a stale final reference to rubric/README 26 cases; Team C requested a correction to 27.
- No real model/production/infrastructure/iPhone operation occurred.

## 2026-12-27 10:32 UTC — B handoff corrected to 27 cases; current CI state

- Team B latest handoff commit `a38a0280f0c4a86cb368d8af247a2290ecd9a6ac` fixes its stale reference: the canonical fixtures, report template, README, rubric and handoff now all agree on prompt v1.4 / 27 cases.
- Code-bearing router/corpus commit is `23b18344edc8fa30916c2738fc005cf9daa2e4e4`; new natural-language borrowing/lending case preserves Light for item-level operation while generic technical mixer management remains Oto.
- Latest PR #6 Gateway run `52095164157` is IN_PROGRESS on the exact current head `a38a028...`. Its job is still in `npm test`; `npm run check`, bundle dry-run and AI-disabled local smoke are pending. No pass/fail conclusion is available yet.
- The previous run `52094959935` on head `07d25a...` was CANCELLED when the corrected handoff commit arrived. This is not evidence of a code failure or a pass.
- Updated the Team C handoff and central board to the current PR #6/PR #7 heads and exact run state. Current PR #7 head before the handoff update was `82464bfc...`; this update creates a new Team C doc head.
- Team A A-002 remains REVIEW accepted for source/mock only (PR #8 App/Gateway CI green); C-002 DONE (PR #9 closed, patch incorporated); both temporary Team A file-scope exceptions closed. No live provider, production Firebase, deployment, Rules publication or iPhone test occurred.

### 2026-12-27 10:37 UTC — acceptance runbook evidence update
- Updated the Team C runbook to record PARTIALLY EXECUTED rather than treating every layer as unrun.
- It marks Team A source/mock request contract, persisted mode interface, success/error shape, synthetic Gateway request path, idempotent retry and local AI-disabled Worker smoke as verified; it records App/Gateway CI URLs 52093397487 and 52093397482 and the separate synthetic Rules base run 52069891004.
- Team B current PR #6 CI remains pending; run 52095164157 on PR head a38a028... was still IN_PROGRESS at last fetch, with npm test active. The aggregate Source/CI checklist is only partially complete.
- Real Workers AI/Gemma, live Firebase/private Rules, deployed service and installed-iPhone acceptance remain explicitly NOT EXECUTED.
- Board and Team C handoff record PR #7 head 6fc84e6... before this log addition; C owns no A/B implementation path.
