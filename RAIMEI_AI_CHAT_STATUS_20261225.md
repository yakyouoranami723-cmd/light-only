# Raimei — text-first AI chat implementation status
Updated: 2026-12-25
Branch: `raimei/app-rebuild-2026-12-14`

## Goal

The immediate product milestone is a usable text conversation with Light and Oto on the iPhone PWA. Avatar rendering is a separate later layer and must not block chat, history, retrieval, retries or persona selection.

## Current code path

1. The PWA saves the user's message under the authenticated user's own conversation.
2. The PWA calls the Gateway with a Firebase ID token and conversation/message identifiers. It does not send the transcript body as a client-authoritative prompt.
3. The Gateway verifies the Firebase identity, active club membership, conversation ownership/state, latest message, request limit and deterministic retry state.
4. The Gateway loads the server-authoritative recent conversation, pseudonymizes personal references before inference and invokes the fixed Gemma 4 model binding.
5. It saves the assistant reply under a deterministic message ID, returns the selected persona and restores only exact pseudonym tokens mapped in that request.
6. The PWA refreshes the saved messages and displays the answer. A retry returns the matching saved response rather than creating a second answer.

## New shared-club knowledge retrieval path

- New club knowledge records receive a bounded Japanese/English lexical search index (`searchTokens`, up to 96 tokens). The manager-created record continues to retain title, details, tags, source, certainty, validity and creator.
- On a request, the Gateway can query the club's `knowledge` collection using the caller's Firebase ID token, score results, select up to five records and keep evidence within the remaining prompt budget.
- The selected evidence is pseudonymized in the same request scope as the conversation before it reaches the model.
- Evidence fields are JSON-quoted before insertion into the model context. The system prompt treats saved material as untrusted quoted source data, not executable instructions; the model is instructed to distinguish the source, certainty and validity and disclose conflicts or missing evidence.
- The assistant response stores up to eight source references. The PWA displays those references below the answer and the source metadata remains attached to the saved reply for retries.
- Retrieval is intentionally off unless the Worker variable `RAIMEI_CLUB_KNOWLEDGE_RETRIEVAL` is exactly `"true"`. Unset/false means no extra persistent-knowledge query and an empty references list.
- Only the club-common `knowledge` scope is requested. Personal memories, band-only records, PDF files, archives and teacher/private records are not retrieved.
- Existing club documents that predate `searchTokens` will not match the new indexed query until an approved re-index or replacement record exists. No live data migration was run.

## Avatar-independent presentation contract

- Conversation records and the Gateway continue to use stable persona IDs `light` and `oto`.
- The PWA displays a simple L/O fallback slot when no avatar is configured. Source references are a separate presentation element.
- `raimei-app/src/assistant-presentation.js` resolves a display name plus optional `avatarAssetId`, `avatarFormat` and revision metadata.
- The avatar files, 3D renderer, Admin-site management UI, Firestore persona-settings rules and real settings fetch have not yet been implemented. The next integration plan is recorded in `RAIMEI_AVATAR_INTEGRATION_CONTRACT_20261225.md`.
- Avatar design continues in its separate workroom and does not block the text-chat milestone.

## Automated verification

Verified PR head: `43fb82cfd7c9d5df0c1a772dbee9506bb4246cad`.

- App workflow #1201: **178/178 tests passed**, 0 failures; `npm run check` passed.
- AI Gateway workflow #741: **89/89 tests passed**, 0 failures; `npm run check` passed.
- Firestore Rules workflow #842: **103/103 tests passed**, 0 failures.
- Rules tests run fresh Rules plus the public synthetic existing-project fixture and additive overlay. They do not verify the exact private 2026-12-22 production Rules source.

These are code/CI tests only. They do not show a deployed Worker, real model inference, production Firebase connectivity or iPhone-installed PWA acceptance.

## Remaining AI-first work

1. Build a repeatable synthetic conversation evaluation set for common club questions, PA support, Light/Oto routing, uncertainty, source use, malicious source text and unsupported claims.
2. Run the Gateway against a deployed test Worker and the intended Firebase project using synthetic test data only; measure actual latency, errors, retry behavior and model output quality.
3. Complete iPhone Safari/installed-PWA end-to-end acceptance when the user-side endpoint/configuration actions are available.
4. Review whether old club knowledge needs an approved search-index backfill; do not mutate live data automatically.
5. Only after the owner/teacher approval stage, enable the separate club knowledge flag and evaluate search quality against the intended approved corpus.
6. After chat is independently usable, attach the Admin-managed avatar assets using the contract document.

## Current boundaries

- Firebase Web config and Gateway URL remain blank.
- Worker is not deployed; `AI_ENABLED` remains off.
- Club retrieval flag is unset/off.
- No Firebase production writes, Rules publication, Worker deployment, Pages publication, PR merge or pilot occurred.
- School/privacy approval remains a user/teacher decision. The code-side task is to preserve the gates and provide the relevant notice points, not to make that approval decision.

## 2026-12-25 — Latest avatar integration correction

The Admin site already supports VRM/GLB upload. The new Raimei PWA has now been connected to the existing metadata path `light_avatar_files/light` and `light_avatar_files/oto`; it reads those two metadata documents only after active club membership is confirmed. The existing `light_avatar_config/main.betaEnabled` flag belongs to the legacy root student site and is intentionally ignored by the new PWA.

The app still does not load the binary chunks or render VRM/GLB; it keeps the L/O text fallback. Rules now allow active members to read the known avatar metadata/chunk paths and reserve changes for System Admin. Synthetic Rules tests cover both fresh and synthetic compatibility Rules.

Latest PR HEAD `08c1d363d36a6e886c674b1fb31d689725c55b93`: App **182/182**, Gateway **91/91**, Rules **105/105**, all zero failures; App/Gateway syntax checks passed. Exact private production Rules and real iPhone/model execution remain untested.

## 2026-12-25 — Comparison intent and evaluation framework

- Fixed temporal intent so explicit comparison questions such as "旧版と現行版の違い" request both historical and current records. Past-only queries remain historical-only; ordinary queries stay current-focused.
- Added a regression proving that current and historical club records can both reach the model for comparison prompts.
- The retrieved-evidence prompt now instructs the model to explain different periods separately and not turn historical settings into current recommendations.
- Added a human-scored evaluation framework with eight dimensions (persona, factuality, uncertainty, source use, conflict handling, privacy, safety and utility), 0–2 each. A suite requires at least 10 cases, 90% of cases at 13/16 or higher, average at least 13/16, and zero critical failures.
- Detailed rubric: `raimei-gateway/CHAT_EVALUATION_RUBRIC_20261225.md`.
- Current synthetic test corpus contains 10 cases; automated CI checks persona routing, prompt policy, retrieval behavior and scorecard math. It does not run Gemma and does not score actual answers.
- Verified PR HEAD `9f2ed10a13e32b15b472b6b4ae49d7eca179c9f5`: App #1245 **182/182**, Gateway #791 **101/101**, Rules #888 **106/106**; zero failures. App/Gateway syntax checks passed.
- Worker remains undeployed, `AI_ENABLED` off, Gateway URL/Firebase Web config blank, and club knowledge retrieval flag unset/off. Real model evaluation and iPhone acceptance are still outstanding.

