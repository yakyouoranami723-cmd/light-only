# RAIMEI Coordination Board
Updated: 2026-12-27 10:36 UTC
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](RAIMEI_MULTIROOM_PROTOCOL.md)
Acceptance runbook: [RAIMEI_FIRST_CHAT_ACCEPTANCE_CHECKLIST.md](RAIMEI_FIRST_CHAT_ACCEPTANCE_CHECKLIST.md)
AI completion plan: [RAIMEI_AI_COMPLETION_PLAN_20261225.md](RAIMEI_AI_COMPLETION_PLAN_20261225.md)
Text-first status: [RAIMEI_AI_CHAT_STATUS_20261225.md](RAIMEI_AI_CHAT_STATUS_20261225.md)
Integration branch: `raimei/app-rebuild-2026-12-14` (PR #4 head)
Parent integration PR: [#4 — Draft / open / unmerged](https://github.com/yakyouoranami723-cmd/light-only/pull/4)
Team C coordination PR: [#7 — Draft / open / unmerged](https://github.com/yakyouoranami723-cmd/light-only/pull/7)

## Current objective
Reach the first real Japanese text exchange with the selected model through the smartphone PWA. Keep four evidence levels distinct: source inspection, local/mock CI, actual provider inference, and installed-iPhone acceptance.

## Verified GitHub topology — 2026-12-27 10:36 UTC

| PR | Team / purpose | State | Head → base | Latest head |
|---|---|---|---|---|
| #4 | Parent Raimei integration | Draft / open / unmerged | integration branch → `main` | `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef` |
| #6 | Team B persona prompt | Draft / open / unmerged | Team B branch → integration | `a38a0280f0c4a86cb368d8af247a2290ecd9a6ac` (latest code `23b1834...`) |
| #7 | Team C coordination / C-001 | Draft / open / unmerged | Team C branch → integration | `a7edc705ecfda4445ab8ab3c90b01d9a13f16896` |
| #8 | Team A first-chat / A-002 | Draft / open / unmerged | Team A branch → integration | `33a7ce99bd6d783c6318950819d2b4583b4dc699` |
| #9 | Team C C-002 test-only fix | CLOSED / not merged / superseded | Stacked on Team A; identical patch incorporated in PR #8 | `2f2619021460867b71ee1a39b66394d10f8ea82a` |

- PR #4 remains the parent integration PR; do not merge it or publish/deploy without explicit user approval.
- PR #6's prompt is v1.4, with a 26-case synthetic Japanese routing/factuality corpus. Latest code commit is `0135e5e...`; handoff-only latest head is `5a75baf...`. Current-head Gateway CI run `52094959935` is in progress on `07d25a1...`; npm test is still running. No conclusion is available yet. The prior run `52094077605` on the immediately preceding code commit was cancelled when the new router regression arrived.
- PR #7 changes six Team C-owned documentation files: board, Team C handoff, central work log, first-chat acceptance checklist, AI completion plan and text-first chat status. Planning/status docs reflect v1.4 / 27 cases. The acceptance runbook is now PARTIALLY EXECUTED: A source/mock pass recorded; B current-head CI pending; real-model and iPhone not executed.
- PR #8 changes ten paths: Team A handoff; PWA Gateway client/tests/error-contract; Gateway auth parser; Gateway Worker retry/smoke; Firestore REST test fixture/import correction; and the cross-layer error-contract test.
- PR #9 was closed without merge after Team A incorporated the exact same one-file Firestore REST correction; the verified file blob is identical. No duplicate merge is needed.

## Active task status

| Task | Owner | Status | Evidence / next checkpoint |
|---|---|---|---|
| A-001 | Team A | DONE (narrow scope) | Existing project `light-65413` and selected model `@cf/google/gemma-4-26b-a4b-it` confirmed from repo decisions; live environment not verified. |
| A-002 | Team A | REVIEW (source/mock) | Team C independently accepted the synthetic PWA → Gateway roundtrip, error contract, persisted-mode routing, Bearer parser, retry/smoke changes and incorporated Firestore test correction. Current App/Gateway CI both pass. Remote model/iPhone acceptance remains separate. |
| A-REMOTE | Authorized owner + Team A | WAITING_USER gate | Firebase/Cloudflare configuration, exact schema/Rules compatibility, required bindings/secrets, provider terms/quota and explicit approval before any real model request/deployment/iPhone live acceptance. |
| B-001 | Team B | DONE (documented scope) | Accepted requirement map committed; prompt implementation is scoped separately from memory/retrieval and deferred features. |
| B-002 | Team B | CHECKPOINT | Prompt v1.4 plus 27 synthetic Japanese cases committed; latest code head `23b1834...`; current Gateway run `52095164157` is IN_PROGRESS on latest PR head `a38a028...` (`npm test` running). Static routing/template integrity is 27/27; this is not repository CI or live Gemma evaluation. TEAM_B.md, README and rubric are now aligned to v1.4 / 27 cases. |
| C-001 | Team C | CHECKPOINT | PR #7 maintains the board, handoff, work log, acceptance runbook, AI completion plan and text-first status. Planning estimate reflects current source/mock evidence, not model accuracy. |
| C-002 | Team C | DONE | Test-only Firestore REST correction incorporated byte-identically by Team A; PR #8 App/Gateway CI green. Redundant PR #9 closed without merge. |

## Existing Nightfall / Daybreak behavior — no duplicate implementation

The integration branch already contains the PWA-owned path:
- `raimei-app/src/mode-commands.js` recognizes standalone English/Japanese Nightfall and Daybreak forms with the existing punctuation behavior.
- `raimei-app/src/app.js` intercepts the command before writing a chat message, prevents a mode change while a reply is pending, persists conversation `mode: "oto" | "auto"`, updates local state, and does not send the command to Gemma.
- Gateway reads the persisted conversation mode before `choosePersona()` routes the next ordinary message.

Team B removed the duplicate unused Gateway parser in its latest branch. Do not add a second parser or persistence path for the iPhone PWA. Administrator Oto Lock remains deferred because no authoritative admin-owned setting and server-validated read path were found. Do not reuse the legacy avatar/live-day switch or trust a client-provided lock flag.

## A/B interface contract

- PWA request: `POST /v1/chat`, Firebase ID token in Bearer authorization, JSON fields `conversationId`, `clientMessageId`, `persona` (`auto|oto`).
- Fixed model: `@cf/google/gemma-4-26b-a4b-it`.
- Gateway calls Team B's `generateRaimeiReply(aiBinding, history, persona, evidence)`; Team B retains the three-argument `choosePersona(requestedPersona, conversationMode, latestUserText)` API.
- Success payload: `text`, `persona`, `model`, `cached`, `references`; errors use `error.code` with Japanese client mappings.
- Keep this contract stable unless the owner records a coordinated handoff first.

## CI and validation evidence

| Scope | Run | Result | Interpretation |
|---|---|---|---|
| PR #4 integration head — App | [52069890995](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52069890995) | PASS | App foundation on parent base. |
| PR #4 integration head — Gateway | [52069891029](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52069891029) | FAIL | Baseline Gateway suite had multiple pre-existing test failures. |
| PR #4 integration head — Firestore Rules | [52069891004](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52069891004) | PASS | Synthetic Rules workflow only; does not prove private production Rules are deployed. |
| PR #8 Team A App | [52093045338](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52093045338) | PASS | App tests and `npm run check` passed on code-bearing head; later PR head commit only refreshed the handoff. |
| PR #8 Team A Gateway | [52093045358](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52093045358) | PASS | `npm test`, `npm run check`, Wrangler bundle dry-run and local Worker health smoke with AI disabled all passed after C-002 fixture/import correction. |
| PR #9 C-002 stacked Gateway | [52092034995](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52092034995) | PASS (historical; PR closed) | Stacked Gateway workflow passed all steps; the same one-file patch is now in PR #8 and independently covered by run `52093045358`. |
| PR #6 Team B Gateway | [52095164157](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52095164157) | IN_PROGRESS | Latest head `a38a028...` (code commit `23b1834...`; 27-case router); `npm test` is running. No conclusion yet. |

CI interpretation:
- PR #8's green App/Gateway CI validates the synthetic/local code path only; the smoke step ran with AI disabled and did not execute Gemma.
- A-002 source/mock implementation is REVIEW-accepted by Team C; PR #8 remains Draft/open/unmerged. Do not mark first-chat DONE without actual model inference and installed-iPhone acceptance.
- Team B's prior-head run `52093207507` was cancelled while new v1.4 commits arrived; the fresh run on current head `d6def0c...` is now in progress. Cancelled is neither pass nor code failure.
- No actual Workers AI inference, live Firebase read/write, deployed Worker, Pages publication, or installed-iPhone acceptance is evidenced.

## Temporary Team A ownership exceptions — CLOSED

- User explicitly approved the temporary exception on 2026-12-27.
- Team A scope is limited to `raimei-gateway/src/auth.js` / `readBearerToken()` whitespace parsing and its direct regression validation only.
- Fix commit: `810e79deeb280bea8a29225431a86ab3f86bcaea`, PR #8.
- This does not transfer general Firebase auth, ID-token verification, JWKS/key management, authorization policy or broader security ownership.
- The existing direct Bearer parser regression passes in Gateway CI; the stacked PR #9 full Gateway run also passed. Both exceptions are now CLOSED after independent Team C review and green PR #8 App/Gateway CI on the current code-bearing branch. Normal ownership resumes for both files; no broader auth or Firestore ownership transferred.

## Operational gates

- `raimei-app/firebase-config.js` and `raimei-app/gateway-config.js` remain blank on the integration branch.
- New UID/club/conversation paths and exact private Rules compatibility with the existing project are unresolved. Do not automatically map legacy `light_band_members` to active club membership or migrate data.
- Worker deployment and account-side bindings/secrets (AI, Rate Limiter, service account, pseudonymization secret, Durable Object namespace) remain unverified; the recorded config keeps AI disabled.
- A real Workers AI smoke request consumes provider usage. No request without explicit authorized-owner approval and quota/terms check.
- No production Firebase writes, Rules publication, Worker deployment, AI activation, Pages publication or PR #4 merge has occurred.

## Next actions

1. **Team A:** A-002 source/mock REVIEW acceptance and both temporary file-scope expiries are now recorded in the PR #8 body/handoff. Keep PR #8 Draft/open until separate remote/iPhone gates are approved.
2. **Team B:** inspect current Gateway run `52094145788` on prompt v1.4/26-case head `5a75baf...` (code `0135e5e...`); address only current-head CI issues. Keep admin lock deferred.
3. **Team C:** A-002 source/mock review and C-002 are complete; continue independent B-002 review once current-head CI finishes. PR #9 is closed as superseded.
4. **Authorized owner:** Resolve the remote config, schema/Rules, usage/quota and approval gate only when ready. No user-side action is currently required for the local/mock source work.

## First-chat DONE criteria

First-chat is DONE only after separately evidenced: actual selected-model inference; Japanese reply returned and rendered in the installed smartphone PWA; saved history survives refresh/reopen; retry/error behavior avoids duplicates and is understandable; installed-iPhone acceptance passes. Source inspection, mocks, CI, model ID strings or local health checks cannot substitute for these.


## User-approved temporary Team A test-file scope — 2026-12-27

- The user explicitly approved a narrow temporary addition to Team A ownership: `raimei-gateway/tests/firestore-rest.test.mjs` only, for the three existing Gateway test failures identified in A-002.
- Scope is test-harness-only: correct the latest-message mock fixture to use the actual `clientMessageId` (`message-2`), and import the existing `loadAuthorizedChatSnapshot()` export used by two tests. Do not change Gateway runtime logic, Firestore authorization checks, or policy.
- Team C had already implemented this exact correction in C-002 stacked Draft PR #9 (commit `2f2619021460867b71ee1a39b66394d10f8ea82a`); its Gateway run `52092034995` passed the complete local/mock workflow. Team A reviewed the diff and applied identical file content to its own A-002 branch in commit `bb5fc276c5765829e947b05bdd37d9bd2fe6deed` (verified matching blob SHA `0663419f608669ac1cde2d42acf26fa259e008c5`).
- Fresh PR #8 workflows on the Team A branch are queued: App `52092970715`; Gateway `52092970731`. Do not claim a pass until both conclusions are fetched.
- C-002 PR #9 remains Draft/open and now has the same change represented on its target branch; Team C should reconcile/close it as superseded after confirming the Team A integration. Do not merge PR #8 to the integration branch.
- This temporary scope ends after fresh PR #8 CI passes and Team C independently accepts the integrated test correction. It does not transfer ongoing Firestore REST implementation or authorization-policy ownership.



## A-002 current CI result — 2026-12-27T10:12Z

- Team A PR #8 current HEAD `645165acfe11540c22d07aa8966c7218b92ea0a4` (the one-file Firestore REST test correction was introduced in commit `bb5fc276c5765829e947b05bdd37d9bd2fe6deed`).
- App CI `52093045338`: **SUCCESS** — App test step and `npm run check` passed.
- Gateway CI `52093045358`: **SUCCESS** — `npm test`, `npm run check`, Wrangler no-deploy bundle validation and local Worker `/health` smoke with AI disabled all passed.
- Code-commit workflows `52092970715` (App) and `52092970731` (Gateway) also passed; the above later pair verifies the latest PR #8 HEAD.
- Both temporary Team A scope exceptions remain narrow and pending independent review: `raimei-gateway/src/auth.js` / Bearer whitespace parser only; `raimei-gateway/tests/firestore-rest.test.mjs` / fixture and missing import only.
- Team C independent review is the immediate next step. PR #9 C-002 remains Draft/open with the same patch; reconcile it as superseded after review. PR #8 remains Draft/open/unmerged.
- CI is local/mock only; it is not real Gemma inference, live Firebase, deployment or iPhone acceptance.



## Team C acceptance — Team A A-002 source/mock checkpoint — 2026-12-27T10:14Z

- Team C independently accepted the Team A A-002 **source/mock code slice** on PR #8 comment `8117755894`. This is a checkpoint acceptance, not first-chat DONE.
- App and Gateway CI passed on the code-bearing head: App `52093045338`, Gateway `52093045358`. The subsequent current PR #8 documentation-only head `1d9ca669a8f76e482b4e57e0ef81fd7145f8d9b3` also passed: App `52093191235`, Gateway `52093191211`.
- C-002 PR #9 was closed unmerged by Team C (comment `8117735503`); its exact one-file correction is incorporated into Team A PR #8.
- Both temporary Team A ownership exceptions are closed following the independent review: `raimei-gateway/src/auth.js` parser-only exception and `raimei-gateway/tests/firestore-rest.test.mjs` test-harness-only exception. Normal file ownership resumes.
- PR #8 remains Draft/open/unmerged. No merge to the integration branch, deployment, production write, live model request or iPhone acceptance has occurred.
- Remaining gates are owner-authorized Firebase schema/private Rules/App Check verification, public PWA config + HTTPS Gateway URL, least-privilege Cloudflare secrets and Rate Limiter binding, privacy/quota/observability review, explicit one-request real-model approval, and installed-iPhone PWA acceptance.



## Latest Team A A-002 handoff head and acceptance refresh — 2026-12-27T10:15Z

- Team C independent review comment `8117755894` accepts A-002's local/source/mock slice; the two approved temporary file-ownership exceptions have expired and normal ownership resumes.
- Team A updated `RAIMEI_HANDOFFS/TEAM_A.md` in commit `33a7ce99bd6d783c6318950819d2b4583b4dc699` to record that acceptance and close both exceptions.
- Current PR #8 HEAD `33a7ce99bd6d783c6318950819d2b4583b4dc699`: App run `52093397487` SUCCESS; Gateway run `52093397482` SUCCESS. These are documentation-only follow-up to the code-bearing head; the previously reviewed code-bearing CI pair `52093045338` / `52093045358` was also green.
- C-002 PR #9 is closed unmerged by Team C (closure comment `8117735503`). Its correction remains in Team A's branch.
- PR #8 remains Draft/open/unmerged. No remote Firebase, real Workers AI, deployment, production write, Rules publication or iPhone acceptance has occurred.
- Remaining gates are authorized school/account-owner verification and approval for Firebase schema/private Rules/App Check, Cloudflare variables/secrets/bindings/Rate Limiter, privacy/terms/quota controls, one real-model request, and installed-iPhone acceptance.



## AI program planning snapshot — 2026-12-27

The shared AI completion plan and text-first status docs have now been synchronized to Light/Oto prompt v1.4 and the canonical 26-case synthetic corpus.

| Workstream | Updated estimate | Evidence basis | What is still missing |
|---|---:|---|---|
| Conversation/API/auth reliability | 82% | Team A PWA/Gateway source/mock roundtrip and green PR #8 App/Gateway CI | Live Firebase, deployed Worker and actual model roundtrip |
| Light/Oto routing and identity | 58% | v1.4 server prompts, persisted explicit Oto, 26-case routing fixtures and static 26/26 check | Actual Gemma answer scoring and human quality review |
| Knowledge/memory retrieval | 30% | Club-common lexical path coded but OFF | Personal/band/PDF/archive retrieval and approved indexing |
| Evidence/provenance | 52% | Bounded source metadata, UI refs and stronger source/uncertainty prompt boundaries | Live citation/source-quality evaluation |
| Safety/privacy | 60% | Membership gate, pseudonymization and fail-closed safeguards | Detector limitations, live Rules/provider validation |
| Quality/end-to-end proof | 30% | 27-case corpus, rubric, report CLI/template integrity | Actual model outputs scored; installed iPhone acceptance |

Weighted estimate: **about 51.3% (rounded to 51%) AI-program completeness**. This is a planning estimate, not measured model accuracy. The 27/27 result is a static fixture-to-router integrity check, not a live Gemma evaluation. Prompt v1.4 has not yet passed the current-head Gateway workflow; run 52095164157 remains in progress on PR #6.

Team A A-002 source/mock review remains accepted. First-chat itself is still NOT DONE because actual model inference, live Firebase/Rules, deployed iPhone PWA and remote release gates have not been completed.