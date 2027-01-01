> **歴史資料・現行仕様ではない — 参照順の固定**
> この文書は当時の判断・実装・進捗の証拠として保存しています。現行製品仕様の決定権はありません。読む前に `RAIMEI_SPEC_INDEX.md` と `RAIMEI_MASTER_SPEC.md` を参照してください。内容に相違がある場合はMasterを優先し、新しい本人決定があればMasterを先に更新してください。削除せず、履歴・証拠として保持します。

---

# RAIMEI Memory & Knowledge Traceability — 2026-12-24

## Authority and scope

This is a traceability audit, not a new product decision. It compares the 2026-11-11 Project Raimei Integrated Specification v3.0 and the 2026-11-22 specification/history audit ledger against the current development branch. The 2026-12-22 decision ledger remains the latest branch-level authority. Where those records leave a policy undecided, do not infer permission from a UI control or from Firestore read access.

Important distinction from the 2026-11-22 audit: a user being allowed to read a record does not mean that record is allowed to be sent to an external AI provider. The user has approved ordinary owner-authored active conversation content being used for everyday chat after server-side pseudonymization. This does not authorize automatic inclusion of saved personal-memory collections, private archives, teacher/third-party records, PDFs or band-only knowledge. Those stores remain separate and need access filtering, purpose limits, provenance, retention and their own approval/consent path.

## Current implementation vs approved memory decisions

| Spec item | Confirmed direction | Current branch implementation | Gap / release implication |
|---|---|---|---|
| M01 — separate memory domains | Short-term conversation, personal long-term memory, club knowledge, band knowledge, AI experience, document index, club history, relationships and teacher consultation are distinct domains. | Separate stores exist for active conversations/messages, owner-only personal memories, club knowledge, band knowledge, local PDF originals, read-only conversation archives and club/band history. | AI experience and relationship index are not implemented. PDFs are local-only and not indexed for AI retrieval. No single untyped global memory collection exists, which is correct. |
| M02 — autonomous memory organization | Useful items may be sorted into save candidates; important, sensitive, ambiguous or uncertain items must remain pending rather than auto-confirmed. | Personal memories are currently manual-entry only. No AI-produced memory candidate or human-confirmation queue is wired to chat. | Candidate workflow and thresholds are incomplete. Do not add automatic writes or promotion without the approved candidate/confirmation policy. |
| M03 — source, certainty, validity | These are separate fields; old and newer records may coexist when facts conflict. | Personal memory schema v2 now separates sourceType/sourceId/assertionType, certainty, validity, memoryType and owner-private scope. New manual writes use v2; existing v1 documents remain readable and are never bulk-rewritten. Physical deletion of both v1 and v2 personal-memory records is denied by default in both Rules sources. | New writes no longer accept certainty='historical' or validity='both'. V1 records preserve those literal values and are explicitly labelled as legacy/ambiguous in UI and backup. No automatic conversion or AI retrieval. |
| M04 — importance vs retrieval rank | memoryPriority (1–10) and referencePriority are separate. Retrieval priority depends on the question and context, not just importance. | Personal-memory v2 stores memoryPriority 1–10 and referencePriority='context-dependent'; the current memory list shows importance, not a global retrieval sort. | Dynamic retrieval/relevance ranking is not implemented. Do not convert context-dependent reference priority into a fixed numeric rank or use importance as access permission. |
| M05 — retention review | Approximate review horizons: priority 1–3 about one year; 4–5 about two years; 6–7 about five years; 8–10 long-term. This is a review guide, not an instruction to silently delete. | Personal-memory v2 stores reviewAfterYears as 1/2/5/null based on priority and temporary as an explicit manual marker. UI labels these as review hints. Manual create/list/backup/restore use a shared client-side maximum of 500 records. | No scheduled reminder, absolute review date, review workflow, or automatic deletion exists. Temporary records are not auto-expired. Graduating-member ownership/retention still needs an operational decision. |
| M06 — forget vs delete | A forget request first suppresses reference for the requesting owner; it must not delete a shared original for everyone. Physical deletion is a separate operation with explicit target and copy/backup handling. | Implemented for manually saved personal memories only: owner-private suppression events in users/{uid}/memory_suppressions; exact-target restore; append-preserving event history; stable-ID backup propagation. Physical delete is default-deny in both fresh Rules and the existing-project overlay; an audited authorized workflow is not yet implemented. | Partial. No conversational forget command (the AI has no memory retrieval yet), no per-user filters for shared club/band knowledge, and no privacy-preserving administrator deletion-request workflow. Suppression currently records future retrieval preference only; it does not alter today's AI response. |
| M07 — full conversation archive | Owner-facing full-history search/retention is a concept, but storage duration, deletion and cost are open. | Active conversation list is limited to 50; messages display up to 200; backup exports up to 50 conversations × 200 messages; Gateway model context is limited to 12 messages / 20,000 characters. Read-only restored archives exist. | These limits are implementation caps, not a final retention policy. Full-text search, long-term retention, deletion and compaction are unresolved. |
| M08 — AI experience and improvement | Light's operational experience is separate from personal memory and stores outcome, reason and correction; it must never self-modify security/policy and must support rollback. | No independent AI experience store, reviewer workflow or rollback path exists. | Future feature; do not mix assistant-generated reflection into personal memory. |
| M09 — on-demand retrieval | Do not load every conversation, image, PDF or relationship at startup; retrieve only the relevant bounded subset when needed. | Gateway loads only the active conversation and its latest 12 messages. It does not query personal memories, club/band knowledge, PDF indexes or people relations. | No memory/knowledge retrieval or relevance-ranking engine is wired to AI. This is a central gap for the intended knowledge-assistant behavior, but P08 prevents silently sending saved records externally. |
| M10 — sharing/promotion UI | The owner's refusal is respected; personal-to-club promotion requires a reviewed workflow and explicit scope/authority. | Club knowledge has a separate manager/manual entry form. There is no personal-memory promotion workflow. | Keep the stores separate. Do not build automatic personal-to-club promotion. The review and approval roles remain to be decided. |

## Current data paths and privacy boundary

| Data | Current path / storage | Current Gateway use |
|---|---|---|
| Active personal conversation | users/{uid}/conversations/{conversationId}/messages | Latest 12 messages / max 20,000 characters are loaded after ID-token, active-membership and ownership checks. Before Workers AI inference, detected PII is pseudonymized with HMAC-scoped numeric IDs; only exact known tokens in the generated reply are restored before owner-only persistence. |
| Personal memory | users/{uid}/memories | Not read by Gateway. Owner-only. |
| Personal-memory reference suppression | users/{uid}/memory_suppressions + users/{uid}/memory_suppression_state/{memoryId} | Event history is owner-only and content-free; state pointer is owner-only and transactionally tracks the single active event for each memory. State pointer is derived and rebuilt lazily after backup restore. Neither is read by Gateway; deletes denied. |
| Club shared knowledge | clubs/{clubId}/knowledge | Not read by Gateway. Active club member / manager Rules control reading. |
| Band knowledge | clubs/{clubId}/bands/{bandId}/knowledge | Not read by Gateway. Band membership is separately enforced. Do not query all bands or infer memberships. |
| Local PDF originals and rendered pages | iPhone PWA IndexedDB | Not sent to Gateway. Local vision flow explicitly warns that images/results stay on device and are not stored to Firestore/chat. |
| Restored conversation archive | users/{uid}/conversation_archives | Read-only personal archive; not loaded into active AI context. |
| Club/band event and history records | their respective club/band collections | Not read by Gateway. |

AI_ENABLED is disabled and no Worker is deployed. The active conversation is the only approved user-authored context for everyday chat, with pseudonymization before inference. Saved memory/knowledge retrieval remains off until each data domain has its own permission, scope, retention and approval path. If a future permitted context flow is implemented, it must be on-demand, bounded, provenance-labelled, certainty/validity-aware, suppression-aware, and scope-filtered. Personal and band data must never be included just because Firestore permits that user to read it.

## Personal-memory v2 implementation note (2026-12-24)

- New manual personal-memory records use schemaVersion 2, owner-only/private scope, sourceType/sourceUid/sourceId, assertionType, certainty, validity, memoryType (fact/judgment), memoryPriority (1–10), context-dependent referencePriority, temporary, reviewAfterYears and tags.
- Personal-memory suppression is a separate schemaVersion 1 event record in users/{uid}/memory_suppressions. It stores no memory content, permits owner-only create and active-to-restored transition, is not physically deletable, retains orphaned tombstones, and is included in backup envelope v3. A companion users/{uid}/memory_suppression_state/{memoryId} pointer is updated in the same transaction as the event to prevent concurrent duplicate active suppression; it is derived and not exported.
- Backup envelope schema is v3 and carries v1/v2 memories, conversations and owner-scoped memory-suppression events. V1 stable Firestore IDs remain sourceId; v2 stable Firestore IDs use sourceRecordId while sourceId is provenance. V3 suppression records contain source suppression ID, target memory record ID, target schema version, reason/state and timestamps only—no memory text or owner override. V1 and v2 envelopes remain readable.
- Legacy v1 records are not bulk-converted. Their certainty='historical' and validity='both' values remain exactly as stored and are labelled as ambiguous legacy values in the UI. New v2 writes reject those legacy-only enum values.
- Review horizons are display metadata only (1–3: ~1 year; 4–5: ~2 years; 6–7: ~5 years; 8–10: long-term). No automatic expiry, deletion, reminder scheduling, or retention governance has been added.
- This schema upgrade does not authorize AI retrieval of persistent personal memories; the Gateway still receives only active conversation text after pseudonymization.

## Confirmed vs unresolved

Confirmed: personal conversation/memory is owner-only; shared club/band knowledge is separate; source/certainty/validity are different concepts; avoid startup bulk-loading; AI chat is blocked until active approved club membership; personal-to-shared promotion must not happen automatically; PDFs are local-only.

Still unresolved: external AI transmission/retrieval of stored personal memories, private archives, teacher/third-party records and other persistent context (P08); exact candidate auto-save thresholds (M02); dynamic retrieval/relevance scoring (M04); retention review owner, scheduled review process and post-graduation handling (M05); conversational forget/target disambiguation, per-user suppression for shared club/band knowledge, and privacy-preserving administrator deletion requests (M06); full conversation archive retention/search (M07); AI experience approval/rollback (M08); memory sharing confirmation UI and authority (M10). M03 schema separation and personal-memory manual suppression/restore are implemented in code; external retrieval remains off.

## Safe implementation order

1. Freeze the current v1 data model before any real member data is entered. Prepare a v2 schema and backward-compatible backup importer; do not silently convert historical certainty values.
2. Add memoryPriority/referencePriority/sourceType/memoryType/temporary metadata only after a schema version and compatibility tests are written. Keep privacy owner-only and external reference disabled by default.
3. Personal-memory owner-specific suppression/restore and backup serialization are implemented. Physical deletion remains default-deny; do not add an erase action until a management-authorized, exact-target, audited and privacy-preserving workflow is approved. Before conversational forget, add target confirmation and shared-source per-user filters.
4. Build an on-demand retrieval design with bounded top-k, dynamic relevance, provenance and validity. Unit-test it using synthetic records only.
5. Keep saved-memory and knowledge retrieval flags off until each domain is approved. A later candidate is explicitly approved club-common knowledge; personal memories, private archives, PDFs, teacher data and band-specific records remain excluded unless separately authorized.
6. Only after policy approval, add the separate reviewed promotion flow. Do not auto-publish personal records or AI candidates to the shared club store.

## Reproducible code evidence

- Personal memory schema/service: raimei-app/src/memory-schema.js and raimei-app/src/memories.js.
- Personal-memory suppression schema/service and collision guard: raimei-app/src/memory-suppression-schema.js and raimei-app/src/memory-suppressions.js.
- Backup v3 schema/export/import and regression coverage: raimei-app/src/backup-schema.js, raimei-app/src/personal-backup.js, and raimei-app/tests/backup-schema.test.mjs.
- Club knowledge schema/service: raimei-app/src/club-knowledge-schema.js and raimei-app/src/club-knowledge.js.
- Band knowledge service: raimei-app/src/band-knowledge.js.
- Active AI context and persona: raimei-gateway/src/firestore-rest.js and raimei-gateway/src/chat-engine.js.
- P08 and M01–M10 status: Library specification/history audit dated 2026-11-22; see the current 2026-12-22 decision ledger for later overrides.

## 2026-12-24 — Additional lifecycle and capacity review
- Corrected the M03 compatibility description: v1 documents are readable but no longer deletable by the student client. Both fresh Rules and the additive existing-project overlay deny physical deletion for v1/v2 personal-memory documents.
- Personal-memory create/list/backup/restore now share one 500-record client-side ceiling. This prevents the UI from silently showing only 100 while exporting up to 500. It is not a server-enforced quota; a concurrent/legacy writer can exceed it.
- Backup restore plans stable-ID and active-suppression mappings before the first write, rejects ambiguous orphan target collisions, and refuses to remap a record with an existing active suppression. Additive restore remains resumable, not a single cross-collection transaction; a later failure may leave earlier batches committed and should be retried with the same backup.
- The shared personal-memory list and backup limit is an operational cap, not a full retention policy. M05 must still decide review ownership, post-graduation retention, reminder operations, and eventual capacity expansion.

- Current suppression pointer updates are transactional per memory ID. The append-only event collection remains the audit/backup source of truth; the pointer is derived current state, not exported. Rules verify the pointer and matching event after the same atomic write.


## 2026-12-25 — Bidirectional suppression-event / state-pointer invariant

- The first implementation already validated pointer-to-event consistency in the state Rules, but the reverse direction was incomplete: an active event could be created or changed to restored without the matching state-pointer write. This allowed owner-authenticated clients to create orphan active events and inconsistent event/pointer histories.
- Current fresh Rules and additive overlay enforce a bidirectional atomic invariant:
  - Active event creation must be accompanied by a state pointer referencing exactly that event, target, owner and active state.
  - Active-to-restored event update must be accompanied by the corresponding state pointer transitioning to restored/null.
  - A still-active pointer cannot be replaced with a different active event while the previous event remains active.
  - Restored historical event import remains supported without a current active pointer; active orphan targets remain allowed only when their pointer exists.
- Client suppression/restore transactions now fail closed on stale pointers or duplicate active legacy events. Legacy active events with no pointer can be adopted when re-suppressing; legacy restore without a pointer restores only the event and does not create a standalone restored/null pointer.
- Backup v3 restore writes each active event and its matching pointer in the same atomic group. It validates existing event and pointer conflicts before writes, rejects multiple active events for one resolved memory ID, and does not silently overwrite another active pointer. Groups are partitioned at no more than four active event/pointer pairs per batch to stay conservatively below Firestore's 20 document-access-call budget.
- Stable memory IDs referenced by any incoming suppression history (active or restored) are protected from duplicate-content remapping. A suppression history must never be redirected to a different memory merely because its text/signature matches.
- Latest code-bearing PR HEAD `0458360c164998c19f6c38f31fe1587dc1eeb981`: App **170/170**, Gateway **51/51**, Firestore Rules **103/103**; App/Gateway syntax checks passed. Rules result is fresh Rules + public synthetic existing-project fixture/overlay, not the exact private 2026-12-22 production Rules source.
- This remains an implementation hardening of personal-memory M06 only. Natural-language forget, shared club/band per-user filtering, audited physical deletion and external persistent-memory retrieval remain separate unimplemented policy/workflow areas.


## 2026-12-25 — Paired restore and Rules access-budget hardening
- The reverse-direction Rules gap is now closed in both fresh Rules and the existing-project overlay. Active event create requires its exact matching pointer after the atomic write; pointer create requires the exact active event. Restore pairs the event and pointer when the pointer exists.
- Legacy active events with no state pointer remain restorable. The event is changed to restored without creating a free-standing restored pointer. Rules now deny standalone restored-pointer creation; imported restored history events may still be added without an active pointer.
- Emulator tests at current code-bearing PR HEAD cover event-only create denial, pointer-only create denial, event-only restore denial, pointer-only restore denial, successful paired restore, no standalone restored pointer, and legacy no-pointer restore.
- Backup restore builds all event/pointer groups before the first suppression write, then uses a Rules-aware partitioner: at most four cross-document-validated active groups per Firestore batch and at most 450 writes. Static regression tests ensure the group builder remains present.
- CI at PR HEAD 0458360c164998c19f6c38f31fe1587dc1eeb981: App #1113 170/170, Firestore Rules #767 103/103, AI Gateway #636 51/51; all zero failures. App and Gateway npm run check passed.

## 2026-12-25 — M06 follow-up verification after CI recovery

- The Firestore state-pointer creation rule no longer reads `resource.data` during a create operation. A new pointer can only be created in active state while referencing the exact active suppression event in the same atomic write.
- The existing-project overlay regression now distinguishes a valid new suppression after the preceding event was restored from an invalid active-to-active pointer replacement that leaves the prior event active.
- Backup/App schema duplicate helper declaration was removed; the map-returning uniqueness validator remains the single implementation used to plan target/event identity.
- App CI #1135 passed 170/170 and Gateway CI #669 passed 59/59 (both at code-bearing HEAD `24b87404178b72dda32c1a7788761ae8f7a27b55`); both `npm run check` steps passed.
- Firestore Rules workflow #793 passed 103/103 at test HEAD `4a6314870f5cf5452d843c4751b90950ada87a2a`. It verifies fresh Rules and the synthetic public compatibility fixture, not the exact private production Rules file.
- Gateway upstream HTTP fetches now use request-scoped cancellation and a 10-second per-fetch timeout. Workers AI inference timeout/cancellation remains a separate unresolved operational/runtime property.

