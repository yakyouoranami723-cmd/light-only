# ライメイ朝の再開チェックポイント — 2027-01-01

## 今日の最優先課題
**Firebase方針衝突の封じ込め。** 本人の現行決定は既存 `light-65413` 維持だが、2026-12-31〜2027-01-01のClean Start変更は新規Firebase前提へ切り替わっていた。新規Project作成や既存Project接続を誤って進めないよう、まず手順の実行停止を明示した。

## 実際に確認した証拠
- Repository: `yakyouoranami723-cmd/light-only`
- Branch: `raimei/app-rebuild-2026-12-14`
- Draft PR #4: Open / Draft / Unmerged（直近の引き継ぎで確認）
- 2026-12-31夜の報告HEAD: `b858d097686b107485d1e2bc8c3c80fd1b99e5e5`
- Clean Startの実ファイルをbranchから読み戻し、`FRESH_FIREBASE_START_HERE.md`、`fresh-firebase/README_SETUP_JA.md`、`fresh-firebase/schema/manifest.json`、`raimei-app/firebase-config.js` が新規DB前提であることを確認。
- 作業ログのClean Start記録には、旧Auth/旧管理者互換の削除、旧Rules互換レイヤーの削除が記録されている。
- 2026-12-31夜時点のCI: App 185/185、Gateway 167/167、Fresh Rules 51/51。これは新規DB用Emulator/Mock/ローカルWorker検証であり、既存 `light-65413`、実Gemma、実Worker、iPhoneのPASSではない。
- 2027-01-01のLibrary検索では、既存Rulesの完全な2026-12-22/23原文は取得できなかった。古い監査資料を現在のRules原文として代用しない。

## 今回保存した差分
1. `FRESH_FIREBASE_START_HERE.md` を停止案内に置換。新規Project作成、Rules置換、Bootstrap、デプロイを禁止し、既存Project互換のread-only確認を再開条件として明記。
   - Commit: `3f1663f63c34e65b4d1e6b6ba4a3d0bfdb4ff328`
2. `fresh-firebase/README_SETUP_JA.md` 冒頭に「失効・実行禁止」を追加。本文は過去案の監査記録として残し、実行しないことを明示。
   - Commit: `b91fa95463925378fdf489a7cc80e86dc55a68f2`
3. `raimei-app/firebase-config.js` のコメントを既存Project維持・互換確認待ちへ修正。設定値は空のまま、動作変更なし。
   - Commit: `b44b5c607f1eb16ba6161827cb384fddf117d99b`

全変更は指定branchのみ。mainへのmerge、Firebase Console操作、Rules公開、実データ書込み、Worker deploy、AI有効化、Pages公開はしていない。

## 検証区分
- コード作成: 設定ファイルのコメントのみ。Firebase configの実値・動作は未変更。
- 文書作成: 停止案内を保存し、GitHubから読み戻して確認。
- 構文/単体試験: 今回の変更はコメント/Markdownのみ。今回のcommitに紐づくCI runは確認できていないため未判定。
- 統合試験: 未実施。
- 実サービス接続: 既存Firebase未接続、Gemma実推論未実施。
- iPhone実機: 未実施。
- 配布ゲート: 未通過。

## 現在の重大な残課題
Clean Start変更は単なる説明文の誤りではない。旧Auth adapterや既存Project互換Rules関連コードが削除されたと作業ログにあるため、停止文書を置いただけでは既存Project対応は復旧していない。**次はClean Start変更の差分を親commit単位で監査し、必要な既存Project互換コードを安全に復元する作業**が必要。新旧の認証・membership・profile pathを混ぜず、旧合言葉をFirestore path/field/logへ出さず、旧band membershipをclub membershipと見なさない。

既存Rules原文が必要になった時だけ、Firebase Consoleの現行Rules全文をユーザーに依頼する。秘密鍵、API key、ID token、ログイン情報は依頼しない。

## 午後の再開手順
1. branchの最新HEADとPR #4を読み直す。
2. Clean Start切替のcommit群（作業ログ記載の `2b5a3c9`、`3938110`、`e13ff78`、`7dfc750`、`d601a22`、`9760b45`）を親子関係とdiffで照合。
3. 旧Auth/Rules/manager compatibilityのうち、本人決定と安全要件に合うものだけを隔離branch上で復元候補化。
4. synthetic fixtureでApp/Gateway/Rulesのnegative/positive testsを作り、CIを実行。
5. 既存Firebaseへは接続・書込みしない。

## 5/10/20〜30分の再開単位
- 5分: branch最新HEADとPR #4のstateを確認し、上記3コミット以降の差分が他にないか記録。完了条件はHEAD/PR stateを正確に固定すること。
- 10分: Clean Start削除コミットのparentとdiffを1件だけ読み、削除された互換ファイル名・依存先を一覧化。完了条件は復元対象と非対象を分離すること。
- 20〜30分: 旧Auth adapterまたはRules overlayのどちらか一方の復元候補を隔離branchに作成し、関連テストを追加。完了条件はsynthetic testで正しい許可/拒否を検証し、main/実Firebaseに触れないこと。

## アバター
WAITING_ASSET。AV1〜AV4は本体の進行をブロックしない。
