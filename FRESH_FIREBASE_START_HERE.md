# ライメイ Firebase 方針 — 既存Project維持・現行Rules検証待ち

更新日: 2027-01-01  
対象: `raimei/app-rebuild-2026-12-14` / Draft PR #4

## 現在有効な決定

- 既存Firebase project `light-65413` とSpark無料枠を維持する。
- 新規Firebase projectは作成しない。
- 既存データ、既存Auth UID、既存Firestore Rulesは削除・上書き・一括移行しない。
- 旧版合言葉ログインはFirebase Authの既存アカウントへログインする用途に限る。新しい `users/{uid}` プロフィールに使うのは既存Auth UIDと本人が入力した新表示名だけ。旧プロフィール・旧記憶・旧バンド所属は自動移行しない。
- `light_admins/{uid}` は本人UIDの権限判定に限って読み取る。旧teacherは新System Adminへ昇格させない。旧個人コレクション・旧バンドデータは新Raimei管理画面から読まない。
- 新しいclub membershipは明示的な承認が必要。旧バンド所属をclub membershipと見なさない。
- WorkerのGemma推論は `AI_ENABLED=false` のままにし、Rules検証・先生との確認・実機試験を終えるまで有効化しない。
- PR #4はDraft/open/unmergedのまま。Firebase Rules公開、Cloudflare Worker deploy、Pages deploy、実データ書込みは行わない。

## 復旧済みの互換コード

- `raimei-app/src/legacy-auth.js`: 旧合言葉から旧Firebase Authメールを導出。合言葉をFirestore path/field/logへ保存しない。
- `raimei-app/src/auth.js`: 旧Auth UIDでサインインし、必要な場合だけ新プロフィールを作る。UID不一致・権限エラー時は停止。
- `raimei-app/src/admin-compat.js` / `legacy-admin-role.js`: 既存管理者権限を本人UIDだけ読み取って正規化。teacherをSystem Adminにしない。
- `admin.html`: 既存アカウントでのログインのみ。新規管理者アカウント作成・空Bootstrap画面を撤去。
- `existing-project-rules/firestore.rules.overlay`: 既存Rulesを残したまま新Raimei用pathを追加するoverlay。期間制御・監査ログ・既存管理者境界を含む。
- `fresh-firebase/tests/existing-project-compatibility.test.mjs`: synthetic legacy Rules fixtureとoverlayのEmulatorテスト。期間外申請、承認期間不一致、監査ログなし更新、旧データ領域の分離などを検査する。

## CIで確認済みの範囲

最新確認HEAD: `42f04f21ed3b794cb7cb4ac63deeaf0bf64e9c44`

- App CI: PASS（テスト、構文検査）
- Gateway CI: PASS（テスト、構文検査、Wrangler bundle dry-run、AI無効のlocal workerd smoke）
- Firestore Rules CI: PASS（fresh baselineと既存Project向けsynthetic overlayのEmulatorテスト）

このPASSはソース・合成fixture・ローカルWorkerの検査。現行本番Rules、既存Firebase実データ、実Gemma、公開Worker、iPhone実機の検証結果ではない。

## 最終Rules作成のブロッカー

2026-12-22時点で記録されたConsole export metadataは60,907 bytes / 1,122 lines。これは当時の一致確認用metadataであり、現在の公開Rulesの原文そのものではない。2027-01-01時点で、LibraryとGitHub mainから現行Rules全文は発見できていない。

**ユーザーがFirebase Consoleから現在公開中のFirestore Rules全文をエクスポートし、ファイルとして渡す必要がある。** Secrets・API key・Service Account key・ID tokenは不要。ファイル受領後、古いmetadataと違う場合は安全側で止め、現行Rulesを再監査してからローカルEmulatorを実行する。合成fixtureを本番Rulesの代用にはしない。

## まだ残る受入前課題

- 現行Rules原文を使ったprivate Emulator検証と、完全な貼り付け用Rules文書の生成。
- Firebase Web Appの公開設定値を `raimei-app/firebase-config.js` に設定。
- Cloudflare Secretsの登録、Rate Limiting namespaceの使用可否確認、WorkerのAI無効状態での初回公開・/health確認。
- Worker URLを `raimei-app/gateway-config.js` に設定。
- 先生と学校の確認後に限り、Gemma推論を有効化する別段階の受入。
- iPhone Safariとホーム画面PWAでの実機受入。

さらに、初代バンマス選出方式、Google Sheets時間割同期、通知の自動生成・配信、会話からの自動記憶統合、3Dアバター表示・アップロードは未完了。これらはコードCIがPASSでも完成扱いしない。

## 関連資料

- `existing-project-rules/README.md`: Rulesの取り扱いとprivate Emulator手順
- `raimei-gateway/README_DEPLOY_JA.md`: Gatewayの公開変数・Secrets・デプロイ手順
- `fresh-firebase/README_SETUP_JA.md` / `fresh-firebase/firestore.rules`: 新規空DB専用の過去案。既存Projectへ適用禁止。
