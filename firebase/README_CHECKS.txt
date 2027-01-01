> **歴史的な検証スナップショット — 現行の合否状態ではありません**
> このファイルのテスト件数・コミット・環境情報は記録時点のものです。現在の検証状態はGitHub Actionsの最新runとbranch headで確認してください。製品要件は `../RAIMEI_SPEC_INDEX.md` → `../RAIMEI_MASTER_SPEC.md` のみを参照してください。

---

Raimei Firebase Rules — validation record

Canonical source: firebase/firestore.rules
Project: light-65413 (existing; Spark)
Emulator project: demo-raimei-rules
Node.js: >=24.12.0
Workflow: .github/workflows/verify-firestore-rules.yml

Verified code HEAD: ad3433e6d7654d4655ccf9c799a9d7c3a8213f3f
Firestore Rules Emulator: 65 tests / 65 pass / 0 fail (run 53110672997)
App integration suite: 182 / 182 pass (run 53110672968)
Gateway suite: 167 / 167 pass (run 53110672949)

Rules CI uses synthetic Emulator data only. No production Rules publish, live Firestore write, Cloudflare deploy, AI enablement, Pages deploy, iPhone acceptance, or school pilot occurred.
