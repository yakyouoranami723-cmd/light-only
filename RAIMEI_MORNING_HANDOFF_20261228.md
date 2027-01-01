> **歴史的な作業記録・製品仕様の正本ではない**
> 進捗・判断時点・テスト証拠を残す履歴資料です。現行の製品要件は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` のみを参照してください。記載された当時の仕様・実装状態を現在の事実として扱わないでください。

---

# RAIMEI Morning Handoff — 2026-12-28

## Selected task
Fix the Gemma smoke test's shared one-shot state without weakening the actual Worker guard.

## Evidence read
- PR #4 remains the only implementation source: branch `raimei/app-rebuild-2026-12-14`.
- Previous night report identified the failure mechanism: module-level `smokeRequestClaimed` survives across node:test cases in one module instance. The success test consumes the latch, so later model-mismatch and concurrency tests can receive 409 before reaching their intended assertions.
- Prior workflow runs `52067622277`, `52067622301`, `52067622349` are confirmed `cancelled`, not PASS. The later HEAD `71f54d9b7345c2459ec65eb6070a452c23f6f973` had an App run `52066598581` cancelled; queued status in the prior log did not prove execution.
- The exact current private Firebase Rules and live Cloudflare inference remain separate gates; this task does not touch them.

## Code changes saved
1. `raimei-gateway/smoke/gemma-smoke-worker.js`
   - Added `createGemmaSmokeHandler()`.
   - The one-shot latch now belongs to a handler instance.
   - The default Worker export still uses exactly one singleton handler per Worker isolate, preserving runtime behavior and the best-effort one-call guard.
2. `raimei-gateway/tests/gemma-smoke-worker.test.mjs`
   - Each test now creates its own handler instance.
   - The concurrent/repeated-call test intentionally uses one shared instance within that test, preserving the race assertion.

Commits:
- Worker: `d718e2e728bc555dee5de8b8248760bd4467a9a6`
- Test isolation: `1a10cc5ed92fddc6fa772c35b6fa7e1a26e984db`

## Verification state
- GitHub read-back confirmed the updated Worker source and test source are saved on the named branch.
- Automated CI for the new commit has not yet been returned by the connected workflow-run lookup. Do not mark tests PASS.
- No local Node test execution in this session.
- No live Workers AI inference, Cloudflare deployment, Firebase connection/write, Pages publication, PR merge, or iPhone test.

## Next step
Wait for PR #4 checks on commit `1a10cc5ed92fddc6fa772c35b6fa7e1a26e984db`. If Gateway CI passes, proceed to the account-owner gate for a single synthetic live Gemma inference. If it fails, inspect the exact failed assertion before changing runtime code.
