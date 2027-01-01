> **ローカルSmoke Test手順 — 製品仕様の正本ではありません**
> 製品要件は `../../RAIMEI_SPEC_INDEX.md` → `../../RAIMEI_MASTER_SPEC.md` が唯一の正本です。この文書は開発時のローカル検査手順を説明します。成功は本番Worker・実Gemma・iPhone実機QAの成功を意味しません。

---

# Gemma 4 local smoke test

This is a separate local-only configuration. It does not change the normal Gateway
configuration in `../wrangler.toml`, and it is not a deployment configuration.

## Safety and cost gate

- Do not run this until the Cloudflare account owner has explicitly authorized one
  real synthetic inference and confirmed that the account has available free Neurons.
- Cloudflare documents that remote AI bindings call the real service even during
  local development. The request consumes Workers AI usage.
- The smoke handler is loopback-only, POST-only, requires the explicit confirmation
  header, sends only a fixed synthetic Japanese prompt, caps generation at 128 tokens,
  and accepts only the exact Gemma 4 model ID.
- This does not configure Firebase, enable the production Gateway, or send student data.
- Stop after one successful request. Do not deploy this config.

## Local command (do not execute before the gate above)

From the `raimei-gateway` directory:

```sh
npx wrangler dev --config smoke/wrangler.smoke.toml --port 8798
```

In a second local terminal, one request:

```sh
curl --fail-with-body -X POST http://127.0.0.1:8798/__local_gemma_smoke \
  -H 'x-raimei-smoke-confirm: local-only-one-request'
```

Expected success response fields:
- `status: "ok"`
- `requestedModel` and `reportedModel` both equal `@cf/google/gemma-4-26b-a4b-it`
- `answer` is a short Japanese synthetic response

A 503 `AI_CAPACITY_BUSY` means capacity was unavailable; do not loop or retry
automatically. Any model mismatch or empty response is a failed smoke test.
