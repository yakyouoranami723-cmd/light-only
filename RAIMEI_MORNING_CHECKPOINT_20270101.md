# ライメイ再開チェックポイント — 2027-01-01

## 現状の結論

既存Firebase `light-65413` / Spark継続方針に合わせ、旧Auth・旧管理者互換のコードと既存Rules向けoverlayを復旧した。App・Gateway・Rulesの最新CIはPASS。ただし現行Firebase Rules全文が取得できていないため、ユーザーがコピペできる最終Rules全文はまだ生成していない。実Firebase接続・Worker公開・実Gemma・iPhone実機は未実施。

## GitHubの現在地

- Repository: `yakyouoranami723-cmd/light-only`
- Branch: `raimei/app-rebuild-2026-12-14`
- HEAD: `42f04f21ed3b794cb7cb4ac63deeaf0bf64e9c44`
- PR #4: Draft / open / unmerged。merge禁止。
- 最新CI:
  - App PR run 53069829847: PASS
  - App push run 53069829847相当の先行 run: AppはPRでPASS（最新pushの有無はActions一覧を再確認）
  - Gateway PR run 53069829873: PASS
  - Gateway push run 53069825215: PASS
  - Rules PR run 53069829834: PASS
- Rules PASSはsynthetic fixtureによるEmulator検証。現行公開Rulesの実互換を証明しない。

## 今回復旧・修正したもの

1. 旧合言葉ログイン（Firebase Authのみ）とUIDベースの新プロフィール作成。合言葉や旧データをFirestoreへ保存・移行しない。
2. 既存 `light_admins/{uid}` の読み取り専用role bridge。legacy teacherはSystem Adminに昇格しない。
3. 管理サイトから空Bootstrap画面と新規アカウント作成を撤去。実在しないDOM ID参照をなくし、静的ID照合で欠落0件。
4. 既存Rules additive overlayへ結成期間・期間一致承認・append-only監査ログを反映し、合成fixture Emulator testsを復活。
5. GitHub ActionsのApp/Gateway/Rulesをpush/PRで検証し、Concurrencyをイベント別に分離。
6. Gatewayの `wrangler.toml` に既存Project ID・club ID・GitHub Pages Origin・AI停止フラグ・Rate Limiting binding・Durable Object bindingを記述。
7. GatewayのSecrets登録・AI無効状態の初回デプロイ確認手順を `raimei-gateway/README_DEPLOY_JA.md` に作成。

## 最重要の未完了作業：実Rulesの取得

2026-12-22 Console exportの記録metadataは60,907 bytes / 1,122 lines。ただし現在の公開内容は未確認。古いRulesや合成fixtureを本番に使わない。

ユーザーが渡すものは**Firebase Consoleからエクスポートした現在公開中Firestore Rules全文だけ**。秘密鍵・Service Account key・API key・ID tokenは必要ない。ファイル受領後、metadata・すべての既存 `light_*` blocks・catch-all順序を照合し、private Emulatorへ通してから完全な貼り付け用Rulesを生成する。

## 手元に設定値を入力する段階（まだ未実施）

- Firebase public Web App config: `raimei-app/firebase-config.js`（apiKey / authDomain / projectId / appIdのみ）
- Cloudflare Secrets: `FIREBASE_SERVICE_ACCOUNT_EMAIL`, `FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY`, `PSEUDONYMIZATION_HMAC_SECRET`
- Worker public URL: `raimei-app/gateway-config.js`
- Rate Limit namespace ID `20270101` がCloudflare account内で未使用か確認。
- すべてのSecretsはGitHub・PWA・チャットへ貼らない。

## 実装未完了（CI PASSと混同禁止）

- 実Firebase Rules互換検証・実サービス疎通
- 実Gemma推論の有効化と受入
- 初代バンマスの決定方式
- Google Sheets時間割同期
- 通知の自動生成・Push配信
- 会話に連動する自動記憶統合
- 3Dアバター表示・アップロード
- iPhone Safari / ホーム画面PWAの実機試験

## 安全境界

Production Rules公開、Firestore実データ書込み、Cloudflare Worker deploy、AI_ENABLED=true、GitHub Pages deploy、PR mergeは行っていない。ユーザー本人が実施する学校・先生との確認を代行したことにもしていない。
