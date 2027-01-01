> **運用・進捗記録／製品仕様の正本ではない**
> この文書は作業経緯・テスト・担当・次の手順を記録する補助資料です。製品仕様の判断権限はありません。作業開始時は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` を読み、機能の採否・人格・教育方針・保存範囲はMasterに従ってください。ここに古い方針や当時の状態が残っていても、現行判断へ持ち込まないでください。

---

# RAIMEI Initial Cohort Release Readiness — Mid-February 2027

Snapshot date: 2026-12-24
Target: an early release to third-year club members around mid-February 2027, followed by use of the same completed system by first- and second-year members. The early cohort is a staged rollout, not a reduced or disposable feature set; all in-scope production behavior must be complete before wider distribution.
Status: Development branch only; PR #4 remains Draft/open/unmerged. No real operation, school/club pilot, Firebase production write, deployment or iPhone acceptance test has occurred.

## Progress estimate

Initial-cohort readiness: approximately 53%.
Code-level implementation maturity: approximately 70%.

These are planning estimates, not measured test metrics. The weighting is explicit so future updates can be recalculated rather than guessed.

| Workstream | Weight | Estimated completion | Weighted contribution | Evidence / remaining work |
|---|---:|---:|---:|---|
| Core app and club workflows | 30% | 77% | 23.1 | UID auth, member approvals, chat UI/history, manual personal memory schema v2 with v1 preservation, personal-memory owner-scoped suppression/restore, backup envelope v3 with v1/v2 compatibility, local PDF, club/band knowledge, club history, band/equipment/trouble/event flows, announcements, read-only timetable and root admin site exist in code. Shared-data suppression, natural-language forget/target confirmation, private-data deletion request workflow, review workflow and scheduled reminders remain. |
| AI / Gateway implementation | 20% | 65% | 13.0 | Gemma 4 fixed, server-side identity and conversation ownership checks, Light/Oto prompts/routing, idempotent assistant write, fail-closed rate-limit requirement and disabled flag exist. Gateway does not yet use saved personal/club/band memory; Worker is not deployed and model has not been invoked from the app. |
| Rules / identity / legacy compatibility | 20% | 66% | 13.2 | Additive overlay, source-preserving composer, role split, owner-only personal-memory suppression rules and synthetic compatibility tests exist. Public CI uses synthetic legacy fixture; exact private Rules source has not been reloaded into Emulator. |
| Privacy / school / operational policy | 10% | 35% | 3.5 | Owner-only personal data, member approval gate, AI-after-approval policy, source/certainty, and teacher/System Admin role split are implemented. Provider terms, minor-user data processing, retention, school approval, monitoring and emergency stop remain. |
| Deployment and configuration | 10% | 0% | 0 | Firebase public config and Gateway URL remain blank; Worker Vars/Secrets, AI binding/rate limit namespace and deployment are not configured. |
| iPhone acceptance and controlled-cohort test | 10% | 0% | 0 | No iPhone end-to-end test or live school/club trial has ever occurred. |

The weighted total is 52.8%, reported as about 53%. Code-level implementation maturity over the first three implementation workstreams is about 70% (49.3 weighted points out of 70). This does not mean the app is 70% ready to distribute. The increase reflects implementation of personal-memory suppression/restore, backup v3 and owner-only Rules—not deployment or live testing. Passing source tests do not satisfy deployment, privacy/school, exact-Rules, remaining retention/suppression policy or iPhone acceptance gates.

## Memory schema v2 work in this branch

- Personal-memory manual create/UI now writes schemaVersion 2 with separate source/assertion/certainty/validity, fact-vs-judgment type, importance, context-dependent reference priority, temporary marker and review horizon metadata.
- Existing schemaVersion 1 records remain unchanged and retain their historical values. No live or bulk data migration has occurred.
- Personal backup envelope v3 carries v1/v2 memories plus owner-scoped suppression events; v1 and v2 envelope imports remain supported. Stable document IDs are separated from provenance source IDs for v2 export/import.
- Both the fresh Rules source and additive existing-project overlay contain a strict owner-only v2 create rule while retaining the v1 rule. Synthetic Emulator tests cover v2 owner access and rejection of public/shared scope escalation.
- Personal-memory suppression/restore is implemented as an owner-only lifecycle event plus a per-memory transactional active pointer; events store IDs/state, never memory text, and survive backup/restore by stable record ID. Active event/pointer create and restore must be paired in the same atomic write; legacy active events with no pointer can be restored without creating an empty pointer. Orphan targets stay suppressed until the exact memory is restored; conflicting or remapped IDs fail closed. Suppression backup restore groups are split to four cross-document-validated pairs per Firestore batch to stay below the 20-call Rules budget. Physical deletion is disabled in the student client and denied by both fresh Rules and the existing-project overlay. Manual create/list/backup/restore now share a 500-record client-side ceiling; normal client create checks existing count, but this is not a server-enforced quota against concurrent or legacy writers.
- Suppression currently applies only to manually saved personal memories. It does not implement natural-language forgetting or per-user filters for shared club/band knowledge. The AI Gateway still does not retrieve personal memory; the UI clearly discloses that the suppression state does not change current AI responses.
- No memory retrieval to external AI has been enabled. Review horizons do not trigger automatic expiry or deletion.

## Confirmed decisions to preserve

- Use existing Firebase project light-65413; no new Firebase project, destructive migration or legacy-data migration.
- Vanilla HTML/CSS/JavaScript; no React.
- Target is smartphone/iPhone PWA. Chromebook is development-only.
- AI model selection is closed: Cloudflare Workers AI @cf/google/gemma-4-26b-a4b-it. Do not restart model comparisons without a concrete blocker.
- Light/Oto share the same selected model; server-side persona instructions and routing distinguish them.
- AI chat is only available after active club membership approval (user-selected policy B). Personal data areas can remain owner-only before approval.
- New bands stay masterUid: null / masterElectionStatus: pending_policy until the first-bandmaster method is decided. Do not add voting, automatic selection or automatic appointment. New-band join applications and old pending approvals remain blocked until policy is resolved.
- Band-formation request initiation authority is still provisional; do not make it definitive without the user's decision.
- Timetable is read-only in Raimei; the teacher-managed Google Sheet remains source of truth.
- No teacher Auth account, teacher profile or teacher membership is assumed or created. Existing root admin.html is the administration entrypoint, using existing authorized administrator login; Teacher role is not System Admin.
- Avatar design is a separate stream and must not block core app development. Finished avatar assets will be integrated after independent acceptance/optimization.

## Implemented in the development branch

- UID-based email/password account foundation and profile; membership application and management approval.
- Personal conversations/history and Light/Oto mode UI; the AI composer is gated until approved membership.
- Personal-memory manual create/read with owner-specific reference suppression/restore; physical deletion is default-deny pending an audited management workflow. Local personal PDF library stores the original Blob in IndexedDB and renders page images with PDF.js instead of flattening to text.
- Encrypted personal backup/restore and read-only conversation archive.
- Club and band shared knowledge with provenance; club-wide read-only history timeline and manager append interface; announcements.
- Band request/roster operations, equipment register and correction proposals, trouble states and append-only audit history, band events/history.
- Read-only timetable mirror, basic personal notifications and PWA shell.
- Root administrator site exposes the new Raimei club workflows while preserving legacy Light OS panels, with teacher/System Admin role separation.
- AI Gateway source implements Firebase ID-token verification, active-membership / owner-conversation checks, server-owned persona prompts, fixed Gemma 4 model, idempotent reply persistence, pre/post inference authorization checks and fail-closed rate-limit requirements.
- Optional Firebase App Check initialization is now supported when an Enterprise site key is supplied; active Firebase config remains blank.
- The AI Gateway uses only the latest 12 complete messages up to an aggregate 20,000-character cap. The latest message is never character-truncated; older messages that do not fit are omitted whole, and a latest message over the cap is rejected. Active conversation text is pseudonymized before Workers AI inference; saved personal memory, club knowledge, band knowledge and PDF records are not retrieved.

## Current verification evidence

Latest code-bearing PR HEAD verified: 24330295b330c36690d783bba86ab331465c5f7d.
- App PR CI #1123 passed **170/170 tests**, 0 failures; npm run check passed.
- Firestore Rules PR CI #777 passed **103/103 tests**, 0 failures. Tests cover paired suppression event/pointer creation and restore, rejection of either side being written alone, legacy active-event restore without a pointer, standalone restored-pointer denial, and default-deny physical deletion.
- AI Gateway PR CI #656 passed **57/57 tests**, 0 failures; npm run check passed.
- Gateway coverage includes deterministic retry after a completed assistant reply, rejection of mismatched/stale replies, PII masking before inference, and preservation of complete 13k+ messages with a trailing pseudonym token.
- Gateway prompt construction no longer slices messages after masking. It preserves the full content selected by the upstream 12-message / 20,000-character raw-input limit.
- Rules coverage includes fresh Rules plus the additive existing-project compatibility overlay. It uses the public synthetic legacy fixture, not the exact private 2026-12-22 production Rules source.
- These are code/CI results only. They do not constitute Worker deployment, real AI inference, Firebase production verification, live data migration, or iPhone acceptance testing.
## Release-blocking gates

1. Memory/knowledge integration and external-AI scope. The Gateway currently does not retrieve saved memories or shared knowledge. The 2026-11-22 audit leaves P08 (what stored personal/teacher/third-party data may be sent externally) unresolved. Do not inject personal memory or shared knowledge into the model yet. Complete the M01–M10 traceability plan in RAIMEI_MEMORY_TRACEABILITY_20261224.md; keep any future retrieval flag off until P08 is decided.
2. Exact private Rules source. The source was already supplied by the user. Historical original path: /mnt/data/RAIMEI_CURRENT_FIRESTORE_RULES_2026-12-22.rules (1,122 lines / 60,907 bytes). Historical regenerated combined candidate: /mnt/data/RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-23_LATEST.rules (1,170 lines / 68,463 bytes). Both files are absent from the current runtime and all nine paginated Library listing pages. Do not ask the user to re-upload or paste them; do not substitute old November Rules. Once the existing original is recovered, run the strict local Emulator command against the original + overlay with synthetic test data only. The runner currently checks path/file identity, fixture mismatch, byte/line metadata and composition, and prints SHA-256; a historical source digest was not recorded or pinned.
3. Firebase App Check and Web App configuration. The public Firebase Web configuration is already in the repository's existing main/index.html; do not ask the user to re-provide public values. The new branch intentionally leaves firebase-config.js blank. The old main code has an empty reCAPTCHA Enterprise site-key placeholder; confirm whether App Check is enforced on the new Firestore/Auth paths and register the new web surface/site key if required. Optional initialization code is implemented but no real config is supplied.
4. Worker setup. Configure the intended public URL, Firebase project/club Vars, minimum-privilege service account secret, AI binding and a unique Rate Limiting namespace. The code fails closed if the binding/config is absent. Do not turn AI_ENABLED on yet.
5. Privacy / school / minor-user review. Review external text sent to Cloudflare, provider terms, applicable retention/data-processing terms, user notices/consent, authorized operators, monitoring, abuse controls and emergency disable process. Cloudflare documents zero retention/no training for standard Workers AI inference that does not invoke stateful features, but it may retain operational metadata and legal exceptions apply. Application transcripts are still stored in Firebase by design; Cloudflare's provider-level commitment is not a system-wide no-storage guarantee or school/privacy approval.
6. Band policy. The first-bandmaster assignment method and band-request initiation authority remain unresolved. Keep guarded operations blocked rather than inventing a vote or automatic selection.
7. Controlled release. After exact Rules review and configuration, run positive/negative authorization tests, real model Gateway checks with synthetic data, PWA install/login/recovery tests and a full iPhone acceptance run. Only then ask for user-led Console review and publication decisions.

## Not part of the first-cohort denominator

- Avatar redesign and integration; it continues independently and does not block the core release.
- Voice input/output, camera/photo ingestion, cloud/band PDF sharing, automatic knowledge extraction/reconciliation, advanced automatic memory workflows, automated Google Sheets sync, public/general release and physical Light Driver concepts. Do not silently add these to the first cohort scope; record them as separate later milestones.

## Immediate next execution order

1. Close the App Check and Rules CI on the exact current HEAD and update the work log with actual run IDs/counts.
2. Continue code-only release preflight work and review the Gateway / App config paths; keep all production values blank and AI disabled.
3. Maintain a recovery-only search for the already-supplied private Rules source. Do not ask the user to repeat submission.
4. Once an actual user-side/authorized admin action becomes unavoidable, present the exact action and its prerequisites. Until then, continue independently.

## 2026-12-25 — Current code verification snapshot

- Latest code-bearing PR HEAD: `53f0f7ef78166cfb81e6e727abcca2f76e422897`; PR #4 remains Draft/open/unmerged. Documentation-only PR HEAD `b10912a7ac7fa1fbe0f372242327552ff885f4b3` was separately revalidated by CI.
- App foundation PR CI #1095: **167/167 passed**, zero failures; `npm run check` passed.
- AI Gateway PR CI #624: **51/51 passed**, zero failures; `npm run check` passed.
- Firestore Rules PR CI #749: **101/101 passed**, zero failures. Coverage includes fresh Rules and the public synthetic existing-project compatibility fixture plus additive overlay.
- Current code hardening closes the reverse-direction suppression-event/state-pointer gap, pairs active event and pointer writes, refuses active pointer replacement while the old event remains active, and protects suppression-referenced stable memory IDs during backup restore.
- The release estimate remains approximately **53% initial-cohort readiness / 70% code-level maturity**. These are planning estimates and are not increased just because automated tests pass.
- Exact private 2026-12-22 production Rules Emulator verification remains outstanding; CI uses the synthetic public legacy fixture and does not prove the private source. Do not request the same previously supplied source again; do not substitute old Rules.
- Deployment, provider/minor-user/school policy review, unresolved band policy, real Firebase integration, and iPhone PWA acceptance remain open gates. No production Firebase changes, Rules publish, Worker deployment, AI activation, Pages publication, PR merge or pilot occurred.

## 2026-12-25 — CI recovery / latest branch evidence

- Latest PR branch HEAD: `4a6314870f5cf5452d843c4751b90950ada87a2a`; PR #4 remains Draft/open/unmerged.
- App code at `24b87404178b72dda32c1a7788761ae8f7a27b55`: App workflow #1135 **170/170 passed**, zero failures; `npm run check` passed.
- Gateway code at the same code-bearing HEAD: Gateway workflow #669 **59/59 passed**, zero failures; `npm run check` passed. Request-scoped fetch now propagates incoming disconnect cancellation and applies a 10-second timeout to each upstream HTTP fetch. It does not cancel Workers AI binding inference.
- Rules at the later test-only HEAD `4a6314870f5cf5452d843c4751b90950ada87a2a`: Rules workflow #793 **103/103 passed**, zero failures. The emulator regression now tests both valid re-suppression after a previous restore and denial of replacement while the existing event remains active.
- Rules CI still uses fresh Rules plus the public synthetic existing-project fixture/additive overlay. It does **not** verify the exact private 2026-12-22 production Rules source; that remains a release blocker.
- The latest Rules test-only commit does not modify App or Gateway source, so the App/Gateway test and syntax-check evidence at the preceding code-bearing commit remains applicable.
- These are automated code checks only. They do not prove real Firebase compatibility, deployed Worker behavior, actual AI inference, production privacy configuration or iPhone PWA acceptance.
- Readiness remains approximately **53% initial-cohort readiness / 70% code-level maturity**. No deployment, merge, pilot, production write or publication occurred.

## 2026-12-25 — PWA bootstrap / App Check audit

- The Firebase Web App config, App Check site key and Gateway endpoint remain blank. No private credential is shipped in the client.
- Firebase App Check is initialized by the client only when the complete Firebase Web config and public reCAPTCHA Enterprise site key are present. This does not reveal whether App Check enforcement is enabled in Firebase Console. Confirm existing-project enforcement, register the intended Web App and approved domains, and configure the public site key only after Console review. Do not enable production enforcement/deployment as part of this PR-only work.
- Fixed a PWA shell omission: root-level `firebase-config.js` is a direct startup dependency imported by `src/firebase.js`, but was missing from the Service Worker install precache. Added it, retained `gateway-config.js`, and bumped the shell cache to `raimei-shell-v24` so installed clients receive the revised shell.
- Added a static regression for both bootstrap config cache entries and cache-version rotation. App workflow #1139 passed **171/171**, zero failures, with `npm run check` successful at commit `829c9198e4a2059f646af7012c542803bf89bbf1`.
- This is an offline bootstrap/cache correction only. It does not make the app operational or clear any external configuration/approval gate.

## 2026-12-25 — Gateway response-body timeout refinement

- The Gateway's request-scoped HTTP timeout now covers full upstream response-body consumption, not just response headers. Client-disconnect cancellation remains connected until the body finishes.
- The wrapper buffers at most 1,000,000 bytes per upstream response, strips stale transport length/encoding headers on the reconstructed JSON response, and fails closed on an oversized response.
- Regression coverage includes timeout during a stalled response body and client disconnect during body consumption. Gateway workflow #676 passed **61/61**, zero failures, with `npm run check` successful at commit `a1888b044503ab98eb1652bfc813886fb7d4c6b6`.
- This is a per-upstream-HTTP-request bound only. It does not establish a total Gateway request deadline or cancellation of Workers AI binding inference.

## 2026-12-25 — Latest PR HEAD verification

- Latest PR HEAD: `58f81c769f250ab0046e8f1690b2bb204882709e`; PR #4 remains Draft/open/unmerged.
- App workflow #1146 passed **171/171 tests**, zero failures; `npm run check` passed.
- AI Gateway workflow #682 passed **62/62 tests**, zero failures; `npm run check` passed. Timeout/disconnect handling now remains active through full upstream response bodies, includes a 1 MB response cap, and has a compatibility-date regression guard for Worker `Request.signal`.
- Firestore Rules workflow #802 passed **103/103 tests**, zero failures.
- All three workflows verified the same latest PR HEAD. Rules tests still use fresh Rules and the public synthetic existing-project fixture/overlay, not the exact private 2026-12-22 production Rules source.
- The Firebase bootstrap module is included in the PWA install precache, cache generation v24 is in use, and the regression test checks both root config entries.
- These remain automated code/CI results only. No actual Firebase Console state, deployed Worker, model inference, live Firestore, or iPhone-installed PWA operation was exercised.
- Readiness remains approximately **53% initial-cohort readiness / 70% code-level maturity**. Do not increase it based solely on CI.

## 2026-12-25 — Text-first AI implementation snapshot

- The current engineering priority is the text-first Light/Oto conversation. Avatar work remains separate so it cannot block chat; the user is coordinating the separate avatar-design workroom.
- AI chat now includes an opt-in shared-club-knowledge retrieval path: new records get a bounded Japanese/English search token index; Gateway reads only the club-common knowledge collection with the caller ID token; relevant sources are ranked and included in the model context; source references persist with the assistant reply and are shown below it.
- Retrieved evidence is pseudonymized together with the conversation and JSON-quoted as untrusted source data. Personal memories, band-only knowledge, PDFs, archives and teacher/private records are not queried.
- The retrieval switch `RAIMEI_CLUB_KNOWLEDGE_RETRIEVAL` remains unset/off by default. No production Vars/Secrets or live data were changed. Existing knowledge created before the search index field will need an approved migration/replacement if retrieval is later enabled.
- The chat UI now renders stable Light/Oto identity IDs and an L/O fallback slot, plus saved source references. The avatar integration contract documents the planned Admin-managed persona settings and same-origin asset catalog. No Admin editor, avatar assets or 3D renderer has been added yet.
- Latest verified code HEAD `43fb82cfd7c9d5df0c1a772dbee9506bb4246cad`: App #1201 **178/178**, Gateway #741 **89/89**, Rules #842 **103/103**; zero failures. App/Gateway `npm run check` passed.
- These are synthetic/mocked CI checks, not live Firebase or model inference. Gateway remains undeployed, AI remains disabled, and Firebase/Gateway public settings remain blank.
- Progress planning estimates: overall initial-cohort readiness remains approximately **53%**; text-first AI code maturity is estimated approximately **50%**; avatar integration foundation approximately **20%**. These estimates do not represent actual model quality or real-device operation.

### AI-first next work
1. Add a versioned synthetic evaluation set for ordinary chat, Light/Oto routing, evidence citation, uncertainty, conflicting/old sources and untrusted source text.
2. Continue code-level prompt/routing refinements against that evaluation set without real student data.
3. Prepare exact synthetic-data test/deployment instructions for the future user-authorized Firebase/Worker setup. No external secrets, billing changes, production writes or activation.
4. After the chat is independently usable, implement the Admin avatar settings editor, asset catalog and 3D renderer according to `RAIMEI_AVATAR_INTEGRATION_CONTRACT_20261225.md`.

School/teacher policy and privacy approvals remain the responsibility of the user and school teacher. Engineering should keep the required notices, permissions and fail-closed boundaries, while avoiding treating those approvals as the AI coding work.

## 2026-12-25 — Existing Admin avatar upload reuse

- The existing Admin site already supports Light/Oto VRM/GLB uploads via `light_avatar_files/{light|oto}` plus chunk docs. The `light_avatar_config/main` beta toggle applies to the old root student site only; it does not enable avatar mode in the new PWA.
- The new PWA now reads only the two small avatar metadata documents after active club membership is verified. It validates metadata and falls back to the L/O text mark if missing, invalid or denied. It does not fetch chunks or render 3D yet.
- Fresh Rules and the additive existing-project overlay now permit active club members to read only the two known avatar metadata docs and their chunk paths; only System Admin may modify them; list access is denied. The composer guard has been narrowed so it protects legacy `light_*` collections while allowing the approved `light_avatar_*` namespace.
- Synthetic Emulator tests cover member reads, outsider denials, member write denials and System Admin updates in both fresh Rules and the synthetic compatibility overlay.
- Latest PR HEAD `08c1d363d36a6e886c674b1fb31d689725c55b93`: App #1233 **182/182**, Gateway #768 **91/91**, Rules #873 **105/105**; all zero failures. App/Gateway `npm run check` passed.
- Rules CI does not verify the exact private 2026-12-22 production Rules source. No Rules publication, Firebase production write, Worker deployment, Pages publication, PR merge or pilot occurred.
- Planning estimates: overall first-cohort readiness ~53%; text-first AI source/code maturity ~50%; avatar integration foundation ~35%. No percentage increase for CI passing alone.

## 2026-12-25 — Final avatar metadata integration CI snapshot

- Latest verified code-bearing PR HEAD: `b17e5e73df82c564fb02f13e4066861ee775f4a3`.
- App #1238 **182/182**, Gateway #773 **91/91**, Firestore Rules #881 **106/106**; all zero failures. App and Gateway `npm run check` passed.
- The additive Rules composer guard now permits only the approved `light_avatar_config` and `light_avatar_files` namespace while continuing to reject unrelated legacy `light_*` collections.
- Existing Admin avatar upload metadata is readable by active club members; write/update/delete remains System Admin only. The new app loads metadata only, not binary chunks; no VRM/GLB renderer is included yet.
- Rules tests use the public synthetic existing-project fixture/overlay and fresh Rules, not the exact private 2026-12-22 production Rules source.
- No live data write, production Rules publish, Worker deployment, AI activation, Pages publication, merge or pilot occurred. Planning estimates remain ~53% overall readiness, ~50% AI chat code maturity, ~35% avatar integration foundation.

## 2026-12-25 — AI quality evaluation foundation

- Fixed comparison-intent retrieval: explicit comparisons of old and current records now include both temporal scopes; past-only queries remain historical; ordinary requests remain current-only.
- Added human-scored 8-dimension evaluation (16 points maximum), minimum 10 cases, 90% case pass rate at 13/16 or higher, average 13/16 and zero critical failures. Critical failures cannot be averaged away.
- The synthetic corpus and evaluator are deterministic source/test infrastructure only. No live Gemma outputs were run or scored.
- Latest verified PR HEAD `9f2ed10a13e32b15b472b6b4ae49d7eca179c9f5`: App #1245 **182/182**, Gateway #791 **101/101**, Rules #888 **106/106**; all zero failures. App/Gateway syntax checks passed.
- Overall readiness remains approximately 53%; text-first AI code maturity is estimated approximately 53%; avatar foundation approximately 35%. Actual model quality, Worker deployment, Firebase live compatibility, exact private Rules Emulator verification and iPhone acceptance remain open.



## 2026-12-25 — Chat recovery and quality-report milestone (current)

- Persisted conversation mode `auto|oto` is now used for explicit Oto mode. Opening a conversation restores it; changing it updates the existing conversation field; changing mode while a reply is pending is blocked to preserve retry identity.
- Light/Oto auto routing now gives specific PA/technical troubleshooting terms to Oto while operational requests such as duty allocation, scheduling and equipment inventory take priority for Light. This remains a deterministic heuristic and is covered by synthetic Japanese routing cases.
- The synthetic QA corpus now has 16 cases, including missing-evidence prompts, mixed technical/operational intent, current-vs-historical comparison and ambiguous openers.
- Human QA tooling validates a full synthetic run report (exact corpus coverage, timestamp, model, commit, reviewer, repeat index, retrieval setting and full response capture) and calculates the 8-dimension / 16-point scorecard with critical-failure overrides. A CLI can generate a blank corpus template and score a completed report without echoing response text. No Gemma response has yet been generated or scored.
- Latest code-bearing commit: `d6f34c312ec198ae1e1a03c9a4de6c22e900bbb9`; all three workflows validated this exact source/test state. App #1281: **183/183 pass**, zero failures; `npm run check` passed. Gateway #849: **108/108 pass**, zero failures; `npm run check` passed. Firestore Rules #920: **106/106 pass**, zero failures. PWA Service Worker shell cache is v29 to ensure installed clients receive the mode-persistence fix.
- These are synthetic/source CI results only. Firestore Rules tests use fresh Rules plus the public synthetic existing-project fixture/additive overlay, not the exact private 2026-12-22 production Rules source.
- Planning estimates: **53% overall initial-cohort release readiness**, **49% AI program completeness** under the current weighted workstream model, and **35% avatar integration foundation**. These are not model quality metrics.
- Worker remains undeployed, `AI_ENABLED` off, Firebase Web config/Gateway URL blank, club knowledge retrieval unset/off. No real Gemma calls, iPhone acceptance, production writes, Rules publication, Worker deployment, Pages publication, PR merge or pilot.


## 2026-12-25 — Disconnect-aware reply persistence

- Workers AI binding `env.AI.run()` currently documents `stream` but no `AbortSignal` cancellation parameter. The Gateway's HTTP fetches propagate `request.signal` and have 10-second per-fetch timeouts; model inference itself has no verified cancellation or total deadline.
- If the client disconnects during inference and the Worker invocation remains active, the completed reply is followed by a new bounded fetch scope to re-check membership/conversation/latest-message and save the deterministic assistant document. The user can then retry/reopen and read the saved response.
- This is not durable background processing or a guarantee across Worker runtime termination. Concurrent requests can still pay for two inferences before one deterministic write wins.
- Latest code-bearing commit: `d4bc794651b5c534add95cc78764b0aafc8dba32`. App #1286: **183/183**; Gateway #857: **110/110**; Rules #925: **106/106** — all passed, zero failures; App/Gateway syntax checks passed. Rules suite remains synthetic compatibility coverage, not the exact private production Rules source.


## 2026-12-25 — Source and model-output PII defense-in-depth (latest)

- Code-bearing commit: `f3f4c66dffe9f07d6f964c2163a97c76eaad4f87`. The Gateway applies the same request-scoped masker to generated assistant text before it restores only identifiers present in user-authored messages. Source-only and model-invented names/contacts remain pseudonymized when they match the current detection patterns.
- Test-only follow-up commit / verified CI HEAD: `566fce81d7623bb5d7f9f3aaada7e16334de2cc7`. This corrects the output-redaction regression-test import and regular-expression assertions; no runtime-source change was made in that follow-up.
- Synthetic regressions cover identifiers found only in retrieved source evidence, compact reference metadata, model-generated output, and legacy cached assistant replies.
- Latest CI on verified test HEAD `566fce81d7623bb5d7f9f3aaada7e16334de2cc7`: App workflow #1300 **183/183**, Gateway #881 **117/117**, Firestore Rules #939 **106/106**; all zero failures. App/Gateway `npm run check` passed.
- Actions: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/51783981762 ; https://github.com/yakyouoranami723-cmd/light-only/actions/runs/51783981810 ; https://github.com/yakyouoranami723-cmd/light-only/actions/runs/51783981786
- Firestore Rules coverage is still fresh Rules plus the public synthetic existing-project fixture/additive overlay. It does not validate the exact private 2026-12-22 production Rules source.
- Pseudonymization is pattern-based, not full anonymization. Names without honorifics, nicknames, indirect identifiers and contextual combinations can be missed. No live Gemma output has been evaluated.
- Planning estimates remain **53% overall initial-cohort readiness**, **50% text-first AI program**, **35% avatar integration foundation**. These are milestone estimates, not AI accuracy or deployment readiness.
- PR #4 remains Draft/open/unmerged. Worker undeployed, `AI_ENABLED` off, Firebase Web config/Gateway URL blank, shared knowledge retrieval off. No production write, Rules publication, Worker/Pages deployment, merge, live model test or pilot.


## 2026-12-25 — Prompt-boundary integration test verified

- Runtime/code-bearing prompt change: `2b6c05647bcfc55372cff628f019cc94378dc2d5`; latest Gateway integration-test HEAD: `fa8f4819533f69f0fb85754dc4455587fb9a7477`; documentation-only branch HEAD at the update: `c5108336aca40e34b2467f2b60b6db2cb9d580ad`.
- The added mocked end-to-end regression runs the actual Gateway handler and prompt builder with synthetic Firestore knowledge and a mocked Workers AI Binding. It proves retrieved text and injection-like strings are not inserted into the system-role content and remain in a versioned JSON envelope on the latest user message.
- Exact common CI snapshot on `fa8f4819533f69f0fb85754dc4455587fb9a7477`: App #1313 **183/183**, Gateway #906 **120/120**, Firestore Rules #952 **106/106**; zero failures. App/Gateway syntax checks passed.
- This confirms prompt-message construction, not live model obedience or answer quality. No Gemma output has been scored.
- The Rules tests still use a public synthetic existing-project fixture and additive overlay. Exact private 2026-12-22 Rules source validation remains blocked.
- Planning estimates remain **53% overall readiness**, **50% text-first AI**, **35% avatar integration foundation**. Live Firebase/Worker, school approval, deployment, AI enablement and iPhone acceptance remain release gates.


## 2026-12-25 — Latest common CI snapshot (question-preservation test included)

- Runtime/code-bearing prompt change: `2b6c05647bcfc55372cff628f019cc94378dc2d5`; latest test/common CI HEAD: `d22f2039a2c2dc71383b75c31174f802bb2f01e1`.
- The latest mocked end-to-end Gateway prompt test now confirms that source text remains in the JSON reference envelope and the user's original question remains intact at the beginning of the latest user-role message.
- Exact common CI snapshot on `d22f2039a2c2dc71383b75c31174f802bb2f01e1`: App #1317 **183/183**, Gateway #914 **120/120**, Firestore Rules #956 **106/106**; all zero failures. App/Gateway syntax checks passed.
- This verifies message construction and synthetic PII boundaries, not live model obedience or answer quality. No Gemma output has been scored.
- Rules tests use a public synthetic existing-project fixture and additive overlay. Exact private 2026-12-22 Rules validation remains blocked.
- Estimates remain **53% overall readiness**, **50% text-first AI**, **35% avatar integration foundation**. Live Firebase/Worker, school approval, deployment, AI enablement and iPhone acceptance remain release gates.
