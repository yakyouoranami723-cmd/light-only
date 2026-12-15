# RAIMEI AI Gateway（未デプロイ）

## 現在の役割
- Firebase Authentication ID tokenをGoogle Secure Token JWKで検証する。
- `FIREBASE_PROJECT_ID` と `ALLOWED_ORIGINS` で対象FirebaseとブラウザOriginを制限する。
- リクエストサイズと会話ID/メッセージ長を検証する。
- AI Providerへの送信は**意図的に無効**。認証済みでも `AI_DISABLED` を返す。
- メッセージ本文、画像、個人記憶を外部AIへ送らず、ログにも出さない。

## 必須環境変数
Cloudflare Workerの環境変数として設定する。
- `FIREBASE_PROJECT_ID`：新規Firebase Project ID
- `ALLOWED_ORIGINS`：許可するOriginのカンマ区切り一覧（GitHub Pages等）

APIキーやサービスアカウント秘密鍵はwrangler.tomlやGitHubへ保存しない。

## ローカル検証
Node.js 24以降:
```bash
npm test
npm run check
```

## 未実施
- Cloudflareアカウントへのデプロイ
- Firebase実Projectを使ったID Token検証
- KV等を使ったレート制限/不正利用監視
- AI Provider選定、契約・未成年利用条件、データ保持・外部送信範囲の審査
- Gateway URLのアプリ設定
- 実AI応答と失敗時のリトライ/タイムアウト検証

このWorkerを公開しても、AI機能が有効になるわけではない。上記の審査と実装が完了するまでAI無効状態を維持する。
