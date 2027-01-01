> **運用・進捗記録／製品仕様の正本ではない**
> 製品目的・人格・機能・未決事項は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` が唯一の正本です。この文書は最新の作業証拠とユーザー側の残作業を示します。

---

# ライメイ — 最新検証結果と残作業

## 最新コード検証

- Repository: `yakyouoranami723-cmd/light-only`
- Branch: `raimei/app-rebuild-2026-12-14`
- Latest fully CI-verified source/test HEAD: `b10dbdf433bad77d20cdbca7027b615c8ab0a643`
- PR #4: **Draft / open / unmerged**
- App run [53155131035](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/53155131035): **184/184 PASS**; `npm run check` PASS.
- Gateway run [53155131003](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/53155131003): **172/172 PASS**; `npm run check` PASS; Wrangler 4.177.0 bundle dry-run PASS; local workerd /health smoke PASS with AI disabled.
- Firestore Rules run [53155131032](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/53155131032): **69/69 PASS** in Firestore Emulator; trusted setup-script syntax check PASS.
- Current app display labels: ルリ／ルイ. Stable internal IDs remain `light`／`oto`; Nightfall / Daybreak command names are unchanged.
- Canonical Firestore Rules: `firebase/firestore.rules`. Existing Firebase project `light-65413` / Spark is retained; no existing Auth account or Firestore document was migrated or deleted.
- Public Firebase Web App config is populated in `raimei-app/firebase-config.js`. App Check site key is still blank pending confirmation of the existing project's registration/enforcement state.
- Worker URL remains blank in `raimei-app/gateway-config.js` because the Worker is not deployed.
- `AI_ENABLED=false`; shared-club knowledge retrieval remains disabled by default.

These are repository CI, Firestore Emulator and local Worker-runtime results. They do **not** mean production Firebase Rules have been published, a Worker is live, Gemma has responded to a real request, or the iPhone PWA has passed acceptance.

## ユーザー／学校管理者側で残っている操作

1. **Firestore Rulesの公開レビュー**  
   Open [the canonical Rules source](https://github.com/yakyouoranami723-cmd/light-only/blob/raimei/app-rebuild-2026-12-14/firebase/firestore.rules) and [Firebase Console Rules](https://console.firebase.google.com/project/light-65413/firestore/databases/-default-/rules). In Console, save the currently published Rules as a rollback backup. Review the canonical file and replace the Rules body in full. Do not merge old Rules into the new source. Existing Firestore documents/Auth accounts are not deleted, but legacy `light_*` client access is closed except the narrowly scoped owner self-get of `light_admins/{uid}`. Publish only after the rule changes and access consequences are understood.

2. **Existing System Adminの確認とdry-run**  
   Follow [Firebase setup instructions](https://github.com/yakyouoranami723-cmd/light-only/blob/raimei/app-rebuild-2026-12-14/firebase/README_SETUP_JA.md). Confirm an already-authorized System Admin Auth UID without pasting it into chat or GitHub. Run the create-only bootstrap in dry-run first. Do not promote a legacy teacher or a role-less account to System Admin. If no authorized System Admin exists, stop; use the documented explicit grant path rather than inventing one.

3. **Cloudflare SecretsとWorker初回公開**  
   Follow [Gateway deployment instructions](https://github.com/yakyouoranami723-cmd/light-only/blob/raimei/app-rebuild-2026-12-14/raimei-gateway/README_DEPLOY_JA.md). An authorized account owner / school administrator should manage the service-account private key and HMAC secret; enter them only in Cloudflare Secrets, never into chat, GitHub, or client files. Confirm the Rate Limit namespace ID is unused. Deploy only with `AI_ENABLED=false`, then verify `/health` reports `status: "ok"` and `aiEnabled: false`.

4. **Worker URLの設定**  
   Copy the actual URL returned by Cloudflare into `raimei-app/gateway-config.js`. Do not guess a Workers.dev URL. Commit the public endpoint only; never copy secrets there.

5. **iPhone実機確認**  
   After Firebase Rules, bootstrap and AI-disabled Worker are ready, test Safari and the installed Home Screen PWA: login, profile, membership request/approval, AI chat lock before approval, personal memory/PDF, encrypted backup/restore, notifications, teacher admin scope and band-formation window display. Record errors and screenshots without exposing private student information.

6. **AIの有効化は別判断**  
   Do not turn on `AI_ENABLED=true` until school/teacher approval, Cloudflare/provider terms, data retention/logging, under-18 user requirements, cost/rate limits and P08 external-data boundary are reviewed. The first real model evaluation must use synthetic data. Personal chat, private teacher records and other real student information must not be sent before the boundary is explicitly approved.

## 残っている開発機能（未完成）

- Real-time full-duplex voice and transcript synchronization are retained requirements, but not present in the current Gateway/PWA.
- Personal/band long-term-memory retrieval and conversation-driven memory candidate → user approval → shared promotion are not integrated into live generation.
- Persistent AI-experience PDCA, approved self-improvement, and rollback are not implemented.
- Google Sheets auto-sync, generated push notifications, camera/visual retrieval and 3D avatar rendering remain later tracks.
- Initial bandmaster selection policy remains undecided. Initial master selection and new band-join approval stay blocked while `pending_policy`; no vote or automatic appointment has been assumed.

## No production actions were performed

No Firebase Console Rules publication, production Firestore writes, Cloudflare Worker deploy, live Gemma inference, AI enablement, GitHub Pages deployment, iPhone acceptance, school pilot or PR merge occurred in this work.
