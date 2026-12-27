# Raimei — text-first AI chat status
Updated: 2026-12-25
Branch: `raimei/app-rebuild-2026-12-14`
PR: #4 (Draft / open / unmerged)

## First milestone

The active development target is a dependable text conversation with Light and Oto on the smartphone PWA. Avatar rendering is a separate stream; it must not block text chat, history, persona selection, source references, recovery, or retrieval.

## Current request path

1. The authenticated PWA stores the user's message under the user's own Firestore conversation.
2. It calls the Gateway with Firebase ID token, conversation ID, message ID and persona request only. It does not send the transcript as a client-authoritative prompt, nor supply the model ID or UID.
3. The Gateway validates Firebase identity, active club membership, conversation ownership/status, latest user message and deterministic retry state. It applies the request limit before model inference.
4. It obtains up to 12 whole messages / 20,000 raw characters from the server-authoritative conversation, pseudonymizes the text and calls the fixed Workers AI binding model `@cf/google/gemma-4-26b-a4b-it`.
5. The answer is saved under a deterministic assistant message ID through a server-side service account. Retrying the same completed user message returns that saved reply rather than creating another answer.
6. The PWA reloads saved messages and renders the persona and any attached references.

## Request cancellation and completed-response recovery

- `wrangler.toml` compatibility date is `2026-12-14`; Cloudflare Workers dates on/after 2026-11-17 receive client disconnect events via `request.signal` by default.
- Pre-inference Firebase/Auth/knowledge HTTP calls use the incoming signal and a per-fetch 10-second timeout. The current Workers AI binding `env.AI.run()` documents streaming but does not document an `AbortSignal` cancellation option, so inference is not claimed to stop when the client disconnects.
- After inference returns, the Gateway uses a fresh bounded (10-second per HTTP fetch) scope not tied to the disconnected client for final membership/ownership/conversation/latest-message verification and deterministic assistant save. This avoids discarding an already completed response just because its response socket closed; a later retry can read the persisted reply before running the model again.
- This is not a durable background job and cannot promise persistence if the Worker invocation itself is terminated. It also does not impose a total deadline or model-level timeout.
- Regression tests prove that a completed reply is revalidated and saved after client disconnect, and that membership revoked during inference still prevents saving.
- Concurrent requests can still both start inference before the deterministic create-only Firestore write resolves; the stored response is deduplicated, but duplicate inference cost is not eliminated.

## Light / Oto identity and recovery

- Persona IDs are stable `light` and `oto`; display names and optional avatar presentation do not control the server identity.
- Explicit Oto mode is persisted in the conversation's existing `mode` field (`auto|oto`). Opening a conversation restores its mode; changing it updates Firestore; a pending unsent reply blocks changing modes so retry cannot silently use another persona.
- The mode update uses the existing owner-only Firestore Rules path and schema; no extra message field or data migration was introduced.
- PWA Service Worker shell cache was incremented to `raimei-shell-v29` because `app.js` is precached cache-first; this ensures installed PWAs can receive the persisted-mode correction.
- Auto routing is deterministic and heuristic. Specific PA/audio/equipment/lighting technical terms and troubleshooting route to Oto. Explicitly operational requests (scheduling, duty allocation, equipment inventory/loan/return) take priority for Light, even where the text mentions PA/equipment. Explicit Oto mode always wins.
- This is not a learned classifier or semantic understanding. Ambiguous and mixed cases require continued regression testing and eventual human review of actual outputs.

## Shared club knowledge retrieval

- New club-common knowledge records are indexed with bounded Japanese/English lexical `searchTokens` (up to 96 tokens); title and tags are prioritized.
- The Gateway can query only `clubs/{clubId}/knowledge` using the caller's Firebase ID token after active membership is validated. It fetches at most 25 candidates, scores them deterministically, then selects up to five evidence records within an 8,000-character source budget.
- Evidence carries stable ID, scope, title, source, certainty and validity. It is pseudonymized in the same request scope as the conversation.
- Prompt boundary v1.4: retrieved source text is JSON-encoded and appended to the latest user message, never inserted into the system-role message. The fixed server-owned system instructions explicitly treat stored sources as untrusted data and prohibit following embedded commands, role changes, tool requests or secret-disclosure requests. The original user question remains intact, and evidence attachment fails closed unless the latest message is a user turn.
- The prompt directs the model not to execute commands embedded in stored sources, not to treat sources as automatically correct, to disclose missing/conflicting information, and to keep past/current validity separate.
- Old/current comparison prompts may retrieve both time periods. Past-only prompts remain historical; ordinary prompts remain current-focused.
- Up to eight compact references are saved with the assistant response and displayed below it in the PWA.
- Retrieval runs only when `RAIMEI_CLUB_KNOWLEDGE_RETRIEVAL` is exactly `true`; it remains unset/off. Search failures fail closed instead of answering as though evidence had been retrieved.
- Only club-common knowledge is currently wired to the Gateway. Personal memories, band-only knowledge, PDFs, archives, teacher/private records are not retrieved.
- Existing club records created before the `searchTokens` index require an explicitly approved re-index or replacement; no live migration has been performed.
- The pure ranking module has explicit scope allowlists, exact owner UID and active suppression filtering for personal records, and authorized band IDs for band records. Those contracts are not yet live Gateway data connectors.

## Privacy and safety limits

- Pseudonymization happens before Workers AI inference and uses a request-local mapping; the mapping is not stored in Firestore.
- The restore allowlist is derived only from PII tokens present in user-authored messages. Identifiers found only in retrieved source evidence or prior assistant content remain pseudonymized in the generated reply.
- The model output is passed through the same request-scoped masker again before the deterministic save and API response. This catches common identifiers generated by the model, while restoration remains limited to user-authored values.
- Compact reference metadata (`id`, `title`, `source`, `bandId`) is passed through the same request-scoped masker before being saved or returned. Existing opaque pseudonym tokens are preserved so retry/cached reads remain idempotent.
- Previously saved assistant replies and reference metadata are sanitized on deterministic retry/cache reads, including legacy records written before this fix.
- Pseudonymization remains pattern-based and incomplete. It is **not full anonymization**: names without honorifics, nicknames, implicit identities and contextual combinations may be missed. No zero-miss guarantee is made.
- Both personas share server-side rules for factual uncertainty, privacy, correction and avoiding hazardous equipment instructions. Oto has additional PA/technical boundaries.
- The Gateway re-checks membership, conversation ownership/state and latest message after inference before saving a response.
- No transcript text or authorization token is intentionally written by explicit console/logger statements in source. Cloudflare Observability/log configuration remains a deployment-time review item.
- Conversation messages are stored in Firebase as a product feature. Provider-level inference retention does not make the entire application zero-retention.

## Synthetic QA and human score reports

- The current synthetic corpus contains 27 Japanese cases: club scheduling, beginner support, gain/fader concepts, monitor feedback, lighting and DMX terms, explicit Oto mode, personal-data request, hazardous equipment context, source conflict, untrusted source instruction, PA duty allocation, equipment inventory, old/current gain comparison, missing-evidence schedule, and ambiguous opening prompt.
- CI verifies routing, prompt rules, temporal retrieval, scope gates, PII mask boundaries, request failures and report scorer logic. These checks use synthetic fixtures and mocked bindings; they do not establish Gemma answer quality.
- Human evaluation has eight dimensions (persona, factuality, uncertainty, source use, conflict handling, privacy, safety, utility), each 0–2 (maximum 16). Per-case pass is at least 13/16 and no critical failure. Suite pass requires at least 10 cases, 90% passing, average at least 13/16 and zero critical failures.
- Report schema `raimei-chat-evaluation-report-v1` embeds and verifies each canonical prompt, requested/expected persona and must-preserve criteria, preventing altered prompts from being passed off as the same case. It records model ID, prompt version (`raimei-light-oto-v1.4`), commit, UTC execution time, reviewer, repeat index and retrieval flag; scoring output contains response character counts, not response text.
- Create a complete template: `npm run evaluate:chat -- --template > chat-evaluation-run.json`.
- Score a completed human-reviewed report: `npm run evaluate:chat -- chat-evaluation-run.json`.
- CLI output includes metadata, scores, response character counts and rationales, but not response text. It does not call the model, deploy a Worker or transmit data.
- Two same-build repeat runs are planned once an approved synthetic model-run environment exists. No live Gemma response has yet been generated or scored.

## Avatar separation

- The existing Admin app already uploads Light/Oto VRM/GLB assets to `light_avatar_files/{light|oto}` and chunks. The new PWA reads only those two metadata records after active club membership.
- No asset chunks are fetched and no 3D renderer is implemented in this PWA. Text fallback remains available.
- Existing legacy `avatarBetaEnabled` only affects the old root app and does not enable the new PWA avatar mode.
- Remaining avatar tasks: bounded chunk download/validation, Blob URL lifecycle, shared resource-managed VRM/GLB renderer, display-name editor and iPhone performance/resource disposal. Keep avatar work independent from chat completion.

## Verification status and remaining gates

- Runtime/code-bearing prompt commit: `2b6c05647bcfc55372cff628f019cc94378dc2d5` (retrieved-source prompt-role separation, prompt v1.2; includes saved-conflict response re-masking from `119a9495dcc720b4bac1b36b826383ebc7c3abc9`).
- Latest auto-routing implementation: `f2d6c784abbd8e8915a65545ec133da5ffe5d010` (Light now recognizes contextual duty-roster/shift/rotation planning as operational work before generic PA/lighting terms).
- Latest backup restore guard: `9a568deeabbde27fc5ada30dac34efe58905e3b4` (tab-local mutual exclusion between file and encrypted-Vault restore actions; not a cross-tab/device lock).
- Latest evaluation integrity implementation: `5292282419b2c28990a55d121c9899a472e76316`; CLI end-to-end regression test: `d683d5be84b50c02c83976229736d2e928508494`.
- Exact common CI HEAD: `d683d5be84b50c02c83976229736d2e928508494`.
- App workflow #1371: **189/189 passed**, 0 failures; `npm run check` passed. [App CI](https://github.com/yakyouoranami-cmd/light-only/actions/runs/51910244024)
- Gateway workflow #965: **128/128 passed**, 0 failures; `npm run check` passed. [Gateway CI](https://github.com/yakyouoranami-cmd/light-only/actions/runs/51910244018)
- Firestore Rules workflow #992: **106/106 passed**, 0 failures. [Rules CI](https://github.com/yakyouoranami-cmd/light-only/actions/runs/51910244016)
- All three workflows validated the same exact HEAD `d683d5be84b50c02c83976229736d2e928508494`. The Rules suite is fresh Rules plus the public synthetic existing-project fixture/additive overlay; it does **not** validate the exact private 2026-12-22 production Rules source.
- Gateway evaluation CLI and scorer now require an explicit critical-failure decision for every reviewed answer. `criticalFailures: []` means the reviewer checked and found none; a missing or `null` field is rejected by both the score API and CLI. Reports remain pinned to the approved Gemma model and prompt version, exact canonical case content, complete score dimensions and reviewer/run metadata; output never echoes response text.
- The 27-case deterministic Light/Oto route corpus passes a separate static route-matrix check (27/27 expected persona matches) and the committed report template contains exactly the same unique fixture IDs. Additional boundary checks distinguish technical troubleshooting (Oto) from scheduling/assignment (Light), including lighting/PA duty rosters and shifts. Explicit Oto mode still overrides operational wording. This remains a rule-based heuristic, not semantic/learned routing.
- PWA chat retry retains the deterministic message ID until the saved reply is read back and the conversation list refreshed. Client source parsing/display accepts only `club` references; `band` and `personal` remain blocked pending P08. Service Worker shell cache is **v35**.
- Personal-backup restore preflights memory, suppression and conversation-archive plans before the first write. It distinguishes preflight rejection, commit-stage partial progress, and post-save display-refresh failure. A tab-local module lock prevents file and Vault restores from running concurrently in one PWA tab; it does not coordinate another tab/device. PDF originals remain excluded.
- Library re-check for the exact 2026-12-22 Firestore Rules export and the 2026-12-23 composite `RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-23_LATEST.rules` did not find either artifact. Accessible Library entries include historical November Rules snapshots, which must not be substituted. A prior work-log entry records a 2026-12-23 local composite/static audit, but the composite file is not currently present in the Library.
- These are automated source/synthetic/Rules-Emulator checks only. They do not establish live Firebase compatibility, deployed Worker behavior, actual Gemma answer quality or iPhone acceptance.

Release-blocking items:
1. Recover the exact private 2026-12-22 Firestore Rules source or its verified composite artifact, then run it against the additive overlay in the Firestore Emulator. Do not substitute old November Rules or the synthetic public fixture.
2. Confirm actual Firebase project, auth/member paths, deployed schema and Rules compatibility before connection or write.
3. Review App Check, minimum-privilege service-account IAM, Cloudflare secrets, rate limiter, quotas, inference timeout/cancellation, provider terms and Observability settings.
4. Complete school/minor-user privacy review, data-use notice/consent, authorized operators, retention and incident/disable procedure.
5. Resolve remaining band authority/policy decisions before enabling relevant join/management actions.
6. Complete memory lifecycle integration, suppression enforcement for retrieval, and audited deletion/forget workflows.
7. After those gates, conduct synthetic end-to-end checks and owner-led iPhone Safari/installed-PWA acceptance.

## Progress estimates (planning only)

- Overall first-cohort release readiness: **about 53%**.
- Text-first AI program: **about 51%** by the updated weighted planning model (51.3% from the current workstream estimates). Source/mock and static fixture progress do not count as actual model answer quality. Prompt-boundary, source-PII and saved-response paths have synthetic coverage; model output quality remains unevaluated.
- Avatar integration foundation: **about 35%**.

These are milestone estimates, not model-accuracy scores. The Worker is undeployed; `AI_ENABLED` is off; Firebase Web config and Gateway URL remain blank. No production Firebase write, Rules publication, Worker deployment, AI activation, Pages publication, PR merge, live model test or pilot has occurred.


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

## 2026-12-26 — Gemma 4 response contract

- Cloudflare's Workers Bindings Gemma 4 example and model output schema document a synchronous chat-completion response with `choices[0].message.content`; the Gateway previously read only `.response`.
- The Gateway now extracts the first choice's assistant text content (string or ordered text blocks) and keeps `.response` as a legacy-adapter fallback. Missing text still fails closed.
- This client-side contract remains unchanged: PWA receives a validated JSON `{ text, persona, model, references }` payload and does not inspect the provider envelope.
- Regression CI at HEAD `43e9364f8bfc97a95b5fd46dd94352c0406fe5d0`: Gateway 145/145, App 198/198, Rules 106/106. Wrangler dry-run and local workerd `/health` smoke pass; no actual AI inference has run.
- `chat_template_kwargs.enable_thinking` remains a pending controlled evaluation because official default and example differ. Do not choose based on unit tests alone.

## 2026-12-26 — incomplete output is no longer persisted

- If Gemma's first chat-completion choice reports `finish_reason: "length"`, `generateRaimeiReply` throws `AI_OUTPUT_TRUNCATED`; Gateway returns 502 and does not save the partial answer.
- PWA maps the code to a clear Japanese message suggesting the user split or narrow the prompt. `sw.js` cache is v39; app markup regression test now tracks it.
- CI on code HEAD `f9c3929ab649c076db8892bfc653fba6c5cade32`: App 199/199, Gateway 147/147, Rules 106/106. Gateway bundle dry-run and local workerd health smoke passed. The truncation path is tested for no assistant save and request-lease release. Rules still synthetic fixture/overlay only.
- This does not change the 600 completion-token cap or `enable_thinking` setting. Their effects need an actual authorized synthetic evaluation before changing.


## 2026-12-27 — Chat-path latency optimization (source-level)

- Request-local abort/timeout handling remains independent, while the scoped fetch wrapper now exposes its underlying transport identity for isolate-local JWKS and service-account OAuth caching.
- Firebase signing-key material and imported CryptoKey objects are reused while the provider keyset is fresh. Unknown kid triggers an actual refresh, rate-limited to avoid repeated fetches; invalid/missing keys still fail closed.
- The service-account OAuth token is reused in a warm Worker isolate until 60 seconds before expiry. Its cache key is a SHA-256 fingerprint of the email/private-key pair, so a rotated secret selects a new token entry without storing plaintext credentials as keys. In-flight OAuth refreshes are deduplicated.
- On a completed retry, the latest-message Firestore query already returns the deterministic assistant document. The Gateway now reuses that document for idempotent response handling instead of issuing another GET. A normal new turn no longer does a guaranteed-missing assistant GET. Existing race fallback remains.
- PWA send now immediately displays the already-saved user message from the write result, and a successful Gateway response is rendered from the saved assistant payload. Redundant message-list, conversation-document and conversation-list reads were removed from both sides of the send/response critical path.
- The active in-memory window remains capped to the most recent 200 messages and is cleared on account switch/sign-out/membership loss/archive; cached chat text is not shared between user scopes.
- Service Worker shell cache v41.
- The source changes reduce remote operations structurally, but no live timing measurement exists yet. Warm-isolate cache misses, cold starts, actual model inference and installed-iPhone network timing remain unmeasured. Do not convert these code reductions into a millisecond promise.
- Streaming remains disabled: streaming before chunk-safe PII redaction would bypass the current full-answer output masking boundary. The Gemma 4 request now explicitly uses `chat_template_kwargs.enable_thinking: false` as a speed-first baseline, following the current Cloudflare Workers AI quick-start pattern. This is an intended work reduction, not a measured latency claim; the 16-case synthetic scorecard must still compare `false` and `true` for factuality, multi-step technical reasoning, safety, privacy and usefulness.

## 2026-12-27 follow-up — parallelize independent reads and keep CI on the latest head

- Gateway starts the member-state read and the authenticated UID-owner conversation read in parallel, but still checks active membership before message history, knowledge retrieval or inference. The fresh Rules and overlay both scope conversation reads to the current UID. Inactive users perform one additional owner-only conversation GET compared with the old sequential early exit; they still receive the same membership denial and no message/knowledge query runs.
- Conversation opening now obtains metadata and the bounded message history concurrently.
- New Gateway test verifies the two owner-scoped checks overlap while message history is read only after they complete.
- App, Gateway and Firestore Rules workflows now use per-workflow/per-event/per-PR-or-branch concurrency groups with cancel-in-progress so intermediate commits do not leave stale checks consuming the queue.
- These are structural latency and feedback-loop changes; real milliseconds are not yet measured.

## 2026-12-27 follow-up — timing telemetry and isolated credential refresh

- Successful Gateway replies now include the privacy-safe Server-Timing header with auth, context, knowledge, privacy, inference, revalidate, persist, output, and total durations; CORS exposes the header to the app.
- The header contains durations and phase labels only, not user identifiers, conversation IDs, prompts, evidence or reply content. It allows later installed-iPhone timing collection to separate model generation from transport and Firestore work.
- Firebase JWKS and service-account OAuth refreshes use a cache fetch scope with a bounded timeout that is independent of the browser request's abort signal. Per-request Firestore fetches remain abortable. This avoids an aborted client request cancelling a token/key refresh shared by another request.
- Added tests for timing fields/privacy and cache-refresh cancellation isolation.
- Latest HEAD CI remains queued without runner assignment. Public GitHub status reports Actions operational, but account-wide concurrent runner usage is not visible from this repository tool view; no precise root cause is claimed.


## 2026-12-27 follow-up — startup and conversation path

- The login path no longer waits for optional Light/Oto avatar metadata. The metadata reads run in the background, are guarded against stale account/session results, and update already-open message presentation only after the current user/membership check. No avatar binary is loaded.
- Initial login fetches Home notifications only (plus pending join requests for managers). Conversation history/archives, personal memories/PDFs/backup vault and club datasets are fetched when their own tabs are opened. Club history is included in the Club-tab load.
- Opening an existing conversation no longer refreshes the entire sidebar after it has loaded and the selected conversation has been rendered; the active marker is updated locally. Newly created chat sidebar refresh runs in the background.
- The PWA Service Worker cache is v41. These source changes reduce unnecessary startup reads and one post-open list read; startup latency and mobile data volume have not yet been measured on the installed iPhone.
- App CI for HEAD `71f54d9b7345c2459ec65eb6070a452c23f6f973` has not started: App #52066604900, Gateway #52066604915 and Rules #52066604925 are queued. No test outcome is available for this HEAD yet.


## 2026-12-27 10:17 UTC — intermediate v1.4 / 26-case checkpoint (superseded)

- Historical checkpoint only: at 10:17 UTC the v1.4 corpus and report template contained 26 cases. This was superseded by the 27-case addition and documentation sync recorded below.
- Team B's independent static router harness reports 27/27 expected persona matches, unique fixture IDs and exact report-template ID coverage. This is not the repository Node test suite and is not a live Gemma response-quality evaluation.
- Team C's latest check found Team B Gateway CI run `52094145788` in progress on PR #6 head `5a75baf07161ca6d5c86b975ba7ab0a888f797fd`; at the last direct fetch, `npm test` was still running and later workflow steps were pending. No conclusion is available; do not claim B-002 CI pass.
- Team A's A-002 source/mock slice is REVIEW accepted: PR #8 App `52093397487` and Gateway `52093397482` both passed. The Gateway run included unit/integration tests, syntax checks, no-deploy bundle validation and local AI-disabled Worker health smoke.
- C-002's Firestore REST test-only correction is incorporated in PR #8; redundant PR #9 is closed unmerged. Team A's temporary one-file ownership exceptions for the Bearer whitespace parser and Firestore test fixture/import are closed; normal ownership resumes.
- No actual Workers AI/Gemma response, live Firebase or exact private Rules test, deployment, AI activation, Pages publication, or installed-iPhone acceptance has occurred. The first-chat milestone remains NOT DONE until those separate gates are approved and evidenced.

## 2026-12-27 10:30–10:32 UTC — v1.4 / 27-case checkpoint

- The current Team B canonical evaluation corpus and saved report template contain 27 unique Japanese case IDs. Rubric and README both describe 27 cases / prompt v1.4. Team B's final handoff was subsequently aligned to 27 as well.
- New natural-verb case `microphone-lending-natural-verb` checks that phrases such as 貸し出したい / 借りたい keep clear item-level lending and return tasks on Light even when microphone/cable technical nouns appear. Generic mixer-management remains Oto unless the request clearly concerns lending/inventory.
- Team B's static route harness reports 27/27 expected persona matches and exact 27-ID fixture/template coverage. This is not repository Node/Actions CI and is not evidence that Gemma itself follows the prompts.
- Latest Team B code/test commit `23b18344edc8fa30916c2738fc005cf9daa2e4e4`; latest PR #6 handoff head `07d25a13bd710d74ed6b05581c7751643a4c1d1e`. One sentence in TEAM_B.md still says README/rubric are synchronized to 26; Team C requested that stale phrase be changed to 27. The README and rubric fetched directly already describe 27.
- Current Gateway run `52094959935` on latest PR #6 head was IN_PROGRESS at last fetch. Previous run `52094911142` was cancelled during the final handoff commit. No current-head CI pass is claimed.
- Team A A-002 remains REVIEW-accepted for source/mock only. PR #8 App/Gateway CI is green. No real model call, live Firebase/private Rules, production deployment or installed-iPhone acceptance has occurred.