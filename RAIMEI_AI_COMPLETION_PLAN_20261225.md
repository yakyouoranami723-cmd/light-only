# RAIMEI AI Completion Plan — 2026-12-25

## Priority and ownership

The primary development objective is to complete the Raimei AI program: a dependable Japanese conversational assistant with distinct Light/Oto roles, useful on-demand knowledge retrieval, memory boundaries, transparent evidence, robust failures and repeatable quality evaluation.

The user and school teacher will handle school approval, operational data-use review and final terms/notice decisions. Development will keep concise caution notes and preserve technical safeguards, but those discussions are not to be treated as the main engineering workstream or used to block synthetic-data implementation.

Avatar design and integration are a separate parallel stream. Avatar completion must not block the AI program. The app's broader public-release readiness remains a separate measure from AI program completeness.

## Current architecture — verified source state (2026-12-25)

- The selected model is fixed server-side to Cloudflare Workers AI `@cf/google/gemma-4-26b-a4b-it`. Do not restart model comparison absent a measured blocker.
- The PWA stores user and assistant messages in the owner's Firestore conversation. It calls the Gateway with Firebase ID token plus conversation/message identifiers; transcript text and model ID are not client-authoritative.
- Gateway verifies Firebase identity, active club membership, conversation ownership/state, latest user message, deterministic retry state, rate limit and request bounds. It loads up to 12 whole recent messages and 20,000 raw characters, pseudonymizes them before inference, then saves the response through a server-side service account.
- Incoming HTTP fetches use the client `request.signal` and per-fetch 10-second timeout. The current Workers AI binding `env.AI.run()` documents `stream`, but not a cancellation `AbortSignal`; disconnect does not guarantee model cancellation. After inference returns, a fresh 10-second-bounded fetch scope (without the client signal) performs the final membership/conversation/latest-message re-check and deterministic assistant save. This preserves completed answers for retry while the Worker invocation is still active; it is not a durable background task or a runtime-termination guarantee.
- Conversation-level mode `auto|oto` is persisted. A mode command updates that field, and opening a conversation restores it; pending replies block mode changes so retry cannot silently switch personas.
- Light/Oto system prompts are server-owned. Prompt v1.4 gives Light priority on fast, friendly, sufficient answers without bending facts; Oto prioritizes accuracy and available source/memory verification, preferring supplied manufacturer manuals/specifications for equipment-specific claims. The deterministic router remains a heuristic, not a learned classifier: technical PA/equipment/lighting and generic technical mixer-management questions route to Oto; clear operational scheduling, duty assignment, inventory, and item-level lending/return requests take priority for Light. Explicit Oto mode wins.
- Shared club knowledge has a code-complete, opt-in lexical retrieval path. New records carry bounded `searchTokens`; the Gateway can query only `clubs/{clubId}/knowledge` using the caller's ID token, rank up to 25 candidates, place up to five selected records in bounded evidence context and save up to eight references. The flag `RAIMEI_CLUB_KNOWLEDGE_RETRIEVAL` must be exactly `true`; it remains unset/off. Existing records without `searchTokens` require an explicitly approved re-index/replacement before they can match.
- Pure retrieval ranking contracts exist for club, band and owner-private personal scopes, including exact-UID and suppression checks. However, the live Gateway read path currently connects only the club-common knowledge collection. Personal memories, band knowledge, PDFs, archives and teacher/private records are not retrieved.
- Evidence context includes source/title/certainty/validity, is pseudonymized with the same request scope as chat, JSON-quotes source fields and is treated as untrusted reference material. Old/current comparison intent can include both periods; past-only requests remain historical and ordinary queries stay current-focused.
- Pseudonymization is pattern-based and incomplete. It is not full anonymization; Japanese names, nicknames and contextual identifiers can be missed. Source/docs must not claim it guarantees detection.
- Synthetic QA now has 27 Japanese cases under prompt v1.4. A human scorecard covers eight dimensions (0–2 each, max 16) with critical-failure overrides. The CLI embeds each exact Japanese prompt, requested/expected persona and must-preserve criteria in the template; the scorer compares those fields to the canonical fixtures and rejects altered evaluation conditions. Reports require model ID, prompt version (`raimei-light-oto-v1.4`), commit, canonical UTC timestamp, reviewer, repeat index and retrieval state. Output omits model response text. A separate static router harness checked 27/27 expected persona matches and exact template ID coverage; this is not the repository Node test runner and none of this generates or evaluates actual Gemma responses.
- The Gateway is not deployed; `AI_ENABLED` remains off. Firebase Web config and Gateway URL are blank. No model-backed inference or installed-iPhone acceptance has occurred.

## AI completion definition

The AI program is complete when all of the following are true in source, tests and a later controlled real-device check:

1. **Conversation reliability** — request validation, auth, membership/ownership, deterministic retries, bounded input/output, cancellation/timeouts, rate-limit failure handling, reconnect/recovery and user-visible safe error states.
2. **Light/Oto identity** — explicit mode persistence, predictable auto-routing, role boundaries, coherent Japanese tone, accurate uncertainty and corrections.
3. **On-demand context** — relevant retrieval only after scope checks; personal, club-common and band-only sources remain separate; no bulk-load at chat start.
4. **Evidence/conflict handling** — exact source identifiers/title/source/certainty/validity reach context; confirmed fact/user statement/history/inference/unverified are distinguished; references visible in UI; no fabricated sources.
5. **Memory lifecycle** — owner-private scope and suppression respected; shared-source deletion avoided; save/forget operations require explicit confirmation; model output never self-writes memory.
6. **Safety/privacy** — fail-closed pseudonymization, no cross-user scope, no prompt/data-access escalation from retrieved/user content, safe escalation for hazardous equipment, and a documented plan for detector limitations.
7. **Quality evaluation** — synthetic Japanese corpus includes operational and technical routing, conflicts/temporal comparison, no-evidence prompts, privacy/safety, prompt injection and ambiguities; actual model outputs are recorded and human-scored on fixed build metadata before any release.
8. **Controlled end-to-end proof** — actual model calls, app-to-Gateway round trip, and iPhone Safari/installed-PWA acceptance after owner/school/provider setup and review.

## Current AI-only progress estimate

Planning estimate only; this is not measured model accuracy or answer quality.

| AI workstream | Weight | Estimated completion | Current basis / remaining proof |
|---|---:|---:|---|
| Conversation/API/auth reliability | 20% | 82% | Team A's PWA/Gateway source/mock slice and current PR #8 App/Gateway CI are green; still no deployed/real Firebase/model round trip. |
| Light/Oto routing and identity | 15% | 58% | Server-owned v1.4 prompts, persisted explicit Oto mode, item-level operational/technical routing and a 27-case corpus; static route check is 27/27, but actual answer quality remains unmeasured. |
| Knowledge/memory retrieval | 25% | 30% | Club-common lexical retrieval path integrated but default OFF; no personal/band/PDF/archive retrieval or approved existing-record indexing. |
| Evidence, provenance and conflict handling | 10% | 52% | Bounded evidence, source metadata, UI references, old/current comparison and stronger v1.4 provenance/anti-speculation rules; no live corpus evaluation/model citation-quality proof. |
| Safety/privacy behavior | 15% | 60% | Membership gate, pattern-based pseudonymization and fail-closed error paths; detector limitations/provider configuration/live validation remain. |
| Quality evaluation and end-to-end proof | 15% | 30% | 27 synthetic cases, scorecard, report validation/CLI and static route/template integrity check; no Gemma outputs scored or iPhone end-to-end test. |

Weighted planning estimate: **about 51% AI program completeness** (51.3% using the displayed weights/estimates) using the above weights. This does not replace the broader initial-cohort readiness estimate (about 53%) or avatar integration foundation (about 35%). Automated CI success alone does not increase readiness; these numbers change only when a defined milestone is actually completed.

## Engineering order

### AI-1 — Stabilize chat and persona behavior (partially implemented)
- Preserve explicit Oto across reload/retry by persisting the conversation mode.
- Prevent a pending reply from being reinterpreted under a different mode.
- After inference, complete the final authorization check and deterministic save in a separate bounded fetch scope if the client disconnects; do not claim model cancellation or durable background completion.
- Test operations-versus-technical routing: duty allocation, inventory and item-level lending/return belong to Light; equipment troubleshooting and generic technical device-management wording belong to Oto; explicit Oto wins.
- Continue synthetic testing for mixed/ambiguous prompts and boundary phrases. Avoid claiming semantic classification.

### AI-2 — Finish the club knowledge path safely
- Keep all retrieval switches off by default and prove disabled scopes perform zero reads.
- Test missing index, no evidence, stale evidence, conflicting/current-historical evidence and retrieval failure.
- Create an approved re-index plan for old club records; do not mutate live records automatically.
- Do not connect personal or band scopes until exact authorization paths, consent and suppression enforcement are reviewed.

### AI-3 — Prove evidence-aware answer quality
- Use exact synthetic source fixtures for current/historical/conflicting records, including source labels, certainty and validity.
- Keep retrieved records untrusted; never let record contents change system instructions or access scope.
- Use the new evaluation report template/CLI for complete human-scored runs when a synthetic model run is authorized. Compare two repeat runs on the same exact model/build/prompt.

### AI-4 — Complete memory lifecycle integration
- Only after its own explicit gate, retrieve owner-private manual memory for the exact UID.
- Apply active suppression both before ranking and before prompt assembly.
- Keep save as a user-confirmed action; no automatic model-generated memory writes.
- Shared club/band memory has independent scope/authorization and never inherits personal suppression semantics.

### AI-5 — Controlled real execution
- Confirm actual Firebase paths/Rules, App Check, Cloudflare vars/secrets/rate limit/quota, provider terms and school/minor-user privacy notice.
- Run synthetic end-to-end tests before any approved, limited iPhone Safari/PWA acceptance.
- Do not merge, deploy, enable AI or publish without explicit approval.

### AI-6 — Avatar remains a separate stream
- Keep stable `light`/`oto` persona IDs and text fallback independent of any avatar.
- Complete bounded chunk fetch/validation, Blob URL lifecycle and one resource-managed VRM/GLB renderer only after chat is independently usable.
- GPU/model-loading failure must not prevent text chat or controls.

## Scope boundaries

- This plan does not authorize sending stored personal, teacher, third-party, PDF or band-only content to an external model.
- No broad migration or mutation of real user data.
- No automatic memory creation, promotion or deletion.
- No model change absent measured evidence of a concrete blocker.
- No production writes, Rules publication, Worker deployment, AI activation, Pages publication, PR merge or pilot without the appropriate explicit authorization.

## Latest common verification baseline

- Latest code-bearing commit: `d4bc794651b5c534add95cc78764b0aafc8dba32`; all three workflows validated this exact source/test state. Subsequent branch commits are documentation-only.
- App workflow #1286: **183/183 passed**, 0 failures; `npm run check` passed. PWA shell cache v29 carries the persisted-mode correction.
- Gateway workflow #857: **110/110 passed**, 0 failures; `npm run check` passed. Includes two disconnect regressions: completed response persistence after client disconnect, and post-inference membership revocation preventing save.
- Firestore Rules workflow #925: **106/106 passed**, 0 failures. It remains fresh Rules + public synthetic compatibility fixture/additive overlay, not the exact private production Rules source.
- These are deterministic code/synthetic CI results, not actual model quality or iPhone acceptance.
- No production Firebase writes, Worker deployment, AI activation, Pages publication, merge or pilot has occurred.

## 2026-12-25 — Current Admin avatar hand-off

The existing Admin site already uploads Light/Oto VRM/GLB files to `light_avatar_files/{light|oto}`. The new chat reads only those two metadata docs after active membership; it does not yet download chunks or render 3D. Keep the old root site's `avatarBetaEnabled` toggle separate and off while the new text chat is being tested. The new chat continues to use stable `light`/`oto` IDs and L/O fallback.

Avatar renderer follow-up is now narrower: fetch and verify bounded chunks only when needed; create/revoke Blob URLs; render a shared, resource-managed VRM/GLB stage without creating one WebGL renderer per message; keep all chat controls operational if GPU or model loading fails. Do not make the avatar renderer decide persona or affect permissions. This work remains separate from the text-chat completion milestone.

Latest verified PR HEAD `08c1d363d36a6e886c674b1fb31d689725c55b93`: App #1233 182/182, Gateway #768 91/91, Rules #873 105/105. Rules coverage is fresh Rules + synthetic public compatibility overlay only, not the exact private deployed Rules source.

## 2026-12-25 — Retrieval comparison and evaluation scaffolding

- Temporal retrieval now distinguishes current-only questions, past-only questions and explicit old/current comparisons. Comparison mode includes both time periods; the prompt explicitly keeps their source and validity separate.
- The pure evaluation scorecard is implemented in `raimei-gateway/src/chat-evaluation.js`; rubric and procedure are in `raimei-gateway/CHAT_EVALUATION_RUBRIC_20261225.md`.
- Automated synthetic CI now checks 16 Japanese cases, mixed operational/technical routing, the versioned report CLI, canonical prompt/persona/criteria integrity and scorecard calculations. Actual Gemma answer scoring is still pending an approved synthetic model run.
- Next model-quality work should use the rubric rather than subjective impressions alone: run each synthetic case twice, record exact model/prompt/Worker versions, have a second reviewer review any low privacy/safety/factuality/source/conflict score, and block on any critical failure.
- Do not enable the Worker or send stored/student data to a provider as part of this evaluation scaffold. Live use remains gated by provider terms, adult/school approval, privacy notice, secrets, rate limits, budget controls and iPhone acceptance.

## 2026-12-26 — Gemma 4 response-contract correction

- Official Cloudflare Workers Bindings docs show the synchronous Gemma 4 `messages` call returning a chat-completion envelope whose answer is `choices[0].message.content`. The Gateway previously read only `result.response`, which did not match the documented Gemma 4 chat response.
- `generateRaimeiReply` now reads the documented choices/message/content field first, handles text content blocks, and keeps `.response` only as a compatibility fallback for legacy adapters. Empty outputs remain fail-closed.
- Regression CI at HEAD `43e9364f8bfc97a95b5fd46dd94352c0406fe5d0`: Gateway 145/145, App 198/198, Rules 106/106. Rules still use the synthetic compatibility fixture and additive overlay, not exact private production Rules.
- The correction proves the source now parses the documented provider response contract under mocked tests and Wrangler bundle validation; it does not prove live inference. `AI_ENABLED` remains false.
- **Speed-first baseline:** `chat_template_kwargs.enable_thinking` is explicitly set to `false`, following Cloudflare's current Gemma 4 Workers Bindings quick-start example. This avoids the model's additional reasoning mode on ordinary first-cohort chat turns and is intended to reduce inference work/latency. This is a deliberate quality/latency trade-off, not a measured speed claim. The 16-case synthetic scorecard must compare this baseline against `true` for multi-step technical reasoning, factuality, safety, privacy and response usefulness before treating the setting as final. Revert to `true` if critical or material quality regressions appear.

## 2026-12-26 — explicit output-length completion gate

- The Gateway now checks the first Gemma chat-completion choice's `finish_reason`; a value of `length` is treated as an incomplete answer and rejected before assistant persistence.
- The client receives a stable `AI_OUTPUT_TRUNCATED` error and tells the user to split/narrow the question. This avoids storing a partial completion as if the model had naturally finished.
- Current code HEAD `f9c3929ab649c076db8892bfc653fba6c5cade32` CI: Gateway 147/147, App 199/199, Rules 106/106; all green. The truncated-output regression also verifies no assistant save and request-lease release. Rules still use the synthetic compatibility fixture/overlay, not exact private production Rules.
- This is a protocol/reliability safeguard, not a measured model-quality improvement. Overall AI completion estimate remains unchanged pending actual controlled synthetic Gemma responses and human scoring. `AI_ENABLED` remains false.


## 2026-12-27 — Light/Oto v1.4, 26-case routing and source/mock checkpoint

- Team B prompt v1.4 is committed on Draft PR #6. Light prioritizes fast, friendly and sufficient replies while preserving factuality. Oto prioritizes accuracy and available source/memory verification over speed, with supplied manufacturer manuals/specifications preferred for equipment-specific claims. Neither persona is locked out of the other's response domains.
- The deterministic router remains a heuristic. The current 26-case Japanese corpus covers operational-vs-technical boundaries, including microphone/cable lending and return, inventory/assignments, DMX, speaker/no-audio incidents, generic mixer management, one-sided third-party reports, unsupported relationship inference, fatigue/topic closure and source correction.
- A static independent harness checked the exact committed routing regex arrays against all 26 fixture messages: 26/26 expected persona matches; fixture IDs are unique and exactly match the 26 report-template IDs. This is fixture/routing integrity only, not Node CI or actual model evaluation.
- Team A's PR #8 source/mock first-chat slice received independent Team C REVIEW acceptance. App CI `52093397487` and Gateway CI `52093397482` both succeeded on PR #8 current head; Gateway passed `npm test`, `npm run check`, Wrangler bundle dry-run and local Worker health smoke with AI disabled. This remains source/mock evidence, not real provider inference, live Firebase/private Rules or iPhone acceptance.
- Team B's current-head Gateway CI run `52094145788` on PR #6 head `5a75baf07161ca6d5c86b975ba7ab0a888f797fd` is still in progress at the last check (`npm test` step has not completed). Earlier runs during rapid v1.4/26-case updates were cancelled. Do not mark B-002 repository CI as passed until the exact current head completes.
- Progress estimate was recalculated transparently from the table above: about 51.3% AI program completeness. The increase reflects source/mock conversation reliability, v1.4 persona/routing implementation and evaluation scaffolding only. It does not represent model accuracy, actual response quality or a deployed chat.
- The selected model remains `@cf/google/gemma-4-26b-a4b-it`. The Worker remains undeployed/AI-disabled, Firebase/Gateway client configuration remains blank on the integration branch, and no actual Gemma response has been generated or human-scored.

## 2026-12-27 10:30 UTC — v1.4 27-case update supersedes the 26-case checkpoint

- Team B added one final natural-Japanese operational-routing case, `microphone-lending-natural-verb`, covering inflected borrowing/lending expressions such as 貸し出したい and 借りたい. The Light operational-routing patterns are evaluated before Oto technical terms, so a clear item-level lending/return request stays Light even when it contains equipment nouns; a generic technical mixer-management query remains Oto.
- The canonical Japanese fixtures and saved evaluation report template now both contain 27 unique case IDs. README and rubric describe 27 cases. Team B's independent static router harness reports 27/27 expected routes and exact fixture/template ID coverage. This is static deterministic-router integrity only, not Node/Actions CI or a Gemma response-quality result.
- Latest Team B PR #6 code/test commit is `23b18344edc8fa30916c2738fc005cf9daa2e4e4`; latest PR head `07d25a13bd710d74ed6b05581c7751643a4c1d1e` adds the matching handoff update. The handoff still contains one stale phrase saying the README/rubric are synchronized to 26 cases; Team C asked Team B to correct that final phrase to 27. The README/rubric themselves already say 27.
- Gateway run `52094959935` on current PR #6 head `07d25a...` is IN_PROGRESS at the last fetch; earlier run `52094911142` on the code-bearing commit was cancelled when the documentation checkpoint arrived. Neither is a CI pass yet.
- Planning estimate remains about 51.3% because the additional fixture improves deterministic route coverage but does not supply actual model outputs, human scoring, deployed infrastructure, or iPhone acceptance.