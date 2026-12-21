# RAIMEI AI Gateway（P1実装済み・未デプロイ）

## 実装
- Firebase Authentication ID tokenのRS256/JWK署名検証。
- allowlist CORS、リクエストサイズ/ID検証。
- Firebase ID tokenの権限でFirestore REST APIを呼び、部員status=active、本人所有の会話、active状態、最新ユーザーメッセージを検証。
- 会話履歴は本人のFirestore conversation subcollectionから最大12件/合計約12,000文字を取得。クライアントがsystem promptや過去ログを任意に差し替える設計ではない。
- 使用モデルはサーバー固定の `@cf/google/gemma-4-26b-a4b-it`。クライアントからモデルIDを指定できない。
- Light/Otoのsystem promptはサーバー側で組み立てる。PA/音響/機材関連の語で自動ルーティングし、Oto固定も許可する。
- `store: false`、非ストリーミング、最大600 completion tokensで初期実装。
- 返信IDを入力メッセージIDから決定し、リトライ時に二重返信/二重推論を抑止。
- Assistant返信は、クライアントに書き込み権限を与えず、Workerのサービスアカウント資格情報からFirestoreへ作成する。
- membership/会話状態を推論前後で検証し、無効化やアーカイブ後に返信を保存しない。ログアウト/別アカウント切替時にはクライアント側の未送信返信状態も破棄する。
- 入力本文やモデル出力をWorker内でログに出さない。

## Cloudflare Workerのバインディング
`wrangler.toml` は Workers AI binding `AI` を定義する。次の環境変数/SecretをCloudflare DashboardのWorker設定で設定する。

通常のVars:
- `FIREBASE_PROJECT_ID`：接続対象Firebase Project ID
- `RAIMEI_CLUB_ID`：`clubs/{clubId}/members/{uid}` に一致するclub ID
- `ALLOWED_ORIGINS`：実際のアプリOriginのみをカンマ区切りで指定
- `AI_ENABLED`：本番レビューが完了するまで必ず `false` または未設定
- Rate Limiting binding `RATE_LIMITER`：UID単位の利用頻度制限。未設定時はWorkerが閉じたまま応答しない。

Secrets:
- `FIREBASE_SERVICE_ACCOUNT_EMAIL`
- `FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY`

サービスアカウント秘密鍵はCloudflare DashboardのSecretにだけ設定し、GitHub、`wrangler.toml`、学生クライアント、Firestoreへ置かない。サービスアカウントを作成する管理者は、Project Owner/Editorを付与せず、Firestoreの必要最小限の権限を検討する。秘密鍵の発行・保管はプロジェクトを管理する成人/学校管理者が担当する。

## 重要な有効化ゲート
現在このWorkerは**未デプロイ**で、`AI_ENABLED` のデフォルトは無効。以下が確認されるまで有効化しない。
1. 実際に利用するFirebase Project ID、Auth、Firestore schema/rulesとclub IDがこのコードに一致する。
2. Cloudflare/Gemmaの利用条件、学校側の承認、未成年利用時のデータ処理/説明、外部送信対象と保存期間を確認する。
3. 共有/個人データの境界、レート制限・不正利用防止、費用上限/利用量の監視、障害時の停止手段を整える。
4. `RATE_LIMITER` を設定し、実際の利用量に合わせた制限を確認する。Cloudflareの通常のRate Limitingは地域ごとの概算値で、厳密な全世界共通上限ではない。
5. 実Firebaseで許可/拒否を検証し、iPhoneの実画面からの通話テストを終える。

このPR内のFirestore schemaは `clubs/{clubId}/members/{uid}` と `users/{uid}/conversations/{conversationId}` を前提とする。既存の `light-65413` の現在のRules/データ構造とは未照合であり、現状のまま接続できるとは扱わない。既存のFirestore Rulesを置き換えたり、既存データを移行/削除したりしない。接続前に正本プロジェクトと互換性を確定する。

## Rate Limiting binding
Cloudflare account側で利用可能な一意の整数namespace IDを管理者が決め、次を `wrangler.toml` に追加して `RATE_LIMITER` bindingを作成する。以下は設定例であり、namespace IDは他のWorkerと衝突しない値に管理者が置き換える。

```toml
[[ratelimits]]
name = "RATE_LIMITER"
namespace_id = "管理者が決めた一意の整数"

  [ratelimits.simple]
  limit = 6
  period = 60
```

この通常のrate limitは地域ごとの概算制限なので、日次Neurons予算や厳格な費用上限を代替しない。

## ローカル検証
Node.js 24以降:
```bash
npm test
npm run check
```
テストはモックFirebase/Cloudflare bindingを使い、実AI推論・実Firestore・実Cloudflareデプロイは実行しない。

## 未完了
- CloudflareアカウントへのWorkerデプロイ、実AI Bindingの設定。
- Firebase実Project ID、club member path、Firestore rules/schemaの実照合。
- サービスアカウントの必要最小限IAM、Secret設定と実Firestore書き込み。
- rate limiting / abuse controls、timeouts、model quota/error handling、production logging policy。
- アプリ側Gateway URL設定とiPhone Safari実機からのテスト。
- 未成年利用に関係する利用条件/学校承認/データ処理レビュー。

## セキュリティ境界
- Firebase ID tokenのUIDを本人識別の唯一の根拠にする。リクエスト本文からUIDやmodel IDを受け取らない。
- Active club memberでない場合、本人所有でない会話、archived conversation、最新でないuser messageは拒否。
- system promptとpersona定義はサーバーだけが所有。
- サービスアカウントがFirestore Rulesを迂回するため、Worker内でUID/会話/状態を厳密に検証する。コードレビューなしに別の管理APIへ転用しない。
- AIは無効状態でデプロイする。学校承認・プライバシー審査・不正利用制御・実機受入後に、管理者が明示的に有効化する。
