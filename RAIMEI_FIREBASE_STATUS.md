# ライメイ Firebase 現在地 — 既存Project / Rules再構築

更新日: 2027-01-01  
対象Project: `light-65413` / Spark  
作業: [PR #10 — Firestore Rules再構築](https://github.com/yakyouoranami723-cmd/light-only/pull/10)

## 最新状態

- Firebase Rules・schema・indexes・setup script・Emulator testsを `firebase/` へ一本化。
- `fresh-firebase/` と `existing-project-rules/` はこの作業ブランチから削除。overlay/composer方式と「現行Rules全文を渡す必要がある」という手順は廃止。
- 正本Rules: `firebase/firestore.rules`（完全置換候補）。
- 既存Auth/UID、Firestore文書・コレクション、Storageデータは削除・上書き・移行しない。
- Legacy Teacherはclub manager権限のみ。System Adminと分離。
- 承認前のconversation create / user message createをRulesでも拒否。個人memory、既存履歴、暗号化backupのowner-only利用は維持。
- 旧 `light_*` データは保持するが、新Raimeiからの読取は原則禁止。本人の `light_admins/{uid}` getのみ権限互換として許可。

## 検証済み

- Tested commit: `fefc9dda4eba9691363816bb264b6ea1c9e866c4`
- GitHub Actions run: [53096950044](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/53096950044)
- Setup script syntax checks: PASS
- Firestore Emulator: **66/66 PASS**
  - Rules本体: 59
  - Existing-project setup policy: 4
  - Club manager grant policy: 3
- Emulatorはdemo projectとsynthetic dataを使用。本番Firebaseへの接続・Rules公開は行っていない。

## 未実施

- Firebase ConsoleでのRules置換・公開（公開前の現行Rulesバックアップはロールバック用に必要）
- create-only setup scriptの本番dry-run / 適用
- Firebase Web config・App Check・Gateway URL入力
- Cloudflare Worker公開、Gemma実推論、AI有効化
- Pages公開、iPhone実機受入、学校での試用

## 重要な注意

Rulesの完全置換はFirestore文書を削除しないが、旧Light OS用collectionのクライアントアクセスは原則denyになる。旧アプリを再使用する必要がある場合は、公開前バックアップRulesへ戻せるようにしてから公開判断する。
