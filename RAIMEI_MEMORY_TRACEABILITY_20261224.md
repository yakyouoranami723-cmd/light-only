# RAIMEI Memory & Knowledge Traceability — 2026-12-24

## Authority and scope

This is a traceability audit, not a new product decision. It compares the 2026-11-11 Project Raimei Integrated Specification v3.0 and the 2026-11-22 specification/history audit ledger against the current development branch. The 2026-12-22 decision ledger remains the latest branch-level authority. Where those records leave a policy undecided, do not infer permission from a UI control or from Firestore read access.

Important distinction from the 2026-11-22 audit: a user being allowed to read a record does not mean that record is allowed to be sent to an external AI provider. The user has approved ordinary owner-authored active conversation content being used for everyday chat after server-side pseudonymization. This does not authorize automatic inclusion of saved personal-memory collections, private archives, teacher/third-party records, PDFs or band-only knowledge. Those stores remain separate and need access filtering, purpose limits, provenance, retention and their own approval/consent path.

## Current implementation vs approved memory decisions

| Spec item | Confirmed direction | Current branch implementation | Gap / release implication |
|---|---|---|---|
| M01 — separate memory domains | Short-term conversation, personal long-term memory, club knowledge, band knowledge, AI experience, document index, club history, relationships and teacher consultation are distinct domains. | Separate stores exist for active conversations/messages, owner-only personal memories, club knowledge, band knowledge, local PDF originals, read-only conversation archives and club/band history. | AI experience and relationship index are not implemented. PDFs are local-only and not indexed for AI retrieval. No single untyped global memory collection exists, which is correct. |
| M02 — autonomous memory organization | Useful items may be sorted into save candidates; important, sensitive, ambiguous or uncertain items must remain pending rather than auto-confirmed. | Personal memories are currently manual-entry only. No AI-produced memory candidate or human-confirmation queue is wired to chat. | Candidate workflow and thresholds are incomplete. Do not add automatic writes or promotion without the approved candidate/confirmation policy. |
| M03 — source, certainty, validity | These are separate fields; old and newer records may coexist when facts conflict. | Personal memory schema v2 now separates sourceType/sourceId/assertionType, certainty, validity, memoryType and owner-private scope. New manual writes use v2; existing v1 documents remain readable/deletable and are never bulk-rewritten. | New writes no longer accept certainty='historical' or validity='both'. V1 records preserve those literal values and are explicitly labelled as legacy/ambiguous in UI and backup. No automatic conversion or AI retrieval. |
| M04 — importance vs retrieval rank | memoryPriority (1–10) and referencePriority are separate. Retrieval priority depends on the question and context, not just importance. | Personal-memory v2 stores memoryPriority 1–10 and referencePriority='context-dependent'; the current memory list shows importance, not a global retrieval sort. | Dynamic retrieval/relevance ranking is not implemented. Do not convert context-dependent reference priority into a fixed numeric rank or use importance as access permission. |
| M05 — retention review | Approximate review horizons: priority 1–3 about one year; 4–5 about two years; 6–7 about five years; 8–10 long-term. This is a review guide, not an instruction to silently delete. | Personal-memory v2 stores reviewAfterYears as 1/2/5/null based on priority and temporary as an explicit manual marker. UI labels these as review hints. | No scheduled reminder, absolute review date, review workflow, or automatic deletion exists. Temporary records are not auto-expired. Graduating-member ownership/retention still needs an operational decision. |
| M06 — forget vs delete | A conversational forget request suppresses reference for that owner; it does not silently destroy a shared original. Physical deletion is a separate explicit operation with copy/index/backup considerations. | There is no AI forget command or suppression store. The personal-memory UI has an explicit physical-delete action; it now warns that encrypted backups may still contain a restorable copy. | The UI deletion is not a forget/suppression feature. Implement owner-specific suppression and restore before any conversational forget behavior. Keep actual deletion separate and explain encrypted backup copies. |
| M07 — full conversation archive | Owner-facing full-history search/retention is a concept, but storage duration, deletion and cost are open. | Active conversation list is limited to 50; messages display up to 200; backup exports up to 50 conversations × 200 messages; Gateway model context is limited to 12 messages / 20,000 characters. Read-only restored archives exist. | These limits are implementation caps, not a final retention policy. Full-text search, long-term retention, deletion and compaction are unresolved. |
| M08 — AI experience and improvement | Light's operational experience is separate from personal memory and stores outcome, reason and correction; it must never self-modify security/policy and must support rollback. | No independent AI experience store, reviewer workflow or rollback path exists. | Future feature; do not mix assistant-generated reflection into personal memory. |
| M09 — on-demand retrieval | Do not load every conversation, image, PDF or relationship at startup; retrieve only the relevant bounded subset when needed. | Gateway loads only the active conversation and its latest 12 messages. It does not query personal memories, club/band knowledge, PDF indexes or people relations. | No memory/knowledge retrieval or relevance-ranking engine is wired to AI. This is a central gap for the intended knowledge-assistant behavior, but P08 prevents silently sending saved records externally. |
| M10 — sharing/promotion UI | The owner's refusal is respected; personal-to-club promotion requires a reviewed workflow and explicit scope/authority. | Club knowledge has a separate manager/manual entry form. There is no personal-memory promotion workflow. | Keep the stores separate. Do not build automatic personal-to-club promotion. The review and approval roles remain to be decided. |

## Current data paths and privacy boundary

| Data | Current path / storage | Current Gateway use |
|---|---|---|
| Active personal conversation | users/{uid}/conversations/{conversationId}/messages | Latest 12 messages / max 20,000 characters are loaded after ID-token, active-membership and ownership checks. Before Workers AI inference, detected PII is pseudonymized with HMAC-scoped numeric IDs; only exact known tokens in the generated reply are restored before owner-only persistence. |
| Personal memory | users/{uid}/memories | Not read by Gateway. Owner-only. |
| Club shared knowledge | clubs/{clubId}/knowledge | Not read by Gateway. Active club member / manager Rules control reading. |
| Band knowledge | clubs/{clubId}/bands/{bandId}/knowledge | Not read by Gateway. Band membership is separately enforced. Do not query all bands or infer memberships. |
| Local PDF originals and rendered pages | iPhone PWA IndexedDB | Not sent to Gateway. Local vision flow explicitly warns that images/results stay on device and are not stored to Firestore/chat. |
| Restored conversation archive | users/{uid}/conversation_archives | Read-only personal archive; not loaded into active AI context. |
| Club/band event and history records | their respective club/band collections | Not read by Gateway. |

AI_ENABLED is disabled and no Worker is deployed. The active conversation is the only approved user-authored context for everyday chat, with pseudonymization before inference. Saved memory/knowledge retrieval remains off until each data domain has its own permission, scope, retention and approval path. If a future permitted context flow is implemented, it must be on-demand, bounded, provenance-labelled, certainty/validity-aware, suppression-aware, and scope-filtered. Personal and band data must never be included just because Firestore permits that user to read it.

## Personal-memory v2 implementation note (2026-12-24)

- New manual personal-memory records use schemaVersion 2, owner-only/private scope, sourceType/sourceUid/sourceId, assertionType, certainty, validity, memoryType (fact/judgment), memoryPriority (1–10), context-dependent referencePriority, temporary, reviewAfterYears and tags.
- Backup envelope schema is v2 and can carry a mix of preserved v1 records and v2 records. The stable Firestore record identifier is exported as sourceId for v1 compatibility and sourceRecordId for v2; the v2 sourceId field is reserved for provenance and is not overloaded with the Firestore document ID.
- Legacy v1 records are not bulk-converted. Their certainty='historical' and validity='both' values remain exactly as stored and are labelled as ambiguous legacy values in the UI. New v2 writes reject those legacy-only enum values.
- Review horizons are display metadata only (1–3: ~1 year; 4–5: ~2 years; 6–7: ~5 years; 8–10: long-term). No automatic expiry, deletion, reminder scheduling, or retention governance has been added.
- This schema upgrade does not authorize AI retrieval of persistent personal memories; the Gateway still receives only active conversation text after pseudonymization.

## Confirmed vs unresolved

Confirmed: personal conversation/memory is owner-only; shared club/band knowledge is separate; source/certainty/validity are different concepts; avoid startup bulk-loading; AI chat is blocked until active approved club membership; personal-to-shared promotion must not happen automatically; PDFs are local-only.

Still unresolved: external AI transmission/retrieval of stored personal memories, private archives, teacher/third-party records and other persistent context (P08); exact candidate auto-save thresholds (M02); memory schema v2 field definitions and retrieval scoring thresholds (M03/M04); retention review owner and post-graduation handling (M05); suppression restore/deletion/backup propagation details (M06); full conversation archive retention/search (M07); AI experience approval/rollback (M08); memory sharing confirmation UI and authority (M10).

## Safe implementation order

1. Freeze the current v1 data model before any real member data is entered. Prepare a v2 schema and backward-compatible backup importer; do not silently convert historical certainty values.
2. Add memoryPriority/referencePriority/sourceType/memoryType/temporary metadata only after a schema version and compatibility tests are written. Keep privacy owner-only and external reference disabled by default.
3. Add owner-specific reference suppression and restore, including backup serialization, before conversational forget handling. Keep actual deletion separate.
4. Build an on-demand retrieval design with bounded top-k, dynamic relevance, provenance and validity. Unit-test it using synthetic records only.
5. Keep saved-memory and knowledge retrieval flags off until each domain is approved. A later candidate is explicitly approved club-common knowledge; personal memories, private archives, PDFs, teacher data and band-specific records remain excluded unless separately authorized.
6. Only after policy approval, add the separate reviewed promotion flow. Do not auto-publish personal records or AI candidates to the shared club store.

## Reproducible code evidence

- Personal memory schema/service: raimei-app/src/memory-schema.js and raimei-app/src/memories.js.
- Club knowledge schema/service: raimei-app/src/club-knowledge-schema.js and raimei-app/src/club-knowledge.js.
- Band knowledge service: raimei-app/src/band-knowledge.js.
- Active AI context and persona: raimei-gateway/src/firestore-rest.js and raimei-gateway/src/chat-engine.js.
- P08 and M01–M10 status: Library specification/history audit dated 2026-11-22; see the current 2026-12-22 decision ledger for later overrides.