ライメイ Clean Start — 検証記録

更新日: 2026-12-31  
ブランチ: raimei/app-rebuild-2026-12-14 / Draft PR #4

現行の作業正本: `RAIMEI_WORK_LOG_CURRENT.md`。古い `light-65413` のテスト件数や互換Rulesの結果は、Clean Startの合格根拠として流用しない。

このファイルには過去の古いCI件数を引き継がない。現在のコードのテスト状態は、変更後のHEADに紐づくGitHub Actionsを確認してから追記する。

## 現行のローカル検証対象
- App: `raimei-app/package.json` の `npm test` / `npm run check`
- Firestore Rules: `fresh-firebase/package.json` の `npm run test:emulator`
- Gateway: `raimei-gateway/package.json` の `npm test` / `npm run check`

## 現時点での未検証項目
- 新Firebaseプロジェクトの実Auth・Firestore接続
- Consoleに貼り付けたRulesの本番公開後の挙動
- 新しいWeb App設定値とApp Check
- Cloudflare Workerの本番デプロイ・Gemma実推論
- GitHub Pages公開とiPhone Safari/PWA実機受入

## 安全境界
- Emulator/CI以外の本番Firestoreへの書き込みはしていない。
- 旧 `light-65413` のデータは変更も削除もしていない。
- Firebase Rulesの公開、Workerデプロイ、AI有効化、PR mergeはしていない。
