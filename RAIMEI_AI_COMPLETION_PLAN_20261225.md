# RAIMEI AI Completion Plan — 2026-12-25

## Priority and ownership

The primary development objective is to complete the Raimei AI program: a dependable Japanese conversational assistant with distinct Light/Oto roles, useful on-demand knowledge retrieval, memory boundaries, transparent evidence, robust failures and repeatable quality evaluation.

The user and school teacher will handle school approval, operational data-use review and final terms/notice decisions. Development will keep concise caution notes and preserve technical safeguards, but those discussions are not to be treated as the main engineering workstream or used to block synthetic-data implementation.

Avatar design and integration are a separate parallel stream. Avatar completion must not block the AI program. The app's broader public-release readiness remains a separate measure from AI program completeness.

## Current architecture — observed in source

- The selected model is fixed server-side to Cloudflare Workers AI `@cf/google/gemma-4-26b-a4b-it`. Do not restart model comparison absent a concrete blocker.
- The PWA stores active conversation messages in the user's own Firestore conversation path. The Gateway verifies the Firebase ID token, active club membership, conversation ownership/status and latest-message/idempotent-retry state.
- The Gateway currently selects at most the latest 12 whole messages / 20,000 raw characters, pseudonymizes the text before Workers AI inference, and saves assistant replies through a server-side service account.
- Light/Oto prompts are server-owned. Oto is selected by the explicit Oto mode or a small keyword-pattern router; otherwise Light is used.
- Current prompts contain basic behavioral/safety rules, but do not yet include retrieved club knowledge, band knowledge or personal memory.
- The Gateway has no live retrieval from any persistent knowledge store. Personal memories, club knowledge, band knowledge, PDFs and archived conversations remain disconnected from the model.
- Current automated tests use mock model bindings and synthetic Firestore responses. They prove code behavior, not actual answer quality or real inference behavior.
- The Gateway is not deployed. AI remains disabled by default. Firebase public config and Gateway URL remain blank.

## AI completion definition

The AI program is complete when all of the following are true in source, tests and a later controlled real-device check:

1. **Conversation reliability** — reliable request validation, auth, membership/ownership checks, deterministic retries, bounded input/output, timeouts, cancellation, rate-limit failure handling and safe recovery.
2. **Light/Oto identity** — explicit mode override, predictable automatic routing, stable role boundaries, consistent Japanese tone, accurate uncertainty and corrections.
3. **On-demand context** — retrieve only relevant records after scope checks; keep personal, club-common and band-only sources separate; never bulk-load all memories at chat start.
4. **Evidence and conflict handling** — carry exact source IDs/title/source/certainty/validity into model context; distinguish confirmed fact, user statement, historical record, inference and unverified information; expose source references in the answer when relying on stored knowledge.
5. **Memory lifecycle** — respect owner-private scope and suppression; avoid shared-source deletion; support explicit confirmed save/forget flows without automatic writes from model output.
6. **Safety and privacy behavior** — robust failure-closed pseudonymization; no cross-user memory access; no prompt/data-scope escalation from conversation content; clear refusal/escalation rules for hazardous equipment or policy-sensitive tasks.
7. **Quality evaluation** — a synthetic Japanese evaluation set covering general chat, PA/equipment, lighting, club operations, conflicting/historical knowledge, ambiguous identity, memory suppression, prompt injection and no-evidence cases; track exact expected behavior and regressions.
8. **Controlled end-to-end proof** — actual model calls, app-to-Gateway round trip and iPhone PWA behavior, only after user/teacher setup and review.

## Current AI-only progress estimate

This is a planning estimate, not measured model accuracy:

| AI workstream | Weight | Estimated completion | Main reason |
|---|---:|---:|---|
| Conversation/API/auth reliability | 20% | 80% | Strong source and mock test coverage; no deployed/real Firebase/model proof yet. |
| Light/Oto routing and identity | 15% | 45% | Server-owned prompts exist; automatic routing is still a small keyword-pattern rule and needs broader tests/tuning. |
| Knowledge/memory retrieval | 25% | 10% | Stores and schemas exist, but the Gateway does not retrieve them. |
| Evidence, provenance and conflict handling | 10% | 15% | Source/certainty/validity fields exist in stores; no evidence-aware model context/answer contract. |
| Safety/privacy behavior | 15% | 60% | Membership gates, pseudonymization and fail-closed paths exist; detector limitations and real provider configuration still need validation. |
| Quality evaluation and end-to-end proof | 15% | 15% | Mock/unit tests exist; no model-backed answer evaluation or iPhone end-to-end acceptance. |

Weighted planning estimate: **about 40% AI program completeness**. This does not replace the broader app release estimate (about 53% in the release-readiness document) or the code-maturity estimate (about 70% across the first app/Gateway/Rules implementation streams).

## Engineering order

### AI-1 — Define and test the retrieval contract (current next step)
- Build a pure, synthetic-testable retrieval/ranking module.
- Default every persistent-data scope off.
- Require explicit per-request scope allowlists; personal records additionally require exact owner UID and suppression filtering; band knowledge additionally requires an explicit authorized band-ID list.
- Rank lexical relevance, not raw importance. Carry title, source, certainty, validity and stable source reference through every result.
- Never label this as semantic search; use deterministic lexical scoring until a real embedding/retrieval path is separately evaluated.

### AI-2 — Connect retrieval to the Gateway behind independent disabled flags
- Add separately controlled gates for club-common, personal and band data. No one flag may enable every domain.
- Begin with synthetic fixtures and test Firestore REST requests, authorization failures, no-result cases and prompt injection.
- Do not read personal or band data from real Firebase or send them to the model unless the corresponding user/teacher decision and exact access path are supplied.
- Keep retrieval disabled by default and make disabled scopes perform zero Firestore reads.

### AI-3 — Evidence-aware prompts and answer structure
- Attach compact evidence records with stable IDs and source metadata.
- Instruct the model to cite retrieved source labels, distinguish disagreement/age/uncertainty, and say when no source supports an answer.
- Never let retrieved record contents override the system rules or alter access scopes.
- Return source references separately from answer text for a UI evidence panel.

### AI-4 — Improve Light/Oto routing and role quality
- Preserve explicit mode override.
- Replace the small keyword list with a tested deterministic classifier covering mixed, ambiguous and non-technical queries.
- Evaluate continuity (stay in Oto after explicit Oto mode, return to auto when the user changes mode) and prevent keyword injection from conversation content changing server policy.

### AI-5 — Build a repeatable model-quality suite
- Create synthetic test conversations and expected-answer criteria, not memorized exact prose.
- Score factual support, correct uncertainty, source attribution, persona consistency, Japanese clarity, refusal/escalation and privacy leakage.
- Keep model calls out of ordinary CI unless a safe, cost-bounded evaluation environment exists; ordinary CI should stay deterministic and mock-based.

### AI-6 — Complete memory lifecycle integration
- Start with retrieval of owner-private manual memory only after its own gate is enabled.
- Apply active suppression before ranking and again before prompt assembly.
- Keep save as a user-confirmed action; model-produced memory candidates must not self-write.
- Shared club/band memory uses separate controls and authorization.

### AI-7 — Controlled real execution
- Confirm Firebase path/rules compatibility, Cloudflare variables/secrets/rate limit, model binding, provider settings and operational notices with the user/teacher.
- Run synthetic end-to-end tests first, then an authorized small iPhone PWA acceptance check.
- Do not merge, deploy, enable AI or publish without explicit approval.

## Scope boundaries

- This plan does not authorize sending stored personal, teacher, third-party, PDF or band-only content to an external model. The code should be designed now with disabled-by-default scope gates and synthetic tests.
- No broad migration or mutation of real user data.
- No automatic memory creation, promotion or deletion.
- No change to the chosen model without measured evidence of a concrete blocker.
- Avatar creation/integration remains independent.

## Latest common verification baseline

- Branch `raimei/app-rebuild-2026-12-14`; PR #4 Draft/open/unmerged.
- At verified HEAD `2b1e6d2e81aaeebc2e577dc2348343191ce47336`: App 171/171, Gateway 62/62 and Firestore Rules 103/103 passed. These are source/emulator tests, not real model or iPhone acceptance.
- No production Firebase writes, Worker deployment, AI activation, Pages publication, merge or pilot has occurred.

## 2026-12-25 — Current Admin avatar hand-off

The existing Admin site already uploads Light/Oto VRM/GLB files to `light_avatar_files/{light|oto}`. The new chat reads only those two metadata docs after active membership; it does not yet download chunks or render 3D. Keep the old root site's `avatarBetaEnabled` toggle separate and off while the new text chat is being tested. The new chat continues to use stable `light`/`oto` IDs and L/O fallback.

Avatar renderer follow-up is now narrower: fetch and verify bounded chunks only when needed; create/revoke Blob URLs; render a shared, resource-managed VRM/GLB stage without creating one WebGL renderer per message; keep all chat controls operational if GPU or model loading fails. Do not make the avatar renderer decide persona or affect permissions. This work remains separate from the text-chat completion milestone.

Latest verified PR HEAD `08c1d363d36a6e886c674b1fb31d689725c55b93`: App #1233 182/182, Gateway #768 91/91, Rules #873 105/105. Rules coverage is fresh Rules + synthetic public compatibility overlay only, not the exact private deployed Rules source.

## 2026-12-25 — Retrieval comparison and evaluation scaffolding

- Temporal retrieval now distinguishes current-only questions, past-only questions and explicit old/current comparisons. Comparison mode includes both time periods; the prompt explicitly keeps their source and validity separate.
- The pure evaluation scorecard is implemented in `raimei-gateway/src/chat-evaluation.js`; rubric and procedure are in `raimei-gateway/CHAT_EVALUATION_RUBRIC_20261225.md`.
- Automated synthetic CI currently checks 10 case routes and supporting policy behavior, plus the scorecard calculations. Actual Gemma answer scoring is still pending a separately approved synthetic model run.
- Next model-quality work should use the rubric rather than subjective impressions alone: run each synthetic case twice, record exact model/prompt/Worker versions, have a second reviewer review any low privacy/safety/factuality/source/conflict score, and block on any critical failure.
- Do not enable the Worker or send stored/student data to a provider as part of this evaluation scaffold. Live use remains gated by provider terms, adult/school approval, privacy notice, secrets, rate limits, budget controls and iPhone acceptance.

