# RAIMEI Initial Cohort Release Readiness — Mid-February 2027

Snapshot date: 2026-12-24
Target: an early release to third-year club members around mid-February 2027, followed by use of the same completed system by first- and second-year members. The early cohort is a staged rollout, not a reduced or disposable feature set; all in-scope production behavior must be complete before wider distribution.
Status: Development branch only; PR #4 remains Draft/open/unmerged. No real operation, school/club pilot, Firebase production write, deployment or iPhone acceptance test has occurred.

## Progress estimate

Initial-cohort readiness: approximately 52%.
Code-level implementation maturity: approximately 69%.

These are planning estimates, not measured test metrics. The weighting is explicit so future updates can be recalculated rather than guessed.

| Workstream | Weight | Estimated completion | Weighted contribution | Evidence / remaining work |
|---|---:|---:|---:|---|
| Core app and club workflows | 30% | 75% | 22.5 | UID auth, member approvals, chat UI/history, manual personal memory schema v2 with v1 preservation, v1/v2 backup compatibility, local PDF, club/band knowledge, club history, band/equipment/trouble/event flows, announcements, read-only timetable and root admin site exist in code. Memory suppression, review workflow and scheduled reminders remain. |
| AI / Gateway implementation | 20% | 65% | 13.0 | Gemma 4 fixed, server-side identity and conversation ownership checks, Light/Oto prompts/routing, idempotent assistant write, fail-closed rate-limit requirement and disabled flag exist. Gateway does not yet use saved personal/club/band memory; Worker is not deployed and model has not been invoked from the app. |
| Rules / identity / legacy compatibility | 20% | 65% | 13.0 | Additive overlay, source-preserving composer, role split, synthetic compatibility tests and strict private-input runner exist. Public CI uses synthetic legacy fixture; exact private Rules source has not been reloaded into Emulator. |
| Privacy / school / operational policy | 10% | 35% | 3.5 | Owner-only personal data, member approval gate, AI-after-approval policy, source/certainty, and teacher/System Admin role split are implemented. Provider terms, minor-user data processing, retention, school approval, monitoring and emergency stop remain. |
| Deployment and configuration | 10% | 0% | 0 | Firebase public config and Gateway URL remain blank; Worker Vars/Secrets, AI binding/rate limit namespace and deployment are not configured. |
| iPhone acceptance and controlled-cohort test | 10% | 0% | 0 | No iPhone end-to-end test or live school/club trial has ever occurred. |

The weighted total is 52.0%, reported as about 52%. Code-level implementation maturity over the first three implementation workstreams is about 69% (48.5 weighted points out of 70). This does not mean the app is 69% ready to distribute. The estimate remains the last weighted baseline while the personal-memory v2/backup changes are verified. Passing source tests do not satisfy deployment, privacy/school, exact-Rules, retention/suppression or iPhone acceptance gates.

## Memory schema v2 work in this branch

- Personal-memory manual create/UI now writes schemaVersion 2 with separate source/assertion/certainty/validity, fact-vs-judgment type, importance, context-dependent reference priority, temporary marker and review horizon metadata.
- Existing schemaVersion 1 records remain unchanged and retain their historical values. No live or bulk data migration has occurred.
- Personal backup envelope v2 accepts v1 legacy records and v2 records. Stable document IDs are separated from provenance source IDs for v2 export/import.
- Both the fresh Rules source and additive existing-project overlay contain a strict owner-only v2 create rule while retaining the v1 rule. Synthetic Emulator tests cover v2 owner access and rejection of public/shared scope escalation.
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
- Personal memory CRUD; local personal PDF library stores the original Blob in IndexedDB and renders page images with PDF.js instead of flattening to text.
- Encrypted personal backup/restore and read-only conversation archive.
- Club and band shared knowledge with provenance; club-wide read-only history timeline and manager append interface; announcements.
- Band request/roster operations, equipment register and correction proposals, trouble states and append-only audit history, band events/history.
- Read-only timetable mirror, basic personal notifications and PWA shell.
- Root administrator site exposes the new Raimei club workflows while preserving legacy Light OS panels, with teacher/System Admin role separation.
- AI Gateway source implements Firebase ID-token verification, active-membership / owner-conversation checks, server-owned persona prompts, fixed Gemma 4 model, idempotent reply persistence, pre/post inference authorization checks and fail-closed rate-limit requirements.
- Optional Firebase App Check initialization is now supported when an Enterprise site key is supplied; active Firebase config remains blank.
- The AI Gateway uses only the latest 12 complete messages up to an aggregate 20,000-character cap. The latest message is never character-truncated; older messages that do not fit are omitted whole, and a latest message over the cap is rejected. Active conversation text is pseudonymized before Workers AI inference; saved personal memory, club knowledge, band knowledge and PDF records are not retrieved.

## Current verification evidence

Latest verified branch head: `db20660773ba21649f0c74a4f969ded8e5686185`.
- AI Gateway PR CI run #557 passed: **51/51 tests**, 0 failures; `npm run check` passed.
- App foundation push CI run #979 and PR CI run #980 passed: **150/150 tests**, 0 failures; `npm run check` passed. The suite includes memory schema v2 validation, v1 preservation, mixed-version backup compatibility, stable-record-ID/provenance separation, and authenticated-owner binding on restore.
- Firestore Rules push CI run #665 and PR CI run #667 passed: **96/96 tests**, 0 failures. The suite covers valid owner-only v2 memory creation, rejection of owner/scope/privacy/priority/enum escalation, and v1 compatibility.
- Rules CI uses the public synthetic legacy compatibility fixture + additive overlay. It does **not** use the exact private 2026-12-22 Rules source, which remains unavailable in the current runtime despite having been supplied earlier.
- Gateway regressions cover numeric HMAC pseudonyms, restoration limited to known tokens, fail-closed malformed/pre-existing token input, Japanese names and labelled fields, era dates, passport/account/license values, fullwidth phone/postal, IPv6, generic-role false positives, whole-message context selection, and the 20,000-character aggregate ceiling.
- These are code/CI results only. They do not constitute Worker deployment, real AI inference, Firebase production verification, live data migration, or iPhone acceptance testing.
## Release-blocking gates

1. Memory/knowledge integration and external-AI scope. The Gateway currently does not retrieve saved memories or shared knowledge. The 2026-11-22 audit leaves P08 (what stored personal/teacher/third-party data may be sent externally) unresolved. Do not inject personal memory or shared knowledge into the model yet. Complete the M01–M10 traceability plan in RAIMEI_MEMORY_TRACEABILITY_20261224.md; keep any future retrieval flag off until P08 is decided.
2. Exact private Rules source. The source was already supplied by the user. Historical original path: /mnt/data/RAIMEI_CURRENT_FIRESTORE_RULES_2026-12-22.rules (1,122 lines / 60,907 bytes). Historical regenerated combined candidate: /mnt/data/RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-23_LATEST.rules (1,170 lines / 68,463 bytes). Both files are absent from the current runtime and all nine paginated Library listing pages. Do not ask the user to re-upload or paste them; do not substitute old November Rules. Once the existing original is recovered, run the strict local Emulator command against the original + overlay with synthetic test data only. The runner currently checks path/file identity, fixture mismatch, byte/line metadata and composition, and prints SHA-256; a historical source digest was not recorded or pinned.
3. Firebase App Check and Web App configuration. The public Firebase Web configuration is already in the repository's existing main/index.html; do not ask the user to re-provide public values. The new branch intentionally leaves firebase-config.js blank. The old main code has an empty reCAPTCHA Enterprise site-key placeholder; confirm whether App Check is enforced on the new Firestore/Auth paths and register the new web surface/site key if required. Optional initialization code is implemented but no real config is supplied.
4. Worker setup. Configure the intended public URL, Firebase project/club Vars, minimum-privilege service account secret, AI binding and a unique Rate Limiting namespace. The code fails closed if the binding/config is absent. Do not turn AI_ENABLED on yet.
5. Privacy / school / minor-user review. Review external text sent to Cloudflare, provider terms, applicable retention/data-processing terms, user notices/consent, authorized operators, monitoring, abuse controls and emergency disable process. The model page currently advertises a zero-data-retention feature, but this alone is not school/privacy approval.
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