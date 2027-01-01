> **歴史的な設計・進捗・評価資料 — 現行仕様はMasterが唯一の正本**
> 本文は当時の作業、旧機能、評価方法の証拠として保持します。採用済みの現行製品要件は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` を参照してください。古い画面案・旧人格・旧音声実装・未確認の評価基準を現行実装と取り違えないでください。

---

> **歴史的な作業記録・製品仕様の正本ではない**
> 進捗・判断時点・テスト証拠を残す履歴資料です。現行の製品要件は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` のみを参照してください。記載された当時の仕様・実装状態を現在の事実として扱わないでください。

---

# 午後実装ログ — 2027-01-01（歴史資料・現行方針は後続ログで置換）

> **この文書の現在の扱い:** これは当時の作業記録であり、後続の「Firestore Rules全面再構築・Firebaseフォルダ統合」決定によって内容の一部（overlay/合成方式など）は superseded。現行の正本・手順・検証状態は `RAIMEI_HANDOFF_20270101.md`、`RAIMEI_COORDINATION_BOARD.md`、`firebase/README_SETUP_JA.md` を参照。

## 優先課題
朝指定の「Clean Start切替差分の監査と、既存Firebase `light-65413` 向け互換機能の復旧」を継続。朝の再開チェックポイント（HEAD `42f04f21ed3b794cb7cb4ac63deeaf0bf64e9c44`）で旧Auth、旧管理者role bridge、既存Rules additive overlay、synthetic Emulator suiteが復旧済みであることをGitHubから読み戻した。よって同じ復旧を重複実施せず、復旧コードの権限境界を監査した。

## 実際に読んだもの
- `RAIMEI_MORNING_CHECKPOINT_20270101.md`
- `FRESH_FIREBASE_START_HERE.md`
- `fresh-firebase/README_SETUP_JA.md`
- `RAIMEI_FIREBASE_COMPATIBILITY_MATRIX_20261221.md`
- `raimei-app/src/legacy-auth.js`
- `raimei-app/src/auth.js`
- `raimei-app/src/admin-compat.js`
- `raimei-app/src/legacy-admin-role.js`
- `raimei-app/tests/legacy-admin-role.test.mjs`
- `existing-project-rules/firestore.rules.overlay`
- `existing-project-rules/README.md`
- `existing-project-rules/compose.mjs`
- `fresh-firebase/tests/existing-project-compatibility.test.mjs`
- `raimei-gateway/README_DEPLOY_JA.md`

また、Library内Rules候補の更新日時・サイズを確認。取得できたRulesは2026-11-09（8,837 bytes）および2026-10-06/11の古い版であり、現行公開Rulesとして使用できない。2026-12-22に受領したと記録される原文（60,907 bytes / 1,122 lines）はLibraryから実体を取得できなかった。

## 監査で発見した問題
既存Rules overlayとフロントのrole normalizerが、`light_admins/{uid}` の `enabled == true` かつ `role` 欄が存在しない場合、**そのUIDを無条件でSystem Admin扱い**していた。明示的なroleがない全てのlegacy admin文書にglobal権限が広がるため、過剰権限化の可能性がある。

古いLibrary Rulesにあったrole-less bootstrapは特定UIDに限定されていたが、そのUID情報が現行公開Rulesの証拠とは確認できない。したがって古いUIDを推測でallowlist化せず、role-less/unknown roleをfail-closedにする修正を行った。

## 変更したファイル
1. `existing-project-rules/firestore.rules.overlay`
   - System Admin判定を明示的な `system_admin` または `developer` roleに限定。
   - roleなし/不明roleは権限なし。
2. `raimei-app/src/legacy-admin-role.js`
   - roleなしのenabled文書をSystem Adminへ正規化しない。
3. `raimei-app/tests/legacy-admin-role.test.mjs`
   - roleなし、空roleを拒否するunit testを追加。
4. `fresh-firebase/tests/existing-project-compatibility.test.mjs`
   - 合成fixtureの従来の `legacy-admin-uid` に明示的 `developer` roleを付与。
   - role-less enabled UIDを追加し、System Admin一覧とclub manager権限の双方を拒否するEmulator testを追加。

各ファイルは指定branchへ個別commitとして保存済み。最後のcommit:
`4db46dc04d4e03c5fa7e247a109e78e0ea4a07fb`

## テスト状況
- 既存CI（変更前HEAD `42f04f21ed3b794cb7cb4ac63deeaf0bf64e9c44`）: App、Gateway、Rulesの3系統PASS。Rulesはsynthetic fixture。
- 今回の変更後: GitHub Actions runは取得できず、combined statusも空。**今回の修正はCI NOT YET**。PASSとは記録しない。
- 実Rules、実Firebase、Worker実通信、Gemma推論、iPhone実機: 未検証。

## 未解決
1. 現行公開Rules全文が未取得。合成fixtureは現行Rulesの代替ではない。正確な原文を得るまで完全Rules文書生成・Rules公開を行わない。
2. role-less legacy adminが現行運用上どのUIDを指すか未確認。今回の修正は安全側に倒して権限を付与しない。正当な管理者がrole-lessなら、現行Console Rulesと該当UIDの権限根拠を確認したうえで明示的な安全な処理が必要。
3. GitHub Actionsが今回の最新commitに対して起動/表示されていない。次回はPR #4の最新HEADとworkflow runsを再確認し、未実行なら許可されたCI起動経路を確認する。

## 再開手順
- Repo: `yakyouoranami723-cmd/light-only`
- Branch: `raimei/app-rebuild-2026-12-14`
- PR #4: Draft / open / unmerged（merge禁止）
- Latest change: `4db46dc04d4e03c5fa7e247a109e78e0ea4a07fb`
- 最初に最新HEADを再確認し、App/Gateway/Rules CIの今回変更分を取得する。
- role-less admin拒否テストが通った後も、現行Rules全文が未取得なら実Firebase接続へ進めない。
- Firebase本番Rules変更、データ移行・削除、Worker deploy、AI_ENABLED有効化、Pages deploy、PR mergeは引き続き禁止。
- Gemma 4固定、Trial Zero別個体、アバターWAITING_ASSETを維持。
