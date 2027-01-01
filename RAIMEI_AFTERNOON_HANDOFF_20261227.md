> **歴史的な作業記録・製品仕様の正本ではない**
> 進捗・判断時点・テスト証拠を残す履歴資料です。現行の製品要件は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` のみを参照してください。記載された当時の仕様・実装状態を現在の事実として扱わないでください。

---

# RAIMEI Afternoon Handoff — 2026-12-27

## Scope and priority
Morning task selected: prepare and, when authorized, perform one isolated real Workers AI inference using the already-created Gemma 4 smoke Worker. The real inference was **not run** in this session: Workers AI has no local simulator, and even local Wrangler development sends inference to Cloudflare and consumes usage. No account-owner authorization or quota confirmation was available in this non-interactive run.

## Source state checked
- Repository: `yakyouoranami723-cmd/light-only`
- Branch: `raimei/app-rebuild-2026-12-14`
- PR #4: open / Draft / unmerged
- PR HEAD at inspection: `3ad99e1924caaca8f72b66c2675e570391e46de3`
- Smoke Worker source blob before this change: `09b10f191e34eaf941003cf42f604a6b61e77837`
- Smoke test source blob before this change: `a0381e72178289dfae68bacbb1e201726f7a05f6`

Files read from the branch:
- `raimei-gateway/smoke/gemma-smoke-worker.js`
- `raimei-gateway/wrangler.gemma-smoke.toml`
- `raimei-gateway/tests/gemma-smoke-worker.test.mjs`
- `raimei-gateway/package.json`
- PR #4 latest description / implementation and release gates

## Changes committed
1. `raimei-gateway/smoke/gemma-smoke-worker.js`
   - Added a synchronous per-isolate one-shot claim before the first await.
   - Repeated or concurrent invocation in the same isolate returns HTTP 409 `SMOKE_REQUEST_ALREADY_USED` without another AI call.
   - Requires the provider response to report the exact approved model ID. Missing model identity now fails closed as `MODEL_ID_MISMATCH`; answer text alone is not treated as proof of model identity.
   - The one-shot latch is explicitly best-effort per isolate, not a global quota or account-level spend cap.

2. `raimei-gateway/tests/gemma-smoke-worker.test.mjs`
   - Added absent-model-identity rejection coverage.
   - Added a concurrent/repeated invocation test proving only one mocked AI call is started per isolate.
   - Existing tests continue to cover loopback host, POST, confirmation header, bounded request, empty output and wrong model.

Commits:
- Worker hardening: `44e553f80a23dab63a2a029bdb7bf44a43f664c1`
- Tests: `8482f0a5f9d773d6feca63bddc892dfae52324c8`

## Verification
- New test expectations: 5 test cases in this file; the concurrent test uses a held promise to make the race deterministic.
- GitHub Actions for final code commit `8482f0a5f9d773d6feca63bddc892dfae52324c8` were created:
  - Gateway run `52067622277`
  - Firestore Rules run `52067622301`
  - App Foundation run `52067622349`
- At last inspection all three were **queued**, not passed. Do not report CI PASS until their completed conclusions are fetched.
- No local Node execution was available in this run, so the new tests are **NOT YET locally executed**.
- No real Workers AI inference, Cloudflare deployment, Firebase connection/write, Pages publication, PR merge, or iPhone test was performed.

## Reproduction
From repository root on this branch:
```sh
cd raimei-gateway
npm test
npm run check
```
Expected new behavior:
- One valid request reaches mocked AI once.
- Concurrent/repeated request in the same Worker isolate returns 409 and does not call AI again.
- Missing or mismatched `result.model` returns 502.
- All pre-existing safety checks remain intact.

## Next action
1. Fetch the three workflow runs above and record their final results.
2. If Gateway CI passes, the code-level smoke harness is ready.
3. A single real request still requires account-owner confirmation of available usage and explicit authorization. Use only the fixed synthetic prompt already in the Worker; do not use student data. Start local Wrangler with the existing smoke config only after that gate. Do not deploy this smoke Worker.
4. Preserve the normal AI Gateway's `AI_ENABLED=false`; this smoke fixture is not a production activation path.

## Stage classification
- Source/code: updated.
- Mock/unit: added, CI pending.
- Worker bundle/workerd: prior smoke checks existed; this change has not rerun them yet.
- Cloudflare real inference: NOT YET.
- Firebase real connection: NOT YET.
- iPhone acceptance: NOT YET.
- Avatar: WAITING_ASSET; independent of this work.
