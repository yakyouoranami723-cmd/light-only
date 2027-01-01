> **歴史資料・現行仕様ではない — 参照順の固定**
> この文書は当時の判断・実装・進捗の証拠として保存しています。現行製品仕様の決定権はありません。読む前に `RAIMEI_SPEC_INDEX.md` と `RAIMEI_MASTER_SPEC.md` を参照してください。内容に相違がある場合はMasterを優先し、新しい本人決定があればMasterを先に更新してください。削除せず、履歴・証拠として保持します。

---

# RAIMEI decision ledger — 2026-12-22

This document is a guardrail for continuing development. It is not a substitute for later direct user corrections. It deliberately separates confirmed decisions from implementation and unresolved proposals.

## 1. Authority and version precedence

When sources disagree, apply this order:

1. The user's latest explicit correction or decision in conversation.
2. Earlier explicit user decisions and accepted requirements, interpreted with later corrections.
3. The latest consolidated project specification and decision/history audit.
4. Current code, tests, and reports as evidence of implementation state only.
5. Technical proposals, experiments, drafts, and older code snapshots.

A feature being present in code does **not** prove that the user approved its product behavior. Do not restore older behavior merely because it appears in a previous commit, report, mockup, or specification draft.

For any change, record whether it is: **confirmed**, **implemented**, **provisional**, **blocked**, or **superseded**. Keep those labels separate.

## 2. Confirmed project foundation

- Project purpose: a light-music-club knowledge handover and support system, not a generic public chat app.
- Continue using the existing Firebase project `light-65413` and its current data. No destructive migration and no replacement Firebase project.
- Firebase Spark/free-tier compatibility is a hard constraint. Do not introduce a required Blaze/paid dependency.
- Frontend is HTML/CSS/vanilla JavaScript. Do not introduce React.
- Main target is the user's iPhone/smartphone PWA. Chromebook is a development machine only, not the product target.
- The app is not yet deployed or tested on the user's phone. Do not refer to a deployed "usual URL".
- The current development branch is `raimei/app-rebuild-2026-12-14`; PR #4 remains Draft and must not be merged without an explicit instruction.
- Use synthetic test data only. Never put real member records, credentials, or private user data in the public repository.
- Avatar redesign is independent work and must not block core app development.

## 3. Firebase and existing-account compatibility

- Keep the currently published `light-65413` Firestore Rules as the legacy baseline. The full 2026-12-22 source supplied by the user is the canonical reference.
- Preserve the existing `light_*` helpers, matches, and permission behavior while adding the new Raimei paths. Do not silently "clean up" legacy permissions in the compatibility pass.
- The actual full published Rules text is a private source input. Never commit it or a combined file containing it to this public repository.
- New app data uses UID-first paths such as `users/{uid}` and `clubs/{clubId}/...`. The old passphrase-derived `light_users/{userKey}` path is not reused for new profile storage.
- The old sign-in compatibility adapter may reuse the existing Firebase Authentication identity, but must not read/write a passphrase as a Firestore document ID.
- A legacy `light_band_members` record means membership of that old band only. It does not confer membership in the new club or any new band. Old band memberships are not silently migrated; users must use the new request/approval process.
- A new club member is not allowed to self-assign an elevated role. A manager can create only an ordinary active member record as part of the same atomic operation that approves that person's own pending club join request. Initial teacher/admin provisioning must be done through a trusted administrative path, not an ordinary client write.
- Club join requests and membership creation must be linked atomically. Existing membership records must never be overwritten automatically.
- New band membership must be linked to an approved club/band request and an active club membership. Arbitrary manager-created members are not acceptable.
- Current Rules composer inserts additive Raimei rules inside the existing documents match, before the legacy catch-all, leaving the original legacy block text intact.
- Never deploy/publish Firestore Rules on the user's behalf. The user reviews and pastes the complete replacement Rules text in Firebase Console.

## 4. AI and assistant architecture

- The selected cloud model is Cloudflare Workers AI `@cf/google/gemma-4-26b-a4b-it`. Do not reopen provider/model comparisons without a concrete implementation or policy blocker.
- Light and Oto use the same selected model with separate server-side persona instructions/routing.
- Light's role is approachable, fast preparation/basic support; Oto emphasizes PA/hardware/analysis/troubleshooting and factual precision.
- The model is not enabled by default. Gateway URL remains blank and the Worker is not deployed. Keep AI disabled until configuration, authorization, and review gates are complete.
- API/provider credentials must remain server-side; do not place API keys in frontend code, Firestore documents exposed to clients, or test fixtures.
- The AI response should distinguish confirmed facts, inference/hypothesis, and unknowns. It should not pretend uncertain information is verified.
- Do not force follow-up questions when a user is closing or tired; ask at most one useful follow-up when needed.
- Ordinary user clients must not create assistant-role chat messages. Assistant responses come through the trusted server gateway.

## 5. Memory, privacy, and knowledge handling

- Separate **data scope**, **privacy level**, **user role**, **certainty**, and **validity**. They are not interchangeable.
- Personal memories and private conversations are account-owner-only. Club managers/teachers do not get blanket access to all personal conversations or private personal memory.
- Shared club/band knowledge is separate from personal memory and should retain provenance/source, certainty, validity, and author/owner.
- Personal-to-shared knowledge is a proposal/confirmation workflow, not silent auto-sharing.
- AI-suggested corrections to shared records must be confirmed by the responsible person before they become authoritative.
- Sensitive, ambiguous, or high-impact personal information should not be automatically promoted to shared records.
- "Stop referencing/forget" and physical deletion are separate operations. A suppression record can stop use without claiming that the underlying source was erased.
- Conversation retention/compaction duration and some automatic memory thresholds remain open unless a later direct decision is recorded.

## 6. External source-of-truth and records

- Existing teacher-managed Google Sheets/setlists remain the source of truth. Raimei must not overwrite, edit, duplicate, or silently replace those records.
- Google Sheets integration is intended to be read-only/automatic sync. That sync is not yet implemented.
- Accordingly, the app timetable UI and Firestore mirror are read-only. Do not reintroduce client-side timetable creation/editing.
- Equipment records need a proposal/correction flow: members can propose corrections and the responsible person finalizes them. Current implementation is incomplete and must not be mistaken for the final workflow.
- Trouble handling keeps field restoration and investigation/cause conclusion as independent states. Do not collapse them into one completion flag.
- PDF/document support must preserve the page's visual content (diagrams, tables, photos, wiring layouts). Text-only PDF extraction is not an acceptable substitute.
- The current safe path stores original PDFs locally in browser IndexedDB and renders actual pages. Cloud Storage/Google Drive integration is not enabled; do not invent a working sync path.

## 7. Notifications and operational roles

- Notification priority (P0–P3) is separate from source, read/unread, mention, and completion state.
- Red denotes administrator/management-originated notice; blue denotes Light-originated notice. Do not infer source from priority.
- P0 notices are restricted to authorized teachers/system administrators and specifically permitted staff leads; not every staff member receives blanket P0 authority.
- Read state and completion state are separate, independently managed fields.
- AI-generated notices must use a trusted server path; a client cannot forge a Light-authored notice.

## 8. Club and band rules — unresolved product decisions

The 2026-11-22 decision/history audit explicitly left several band-management decisions unresolved. Current code is not proof of final approval.

- Who has authority to formally create a band.
- How the first bandmaster is chosen, including who may vote and whether a teacher confirms the result.
- The minimum participation/quorum and tie-handling rule for a first-master election.
- Whether a band can have one or multiple masters at once.
- The exceptional master replacement/absence process.
- Who approves memberships after the ordinary recruitment window closes.

Known related constraints:
- A submaster role was rejected in the decision audit.
- A user can have zero, one, or multiple band memberships; club membership and band membership are separate.
- Band join requests are pending until approved by an authorized band authority. Pending status grants no band data access.
- Bands and role assignments do not roll over automatically to the next academic year.
- Separate operational staff roles (PA, roadie, promoter, lighting, etc.) are not the same thing as bandmaster authority.
- Band-request initiation authority remains provisional: current UI lets an active club member submit a proposal and a club manager approve it, but that exact product rule is not yet confirmed.
- The former first-master workflow (member vote → teacher confirms top vote-getter) was only an implementation proposal, not a user-approved decision. It has now been disabled in app code and Rules. New bands are created with `masterElectionStatus: pending_policy`; no bandmaster vote collection or client role-promotion path is active. New band joins remain paused until the user decides who may become master and how that authority is assigned. Existing active bandmasters can still approve band join requests through the guarded atomic request/member operation.

## 9. Current known implementation / next work

- Existing-account Auth adapter and UID-first profile path exist, but real login against the published rules has not been verified.
- Gateway code includes token validation, membership checks, server-side prompts/history, fixed Gemma 4 model routing, and explicit AI enable gate. Worker deployment and real provider verification remain outstanding.
- Personal conversation/memory and encrypted backup-vault paths exist; no real data migration has been run.
- PDF original storage/rendering is local-only; image/diagram comprehension and cross-device document sync remain incomplete.
- Band/equipment/trouble/event/knowledge modules exist in differing maturity levels; do not treat their current UI as confirmation of unresolved product decisions.
- Timetable write UI, write function, and proposed timetable Rules permission have been removed/disabled to preserve the Google Sheets source of truth.
- Current CI has synthetic legacy Rules tests only: at commit `03a8839`, App 93/93, Gateway 28/28, Firestore Emulator 53/53 passed. The 53 Rules tests use a synthetic legacy fixture, not the exact 2026-12-22 user-supplied Rules.
- A local combined Rules file has been generated outside the public repo and statically checked: original legacy Rules text remains byte-for-byte intact except the additive insertion point; there is one Firestore wrapper/documents match/catch-all; delimiters balance; timetable writes and provisional bandmaster promotion/voting are disabled. Exact supplied Rules + overlay have **not** yet run in the Emulator.
- No phone acceptance test has been completed.
- Never merge PR #4, publish the combined Rules, deploy the Worker, set Firebase config, or enable AI without the user's explicit action.

## 10. Guardrail for future changes

Before editing a feature:
1. Locate the latest explicit decision and any later correction.
2. Compare it with the current branch implementation and test assumptions.
3. Mark any old behavior as superseded rather than restoring it.
4. Change code, tests, Rules, PWA cache, and documentation together where they represent the same behavior.
5. Verify all relevant CI checks and state exactly what was and was not tested.
6. Ask the user only when a genuinely unresolved product decision or a user-side Console/device action blocks safe progress.


## 2026-12-23 continuation — current verified state

- PR #4 remains Draft/open/unmerged. Development branch: `raimei/app-rebuild-2026-12-14`. Latest code/test commit at this checkpoint: `a8fd0690dde8895d107ef8732be6b27f690e107a`.
- Added three Firestore Rules regression tests for equipment correction proposals in `fresh-firebase/tests/existing-project-compatibility.test.mjs`:
  1. outsiders cannot read proposals; ordinary members cannot update or delete them;
  2. approval without a matching equipment write, or with a mismatched value, is denied; rejection requires no equipment mutation;
  3. a club teacher can approve a multi-field correction atomically.
- GitHub Actions Firestore Rules workflow run `51216158044`: **60/60 passed, 0 failed**. This run uses the repository's synthetic legacy fixture plus the current additive overlay. It is not a test against the user's exact published Rules source.
- App CI and Gateway CI last passed at prior code HEAD `23aa31bd18ad3ac2a1130320518dea7f27e2bc30`: App **95/95**, Gateway **28/28**. No app or gateway code was changed in the latest test-only commit, so those suites were not re-run by that push.
- The private Rules output was regenerated from the exact user-provided base file and the current overlay as `/mnt/data/RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-23_LATEST.rules` (1,170 lines; 68,463 bytes). Static checks passed: original Rules body is preserved byte-for-byte outside the insertion point; legacy `light_*` match count remains 26; one Rules wrapper/documents match/catch-all; delimiters balanced; overlay precedes catch-all; timetable writes and band-vote paths remain disabled. The private source and combined output are not committed to this public repository.
- The exact private base + current overlay have **not** been run through Firestore Emulator. This execution environment has Node.js 22.16 while the repo requires Node >=24.12, has no Firebase CLI installed, and npm package retrieval failed with DNS `EAI_AGAIN`. Do not describe the exact private Rules as Emulator-verified or publish this output.
- No Firebase Console Rules/data/config changes, no Worker deploy, no AI activation, no Pages deploy, no PR merge, and no real member data transmission occurred.
- Remaining gates: exact-source Emulator verification; trusted initial admin/teacher provisioning; final first-bandmaster selection policy (still undecided); provider/minor/privacy/school requirements; then user-led Console review and iPhone acceptance testing.


## 2026-12-23 final checkpoint (after work-log commit)

- Work log: `RAIMEI_WORK_LOG_20261223.md`.
- Latest Firestore Rules compatibility test commit: `7fae7f8339b956802a5d197fbf9f730d38dc6997`; GitHub Actions run `51216751822`: **62/62 pass, 0 fail** against the synthetic legacy fixture + current overlay. This includes five new equipment-proposal boundary tests. It is not a test of the exact private published Rules source.
- The private combined Rules were statically checked and remain outside the public repository. Exact-source Emulator verification is still blocked by the current execution environment (Node 22.16 vs required >=24.12; Firebase CLI absent; npm DNS `EAI_AGAIN`).
- **New product decision needed:** before club approval, the personal workspace's memory/PDF/backup/history areas are accessible, but opening a new personal conversation enables the composer while the Gateway rejects inference unless the user has active club membership. Decide whether AI conversation itself should be allowed before approval (then revisit the Gateway gate) or remain locked until approval (then align the UI). No change has been made pending user decision.
- PR #4 remains Draft/open/unmerged. Firebase/Worker/AI/Pages production actions remain untouched.


## 2026-12-23 user decision — AI chat requires club approval

- The user selected policy B: **Light/Oto AI conversations are available only after active club membership is approved.**
- Before approval, the personal workspace remains available for private PDFs, memories, backups, and conversation-history viewing. Existing conversations remain read-only; creating new AI conversations, sending messages, and retrying assistant replies are locked.
- `canUseAiChat({ membershipStatus })` in `raimei-app/src/access-policy.js` defines the gate. App UI and event handlers enforce it; the Gateway continues to require active club membership as a server-side authorization check.
- Opening a conversation before approval does not queue an unfinished user message for AI retry.
- UI notice explains the restriction; Service Worker shell cache was bumped from v10 to v11.
- App CI for code commit `284c9dff6c6566471dbb0bce17dba1eaa523d478`, run `51219608356`: **98/98 tests pass, 0 fail**, and `npm run check` passes.
- First App CI run `51219474938` exposed a missing membership guard in pending-reply recovery; it was fixed before the passing run. No unresolved App test failures remain at this checkpoint.
- This policy decision is unrelated to the future physical Light Driver / Denkyaku-inspired concept. No hardware or standalone Light/Oto architecture was introduced. Light and Oto names remain provisional.


## 2026-12-23 follow-up — confirmed AI gate and current dashboard state

- Confirmed policy B: Light/Oto AI conversation access requires an active approved club membership. Pre-approval account holders may still use owner-only personal PDF/memory/backup areas and view existing conversation history, but cannot create, send, or retry AI messages. The UI, event handlers, and Gateway active-membership check remain aligned.
- This is not a decision to build or enable a physical Light Driver / Denkyaku-inspired unit or per-user AI identities. Light and Oto names remain provisional.
- Home dashboard and club/records copy were corrected to reflect actual implemented modules and unresolved scope. Removed false “not migrated” labels for chat UI/history, knowledge, equipment, trouble, band operations, and band event records; removed the obsolete claim that the first bandmaster is selected by a founding-member vote.
- The current first-master method remains undecided. New bandmaster assignment and join requests to bands without an elected master remain paused; existing master-managed bands continue to process join requests.
- Timetable remains a read-only Firestore mirror; automatic Google Sheets synchronization is still unimplemented. Photos/camera, club-wide event timeline, voice I/O, and 3D avatar remain unimplemented.
- App CI after the dashboard/status correction: run `51223696919`, commit `b18004135156c30cd206153f34e9d0e26af9bd4d`: **99/99 pass** and syntax check pass. Initial run `51223586498` failed only because the newly authored test regex had a syntax error; it was corrected without weakening the test.
- No feature behavior beyond the approved AI membership gate was changed in this pass; the dashboard work corrects status text only.


## 2026-12-23 follow-up — existing-project provisioning plan (not executed)

- A dedicated non-destructive Admin SDK procedure was added for existing project `light-65413`. It is separate from the historical fresh-project bootstrap scripts, which continue to reject `light-65413`.
- Initial System Admin can only be provisioned if their UID is an enabled Email/Password Auth user and an existing `light_admins/{uid}` grant has `enabled: true` (or a matching valid `system_admins/{uid}` already exists).
- Teacher Auth user, `users/{uid}` profile, and teacher membership are not prerequisites for the existing admin site and are not created by the optional normalizer.
- The optional normalizer is dry-run by default and only creates missing System Admin / club-root documents for the existing authorized System Admin identity. It is not required for normal administrator-site use and does not update/delete existing docs or touch legacy `light_*` records.
- Added 10 pure planner policy tests. Rules workflow run `51227539766`: **72/72 combined tests passed** (62 Emulator Rules assertions using the synthetic fixture + 10 pure provisioning policy tests). Local Node 22.16 run also passed 10/10 policy tests; syntax checks for both scripts passed.
- A separate `test:existing-project:emulator` command now accepts `RAIMEI_LEGACY_RULES_PATH` to test the exact private Rules source + current overlay with synthetic data. It does not contact or deploy to production. The command is documented but has not been executed against the private source in this runtime.
- No real UIDs were looked up or changed and no Auth/Firestore data or settings were modified. A future optional dry-run requires only the existing authorized System Admin UID; no teacher UID/profile is needed or assumed.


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

## 2026-12-24 continuity and release readiness addendum

- New top-level guidance: follow RAIMEI_CONTINUITY_PROTOCOL.md; current initial third-year cohort readiness estimate is documented in RAIMEI_RELEASE_READINESS_202702.md.
- User-provided private Rules source and generated combined candidate are separate artifacts with different metadata. The source is 1,122 lines / 60,907 bytes at the recorded 2026-12-22 path; the 2026-12-23 combined candidate is 1,170 lines / 68,463 bytes. The earlier 2026-12-22 combined-output label is a superseded historical error.
- Do not ask for the exact Rules text again. Recover the already-supplied original from the recorded private work area; keep synthetic CI separate from exact-private Emulator status.
- Existing public Firebase Web config is recoverable from the repository main/index.html. New branch config remains blank intentionally; do not ask the user to re-provide it. App Check enforcement for the new Firestore/Auth path still needs verification.

## 2026-12-24 memory-design audit

A new traceability document maps the confirmed memory and privacy decisions to the current implementation: RAIMEI_MEMORY_TRACEABILITY_20261224.md. Key findings: the AI Gateway only receives the active conversation's latest 12 messages / 12,000 characters; saved personal memory, club knowledge and band knowledge are not queried. The personal memory v1 schema conflates certainty='historical' with temporal validity and omits priority/sourceType/temporary metadata. M01 is partial; M02, M04–M06, M08–M10 are incomplete to varying degrees; M07 is bounded rather than final. P08 (stored data that may be sent to the external model) remains unresolved. Do not add memory context or personal-to-club promotion until policy is decided. The initial cohort estimate has been revised to about 52%; code-level implementation maturity about 69%.


## 2026-12-24 M06 implementation boundary — personal memory only

- The original integrated specification's M06 policy is preserved: "forget" begins as owner-specific suppression; a user's suppression must not delete or suppress a shared source for everyone else. Suppression and physical deletion remain distinct.
- Current branch implements suppression/restore only for manually saved personal memory documents at `users/{uid}/memories`, with owner-private tombstones at `users/{uid}/memory_suppressions`. Tombstones contain only target document IDs, schema version, reason/state and timestamps—not memory content.
- The UI requires an explicit target-specific action; restore affects one suppression event only. Active events are immutable except a one-way active-to-restored transition. Re-suppressing creates a new event; audit history remains. A subsequent review of the original default-deny rule removed student physical deletion and denies it in both Rules sources.
- Backup envelope v3 includes content-free suppression event records and supports prior v1/v2 envelopes. Restore uses stable memory-document ID mapping and refuses ambiguous orphan-target collisions rather than accidentally suppressing an unrelated destination record. The active authenticated UID always wins over any imported owner metadata.
- This does **not** authorize or implement Gateway memory retrieval, conversational natural-language forget, shared club/band per-user suppression, teacher/third-party records, PDFs, or administrator deletion requests. P08 remains unresolved and AI memory retrieval stays off. The suppression control is a future-retrieval preference and currently does not change AI replies.
- M06 is therefore **partially implemented**, not closed. Remaining work includes target disambiguation/confirmation for conversational forget, suppression filters at shared-data retrieval points, a privacy-preserving administrator deletion-request workflow, and a reviewed deletion/audit process for shared/system records.


## 2026-12-24 — Confirmed default-deny physical deletion
- The integrated specification's initial Rules policy says physical deletion is generally prohibited; the forget pathway begins with owner-specific suppression.
- Removed direct physical deletion of personal memories from the student UI/client and set `allow delete: if false` for the personal-memory collection in both Rules sources.
- Do not restore direct deletion merely because the authenticated user owns the record. A future deletion request must use an explicit authorized workflow, exact target identification, audit history, and privacy-preserving handling for private information. Those details remain unresolved.
