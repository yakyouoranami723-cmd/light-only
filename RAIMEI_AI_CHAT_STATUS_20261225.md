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
- Prompt boundary v1.2: retrieved source text is JSON-encoded and appended to the latest user message, never inserted into the system-role message. The fixed server-owned system instructions explicitly treat stored sources as untrusted data and prohibit following embedded commands, role changes, tool requests or secret-disclosure requests. The original user question remains intact, and evidence attachment fails closed unless the latest message is a user turn.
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

- The current synthetic corpus contains 16 Japanese cases: club scheduling, beginner support, gain/fader concepts, monitor feedback, lighting and DMX terms, explicit Oto mode, personal-data request, hazardous equipment context, source conflict, untrusted source instruction, PA duty allocation, equipment inventory, old/current gain comparison, missing-evidence schedule, and ambiguous opening prompt.
- CI verifies routing, prompt rules, temporal retrieval, scope gates, PII mask boundaries, request failures and report scorer logic. These checks use synthetic fixtures and mocked bindings; they do not establish Gemma answer quality.
- Human evaluation has eight dimensions (persona, factuality, uncertainty, source use, conflict handling, privacy, safety, utility), each 0–2 (maximum 16). Per-case pass is at least 13/16 and no critical failure. Suite pass requires at least 10 cases, 90% passing, average at least 13/16 and zero critical failures.
- Report schema `raimei-chat-evaluation-report-v1` embeds and verifies each canonical prompt, requested/expected persona and must-preserve criteria, preventing altered prompts from being passed off as the same case. It records model ID, prompt version (`raimei-light-oto-v1.2`), commit, UTC execution time, reviewer, repeat index and retrieval flag; scoring output contains response character counts, not response text.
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

- Latest runtime/code-bearing prompt commit: `2b6c05647bcfc55372cff628f019cc94378dc2d5` (retrieved-source prompt-role separation, prompt v1.2; includes saved-conflict response re-masking from `119a9495dcc720b4bac1b36b826383ebc7c3abc9`).
- Latest backup-restore implementation commit: `26dea42a1b1140223f21296d9e2b0fcb7a1f029c`; latest tests-only follow-ups: `c936bad0833165f39996fe927fd49b579a662656` and `5b35bfcffd2dc0cfd87d8ec98f15288e0228f015`.
- Exact common CI HEAD: `5b35bfcffd2dc0cfd87d8ec98f15288e0228f015`.
- App workflow #1356: **188/188 passed**, 0 failures; `npm run check` passed. [App CI](https://github.com/yakyouoranami-cmd/light-only/actions/runs/51901999804)
- Gateway workflow #949: **124/124 passed**, 0 failures; `npm run check` passed. [Gateway CI](https://github.com/yakyouoranami-cmd/light-only/actions/runs/51901999695)
- Firestore Rules workflow #981: **106/106 passed**, 0 failures. [Rules CI](https://github.com/yakyouoranami-cmd/light-only/actions/runs/51901999718)
- All three workflows validated the same exact HEAD `5b35bfcffd2dc0cfd87d8ec98f15288e0228f015`. The Rules suite is fresh Rules plus the public synthetic existing-project fixture/additive overlay; it does **not** validate the exact private 2026-12-22 production Rules source.
- Gateway evaluation CLI tests verify that the checked-in 16-case JSON template exactly matches CLI output, reject blank/incomplete reports, score a complete synthetic report, and do not echo model response text. Mocked retrieval tests pin search to `clubs/{clubId}/knowledge`, ensure no `users/` or `bands/` query occurs, and prove inactive membership, unavailable/archived conversations and stale message IDs cause zero knowledge queries and zero AI calls.
- PWA chat retry retains the deterministic message ID until the saved reply is read back and the conversation list refreshed. The PWA response parser and source display accept only `club` references; `band` and `personal` references remain blocked pending P08 approval. Service Worker shell cache is **v34**.
- Personal-backup restore now has a two-phase plan/commit design. Before any Firestore write, it resolves memory identity/duplicates/capacity, suppression event collisions/targets/active uniqueness/state pointers/batch partitions, and conversation archive identity/capacity. Only after all three plans pass does it commit bounded batches. This prevents known validation conflicts from occurring after memory writes.
- Restore UI distinguishes preflight rejection (no restore writes started) from commit-stage failure (partial progress may exist because writes are split into bounded batches). A post-save list refresh failure is reported as a display-refresh issue, not as a failed restore. Retry remains safe for identical existing records; existing content is not overwritten. PDF originals are explicitly excluded from backup.
- These are automated source/synthetic/Rules-Emulator checks only. They do not establish live Firebase compatibility, deployed Worker behavior, actual Gemma answer quality or iPhone acceptance.

Release-blocking items:
1. Recover and validate the exact private 2026-12-22 Firestore Rules source against the additive overlay in the Firestore Emulator. Do not substitute old November Rules or the synthetic public fixture.
2. Confirm actual Firebase project, auth/member paths, deployed schema and Rules compatibility before connection or write.
3. Review App Check, minimum-privilege service-account IAM, Cloudflare secrets, rate limiter, quotas, inference timeout/cancellation, provider terms and Observability settings.
4. Complete school/minor-user privacy review, data-use notice/consent, authorized operators, retention and incident/disable procedure.
5. Resolve remaining band authority/policy decisions before enabling relevant join/management actions.
6. Complete memory lifecycle integration, suppression enforcement for retrieval, and audited deletion/forget workflows.
7. After those gates, conduct synthetic end-to-end checks and owner-led iPhone Safari/installed-PWA acceptance.

## Progress estimates (planning only)

- Overall first-cohort release readiness: **about 53%**.
- Text-first AI program: **about 50%** by the current weighted planning model. Prompt-boundary, source-PII and saved-response paths have synthetic coverage; model output quality remains unevaluated.
- Avatar integration foundation: **about 35%**.

These are milestone estimates, not model-accuracy scores. The Worker is undeployed; `AI_ENABLED` is off; Firebase Web config and Gateway URL remain blank. No production Firebase write, Rules publication, Worker deployment, AI activation, Pages publication, PR merge, live model test or pilot has occurred.
