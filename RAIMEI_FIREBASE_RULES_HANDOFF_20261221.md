# Firebase現行Security Rules 受領後のローカル検証手順（2026-12-22更新）

## 現在の状態

ユーザーから、既存Firebase project `light-65413` のFirebase Console → Firestore Database → Rulesに表示された**現在公開中のRules全文を受領済み**。Firebase Console上での保存・公開・変更は行っていない。

その全文はユーザーデータやAuth情報とともに公開repoへ複製せず、会話内で照合した。旧 `light_*` の既存match/helper/catch-allは変更しない方針で、追加Rulesだけを別ファイルにした。

- 追加Rules: `existing-project-rules/firestore.rules.overlay`
- ローカル合成ツール: `existing-project-rules/compose.mjs`
- 旧Rulesの合成テスト用fixture: `existing-project-rules/tests/fixtures/light-legacy-baseline.rules`（実Rules全文ではない合成・簡略fixture）
- Emulatorテスト: `fresh-firebase/tests/existing-project-compatibility.test.mjs`
- 詳細手順: `existing-project-rules/README.md`

CIでの合成テスト50/50件は**合成fixture**を使用した成功結果。ユーザーが貼った現行Rules全文そのものに対するEmulator検証は、次のローカル操作が終わるまで未実施。

## ユーザー側で必要な操作（ローカルEmulatorのみ）

1. 開発用Chromebookで作業branch `raimei/app-rebuild-2026-12-14` を最新にする。
2. 会話に貼ったRules全文を、リポジトリの外に `light-65413-current.rules` という名前で保存する。例えばホームディレクトリ直下に置く。**Rules全文をGitHubへcommitしない。**
3. Node.js 24.12以上の環境で、repo内の `fresh-firebase` directoryへ移動して依存関係を一度インストールする。
4. 以下のコマンドを実行する。

```sh
cd fresh-firebase
npm install --no-audit --no-fund
RAIMEI_LEGACY_RULES_PATH="$HOME/light-65413-current.rules" npm run test:emulator
```

このテストは保存したRules本文と追加overlayをメモリ上で合成し、Firestore Emulatorに渡す。**本物のFirebase projectには接続せず、Rulesの公開/変更/データ変更も行わない。**

実行結果の最後に表示される `tests / pass / fail` と、失敗時は最初のエラー部分を、この会話へ貼る。テストは合計50件を実行する。

## 実装上の安全境界

- `fresh-firebase/firestore.rules` を既存 `light-65413` へ丸ごとdeployしない。
- `existing-project-rules/firestore.rules.overlay` 単体をFirebase Consoleへ貼らない。旧Rulesを置き換えてはいけない。
- overlayは既存 `match /databases/{database}/documents` 内へ追加するsnippetであり、既存 `light_*` のmatchは残す。
- 旧 `light_admins/{uid}` のenabled grantは新Rulesと画面上の管理者判定へ橋渡しする。disabled adminは許可しない。
- 旧 `light_band_members` は新しいclub membershipの代替にしない。新しい `clubs/{clubId}/members/{uid}` は別の承認記録が必要。
- 既存の旧Rulesにあるclub-scope readなどの挙動は、この作業では変更しない。
- Firebase Web configは空、Worker未デプロイ、AI disabledのまま。
- 実RulesのEmulator検証が成功しても、それだけで本番公開許可にはならない。差分レビュー・rollback plan・初期管理者/teacher provision・Gateway認可・学校/プライバシー条件を別途確認する。

## CIで確認済み（2026-12-22）

- App: 93/93 tests pass（syntax check含む）。
- Gateway: 28/28 tests pass。
- Firestore Rules Emulator: 50/50 tests pass（新旧Rulesの合成fixtureを使用）。
- 実Rules全文のローカルEmulator検証と、実Firebase/iPhoneでの動作確認は未実施。
