> **運用・進捗記録／製品仕様の正本ではない**
> この文書は作業経緯・テスト・担当・次の手順を記録する補助資料です。製品仕様の判断権限はありません。作業開始時は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` を読み、機能の採否・人格・教育方針・保存範囲はMasterに従ってください。ここに古い方針や当時の状態が残っていても、現行判断へ持ち込まないでください。

---

# RAIMEI Continuity & Regression-Prevention Protocol

Applies to all future Raimei development work, including after context-window or room changes. This protocol is operational policy; it does not authorize production changes.

## 1. Source-of-truth order

When records disagree, use this order:
1. The user's latest explicit correction or decision.
2. Earlier explicit decisions, interpreted through later corrections.
3. RAIMEI_DECISION_LEDGER_20261222.md and the latest consolidated implementation/readiness documents.
4. Current branch files, tests and CI as evidence of implementation state.
5. Historical logs, proposals and older branches.

A feature appearing in code does not mean the user approved its product behavior. Keep each item labelled confirmed, implemented, provisional, blocked or superseded.

## 2. Mandatory preflight before every task

- Read the latest user request and any correction made after the prior task.
- Read RAIMEI_WORK_LOG_CURRENT.md, RAIMEI_DECISION_LEDGER_20261222.md, RAIMEI_CURRENT_IMPLEMENTATION_20261221.md, RAIMEI_RELEASE_READINESS_202702.md and this protocol.
- Fetch the current GitHub branch ref, PR #4, PR head, latest commits and exact-HEAD Actions runs. Never assume a recorded SHA is still HEAD.
- Inspect the actual files and their current implementation before editing. Do not restore a behavior simply because it exists in an older snapshot.
- Check whether a prior task already added a fix or test before duplicating it.

## 3. Reuse information before asking the user

For any information, value, configuration, rule text, file or decision previously supplied by the user:
1. Check the current conversation attachments/file list.
2. Search the entire Library with pagination; do not stop after the first page.
3. Search the exact historical path and all recorded alternate output paths in current mounted workspaces.
4. Inspect project work logs and decision ledgers for exact filenames, timestamps, sizes, identifiers and intended roles.
5. Inspect relevant repository branches, commits, PR diffs and CI artifacts. Do not assume private data was committed to a public repo.
6. Only after these checks may the item be marked inaccessible in the current execution environment.

Never interpret not found in this session as the user never supplied it. Do not ask the user to resend an already supplied item. Do not substitute an older or synthetic item that merely looks similar.

For private source files, keep original, generated/combined output, synthetic test fixture and historical copy as distinct records. Track exact path, date, byte size, line count and digest where available.

## 4. Write and branch discipline

- The working source of truth is repository yakyouoranami723-cmd/light-only, branch raimei/app-rebuild-2026-12-14, PR #4.
- Before a write, fetch the live branch HEAD and its tree. Build commits against that exact parent and update the ref with an expected-SHA compare-and-swap. Never force-push.
- Never omit the branch argument or write to main.
- After every write, re-fetch the branch ref and changed files; verify that the new HEAD equals the intended commit and review the actual diff.
- Preserve legacy features and schemas. Before removing, replacing or renaming a module/path, search all references, tests, service-worker shell entries and docs.

## 5. Test and completion discipline

- Run focused tests first, then full relevant test suites and syntax checks.
- Inspect the exact failing assertion/log. Fix the cause; never weaken or delete a regression test simply to make CI green.
- Re-run the failing suite and then inspect all relevant Actions jobs on the exact latest HEAD.
- Distinguish static/source validation, unit tests, synthetic-fixture Firestore Emulator tests, exact private-source Firestore Emulator tests, live service integration checks, iPhone end-to-end/acceptance tests, and actual school/club operation.
- A green synthetic Rules suite is never described as proof that the current private production Rules were tested. CI is never described as live operation.
- Do not say done until artifact, exact HEAD, test result and remaining limitations are verified.

## 6. Production safety boundaries

- PR #4 remains Draft/open/unmerged unless the user explicitly approves merge.
- No Firestore Rules publish, live Auth/data/config write, Worker deployment, AI enablement, Pages publication, real-member operation or school/club pilot without a separate explicit approval.
- Keep AI_ENABLED disabled. Keep Firebase and Gateway URL placeholders blank until configuration and review gates are complete.
- Never commit private Rules, secrets, service-account material or real member data to the public repository.

## 7. User interruption threshold

Proceed independently through all code, reviews, tests, research and documentation that can be completed safely. Ask the user only when a specific decision, credential, physical-device operation or external approval is truly unavoidable. Before asking, state what is already done and the exact single action needed; do not bundle unrelated questions.

The user's standing work preference is to continue without a conversational pause until such an action is required. Do not ask the same question twice.

## 8. Progress reporting

Use RAIMEI_RELEASE_READINESS_202702.md as the denominator for initial cohort progress. Report separately code/implementation maturity, first-cohort operational readiness, and items explicitly outside the initial cohort (such as the separate avatar stream). State milestone weights and evidence. Update percentages after meaningful changes; never equate test pass counts with overall completion.
## 9. AI pseudonymization regression controls
- Before every Workers AI inference, run the server-side PII pseudonymizer over the exact context sent to the model. Missing/weak HMAC Secret, crypto failure, malformed history, pre-existing placeholder collision, digest collision or processing error must stop inference (fail closed).
- Use typed numeric 29-digit pseudonyms derived from HMAC-SHA-256 (96-bit output) and scoped to authenticated UID + conversation. Never use A/B/C labels. Keep the reverse map only in the current Worker request; restore only exact known tokens and never log or persist the map.
- Test separate people, same surnames in different relationship contexts, repeated names across messages, conversation-to-conversation unlinkability, unknown/altered tokens, and restoration to the owner-only reply.
- Test detection and non-detection: Japanese honorific/relationship patterns, school names, email, phone, address, postal code, credential-like values, URL/social handles, labeled birthday/ID number, Luhn-valid payment card, IP; also common Japanese words likely to resemble names.
- Pattern-based Japanese matching is not complete NER. Never call this full anonymization or infer that no match means no identifying data remains. Record false positives/false negatives and require synthetic acceptance review before real-member use.
- Worker fetches original content from Firestore and therefore handles raw text. The privacy boundary is specifically before the Workers AI inference binding, not before Cloudflare Worker processing.
- Approval to pseudonymize active chat does not authorize automatic retrieval of personal-memory stores, archives, teacher/third-party material, PDFs or band-only knowledge. These need separate permission filtering, provenance, retention and approval.
## 10. Conversation context truncation and PII boundaries
- The Gateway context ceiling is 20,000 characters across at most the latest 12 complete messages, matching the app's 20,000-character input validation ceiling.
- Never cut a raw message at a character boundary before PII detection. Cutting can remove a `氏名:`/`住所:` label while leaving its value behind. Include a message whole or exclude it whole; if the newest message exceeds the total cap, return a controlled fail-closed error instead of sending a truncated suffix/prefix.
- `maskConversationHistory` independently enforces the aggregate 20,000-character ceiling. Keep the Firestore loader, mask stage and client-facing error mapping aligned; regression tests cover exact-limit and overflow behavior.
## 11. Personal-memory schema v2 and backward compatibility
- New manual personal-memory writes use schemaVersion 2. Keep sourceType/sourceUid/sourceId/assertionType separate from certainty and validity. `memoryPriority` is 1–10 importance; `referencePriority` remains context-dependent and must not be hard-coded to a fixed global rank.
- `certainty` values for v2 are confirmed/user_stated/reported/observed/inferred/hypothesis/unverified. `validity` values are current/historical/past/superseded. V1's historical certainty and both validity values are ambiguous legacy data: preserve them exactly, never silently reinterpret or bulk-migrate.
- Personal memory stays owner-only/private. V2 Rules accept only the owner UID and personal scope. Do not promote to club/band or external AI from the fact that a record is readable.
- Personal backup envelope v3 carries v1/v2 memories and owner-scoped suppression events; v1 and v2 envelopes remain readable. V1 stable document IDs remain `sourceId`; V2 uses `sourceRecordId` for the document ID and reserves `sourceId` for provenance. Never conflate the two identifiers.
- Priority-based review horizons are hints only (1–3 approx 1 year; 4–5 approx 2 years; 6–7 approx 5 years; 8–10 long-term). No auto-expiry/deletion. Temporary is also a marker, not a deletion timer.

## 12. Personal-memory suppression, restore and backup propagation (M06 partial)
- Personal-memory suppression records live only at `users/{uid}/memory_suppressions`. They are owner-private tombstones with target document ID, target schema version, reason/state and timestamps; never copy the memory body or its provenance text into the suppression document.
- Suppression is not physical deletion. Re-suppressing after a restore adds a new event; the prior restored event remains. Suppression docs cannot be deleted. Personal-memory physical deletion is currently default-deny in client and Rules. If an authorized future deletion is approved, the suppression event must remain; an exact same-ID record restored from backup remains subject to the active suppression.
- Only manually saved personal memories (v1/v2) are currently covered. Do not describe this as a natural-language forget command, shared club/band knowledge suppression, private-data erasure request or full M06 completion.
- Restoration must identify the exact suppression event, verify owner and target, and allow only active -> restored. If the target is missing, keep the tombstone active; do not remove it speculatively.
- Backup envelope v3 includes content-free suppression events. On restore, resolve old memory IDs through the memory restore mapping. If an orphan target ID is occupied by a different destination memory and no source mapping proves identity, fail closed instead of suppressing that unrelated memory. Reject duplicate stable IDs and conflicting event IDs rather than overwrite.
- v1/v2 backup envelopes remain readable and do not invent suppression records. v3 restore rebinds ownership to the authenticated UID. Files/vault are both encrypted by the existing AES-GCM flow; PDF originals and shared/teacher/band stores remain excluded.
- Gateway does not retrieve personal memory. UI text must say suppression currently records a future retrieval preference and does not change current AI responses. Keep retrieval disabled until the separate P08/consent decision.
- Residual M06: natural-language forget target selection/confirmation, owner-specific filters for shared club/band knowledge, privacy-preserving administrator deletion-request workflow, and a reviewed physical-deletion process for shared/system data.
- Latest code-bearing CI evidence at PR HEAD `0458360c164998c19f6c38f31fe1587dc1eeb981`: App run #1113 **170/170**, Rules run #767 **103/103**, Gateway run #636 **51/51**; all zero failures, App/Gateway npm run check passed. Exact private production Rules are not covered; Rules CI was synthetic-fixture plus overlay.


### 12.1 Physical deletion is default-deny
- The prior student-facing personal-memory physical-delete button and `deleteOwnMemory` client operation have been removed. Firestore Rules deny owner deletion for both V1 and V2 memory documents.
- Fresh Rules and the additive existing-project overlay deny deletion of personal-memory documents, including v1 and v2.
- Use owner-scoped suppression as the current forget pathway. Do not implement a replacement physical-delete UI until the project has an authorized target-confirmation + audit process and a privacy-preserving handling route for private-data deletion requests.

- Personal-memory create/list/backup/restore share a client-side 500-record ceiling. It is not server-enforced; concurrent or legacy writers can exceed it until a Firestore transactional counter or server-side quota is approved and implemented.


### 12.2 Transactional active suppression pointer
- `users/{uid}/memory_suppression_state/{memoryId}` is a derived owner-private pointer to the one active suppression event for that personal memory. It contains no memory text.
- Active event create + state pointer create/update occur in one Firestore transaction. If a pointer exists, restore changes the event to restored and clears that pointer in the same transaction. Legacy active events without a pointer can be restored by changing only the event; no standalone restored pointer is created. Concurrent operations on the same memory contend on the same state document and retry through Firestore transaction semantics.
- Rules enforce the active event/pointer relationship in both directions using `existsAfter/getAfter`: neither side of an active create or pointer-backed restore can be written alone. Restored historical backup events may be imported without an active pointer, but standalone restored state pointers are denied. The state collection is read-only to the owner, non-deletable, and never sent to Gateway.
- Event history remains canonical for backup. State pointers are derived and intentionally not exported; after restore, a later suppress/restore action reconstructs the pointer from the restored event. Existing pre-pointer active events are adopted transactionally when encountered.


### 12.3 Rules-aware backup restore batching
- Restore creates event/pointer write groups before any suppression writes. Each active group keeps both writes in the same atomic batch; history-only restored events have no pointer write.
- Batches contain at most four cross-document-validated active groups and no more than 450 writes. This is a conservative margin under Firestore's documented 20 document-access-call budget for batched writes; do not raise the group ceiling without recalculating every Rules access path and testing at the maximum.
- Official reference: https://firebase.google.com/docs/firestore/security/rules-conditions#access_call_limits.


## 13. Gateway retry, message integrity and provider retention
- The Gateway loads at most 12 complete conversation messages under an aggregate 20,000-character raw-input ceiling. The newest user message over the ceiling is rejected with HTTP 413; older context is omitted only as whole messages.
- Never character-slice a message after PII pseudonymization. A slice can break a numeric token or remove a field label while leaving a value. The model prompt builder preserves complete masked messages.
- A deterministic retry is accepted only if the latest stored message is exactly `assistant_{clientMessageId}`, role assistant, with `replyToMessageId === clientMessageId`, and the immediately preceding message is the matching user message. The existing assistant reply is then returned before rate limiting/inference; mismatched or stale latest messages are rejected.
- Current model `@cf/google/gemma-4-26b-a4b-it` is listed with a 256,000-token context window. The app retains its much smaller 12-message/20,000-character request limit; do not expand it merely because the model window is larger.
- The Gateway uses the Workers AI binding directly, not AI Gateway. The code does not set or rely on `store:false`; it is not treated as a retention guarantee.
- Cloudflare's Workers AI data-usage page (last updated 2026-10-16) says standard inference without stateful features does not retain Customer Content after it is no longer needed to respond and does not train models on it. Cloudflare may retain operational metadata; legal/contract exceptions apply. Stateful storage, AI Gateway logging/caching, and application logs can change the data-handling boundary. Official reference: https://developers.cloudflare.com/workers-ai/platform/data-usage/.
- Firebase/Firestore intentionally stores conversation content for the app. This storage is separate from Workers AI retention. The model provider's ZDR commitment does not make the whole system ZDR.
- Source review found no explicit `console.*`/logger calls that emit conversation content or authorization headers. Cloudflare Dashboard Observability/log settings still require a production review; source inspection alone cannot verify deployed platform settings.
