> **履歴資料・現行仕様の正本ではない**
> この文書は当時の作業・担当・進捗の証拠です。現行の製品要件は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` を唯一の正本として参照してください。ここに残る古い要求・状態・見通しを現行判断へ持ち込まないでください。

---

# RAIMEI Afternoon Handoff — 2026-12-28

## Selected task
Continue the morning-selected Gemma smoke test isolation fix. Inspect the actual Gateway CI failure and correct concrete regressions before another verification pass. No live inference or deployment.

## Handoff sources checked
- Morning, night, and prior afternoon automation results.
- `RAIMEI_MORNING_HANDOFF_20261228.md` from the development branch.
- `raimei-gateway/smoke/gemma-smoke-worker.js`
- `raimei-gateway/tests/gemma-smoke-worker.test.mjs`
- `raimei-gateway/src/auth.js`
- `raimei-gateway/src/firestore-rest.js`
- `raimei-gateway/tests/firestore-rest.test.mjs`
- `raimei-gateway/package.json`
- `RAIMEI_CURRENT_IMPLEMENTATION_20261221.md`, `RAIMEI_FIREBASE_COMPATIBILITY_MATRIX_20261221.md`, and `RAIMEI_EXISTING_MAIN_STATIC_AUDIT_20261221.md`.
- Library semantic search for the current smoke test and evaluation plan. The morning handoff was read from GitHub; no missing Library file was assumed to exist.

## Exact CI evidence
For the PR merge candidate containing morning's work, Gateway run **52190199839** failed at `npm test`; App run **52190199856** succeeded; Firestore Rules run **52190199848** succeeded.
Gateway job **161387953335** showed five failing test names before the job timed out at 10 minutes:
1. `bearer token parser is case-insensitive and rejects missing credentials`
2. `member and owner-only conversation checks start concurrently before message history`
3. `post-inference snapshot reads only the latest message while preserving authorization checks`
4. `post-inference snapshot rejects a changed latest message`
5. `live smoke endpoint rejects absent or mismatched provider model identity`

The logs showed the test names and timeout, but did not emit assertion stack traces before termination. Do not claim the old run passed or that every root cause is proven solely by that run.

## Concrete fixes saved
Branch: `raimei/app-rebuild-2026-12-14`

1. `raimei-gateway/src/auth.js`
   - Corrected bearer parsing to use actual whitespace matching: `/^Bearer\s+(.+)$/i`.
   - Commit: `cc9a47b8f6945b90f9872d3ef3244a62a33fb530`.

2. `raimei-gateway/tests/firestore-rest.test.mjs`
   - Added the missing `loadAuthorizedChatSnapshot` import used by two post-inference snapshot tests.
   - Corrected the concurrency fixture to return the actual latest `clientMessageId` (`message-2`) rather than stale `message-1`, so it reaches the intended concurrency assertion instead of failing the latest-message guard.
   - Commits: `cb28944de372f0b06ce68f3c0dc0c58777d5eba7`, `c7f7878308d62d398a4a841d143228eec9f0ca84`.

3. `raimei-gateway/tests/gemma-smoke-worker.test.mjs`
   - Gave the model-mismatch request its own handler instance. The absent-model request intentionally consumes its one-shot latch; the mismatch assertion must not reuse that instance.
   - The separate concurrent/retry case still shares one handler and preserves the one-call assertion.
   - Commit: `ffa2e48a62d29c61b3384481eebd84e4400b1dfb`.

Latest PR #4 head after these sequential commits: `c7f7878308d62d398a4a841d143228eec9f0ca84`.

## Verification
- GitHub read-back confirms the corrected auth regex and updated test sources on the named branch.
- No new GitHub Actions runs or commit status entries were returned for the latest head.
- No local Node execution was performed; this runtime could not resolve github.com for a repository clone.
- Therefore these fixes are **code-saved / NOT YET CI-verified**.
- The prior Gateway run timed out after 10 minutes. Whether an independent open-handle issue remains is unresolved. Do not add force-exit behavior merely to hide it. The next CI run must establish whether the timeout persists and provide full diagnostics if so.

## Current public Cloudflare documentation checked 2026-12-28
- The official Gemma model page still lists `@cf/google/gemma-4-26b-a4b-it`, Workers AI binding usage, streaming support, and model pricing.
- The official pricing page (updated 2026-12-09) lists 10,000 Neurons/day on Workers Free; after that allocation is exceeded, requests fail unless Workers Paid is used. This reinforces the fixed no-paid constraint; no paid plan or billing switch is authorized.
- Workers AI binding documentation states that local development with a remote AI binding performs real Cloudflare inference and incurs usage. No live inference was started.

## Safety and deployment boundaries unchanged
- No Firebase config/Rules/data change, no Cloudflare Worker deployment, no `AI_ENABLED` activation, no live Gemma request, no Pages deployment, no PR merge, no real member data, and no iPhone test.
- Gemma 4 remains the fixed model. No model search/reselection.
- Existing `light-65413` remains the Firebase target; membership remains fail-closed until approved membership proof is established.
- AV status: `WAITING_ASSET`; avatar work does not block core development.

## Next action
1. Re-fetch PR #4 current head and its workflow runs/status.
2. If Gateway CI is running, inspect exact job logs. If it fails, use assertion/stack output; do not infer.
3. If it passes, confirm App/Gateway/Rules all correspond to the same PR head.
4. Only after those checks pass, prepare the owner-authorized one-request synthetic live Gemma test. Do not execute it without the account owner's explicit approval and a quota check.
