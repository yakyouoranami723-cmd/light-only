> **Gatewayデプロイ手順書 — 製品仕様の正本ではありません**
> 製品要件は `../RAIMEI_SPEC_INDEX.md` → `../RAIMEI_MASTER_SPEC.md` が唯一の正本です。この文書はデプロイ時の技術手順・安全ゲートだけを説明します。ここにある手順は、ユーザーによる本番Deployの許可を意味しません。

---

# Raimei AI Gateway — 手動セットアップ手順

この手順は、既存Firebaseプロジェクト light-65413 を維持する構成向けです。新しいFirebaseプロジェクトは作成しません。

## 0. いまはまだ本番デプロイしない

現在のGitHub CIは、Gatewayの単体テスト・構文検査・Worker bundle dry-run・AI無効のローカルworkerd smoke testを通過しています。ただし、これは実Firebase・実Gemma・iPhone PWAを使った統合試験ではありません。

次の条件が揃うまで AI_ENABLED は必ず false のままにします。

- `firebase/firestore.rules` の完全置換RulesをEmulatorで検証済みであること。Consoleの現行Rulesはrollback用にバックアップするだけで、新Rulesへ合成しない。
- Firebaseの既存Auth UIDと新しいRaimeiプロフィール・部活所属の権限境界が確認済みであること。
- ユーザー側で先生・学校との確認を済ませ、AI利用を有効化する判断をしたこと。

## 1. 固定済みの公開変数

wrangler.toml に、秘密ではない次の値を設定済みです。

- FIREBASE_PROJECT_ID = light-65413
- RAIMEI_CLUB_ID = light-music-club
- ALLOWED_ORIGINS = https://yakyouoranami723-cmd.github.io
- AI_ENABLED = false
- RAIMEI_CLUB_KNOWLEDGE_RETRIEVAL = false

GitHub Pagesを別のカスタムドメインへ変更した場合だけ、ALLOWED_ORIGINS に実際のOriginを追加します。URLのパスではなく、https://example.com のようなOriginを指定します。

## 2. Cloudflare側に登録する秘密情報

リポジトリには保存しません。WorkerのSecretsとして登録します。

    cd raimei-gateway
    npm install
    npx wrangler login

    npx wrangler secret put FIREBASE_SERVICE_ACCOUNT_EMAIL
    npx wrangler secret put FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY
    npx wrangler secret put PSEUDONYMIZATION_HMAC_SECRET

各値の意味：

- FIREBASE_SERVICE_ACCOUNT_EMAIL: 既存Firebaseプロジェクト light-65413 内で作成した、Gateway専用Service Accountのメールアドレス。
- FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY: そのService Accountの秘密鍵。貼り付けはCloudflareのSecrets入力画面だけで行い、GitHub・チャット・PWAの設定ファイルには絶対に入れません。実改行形式とエスケープ済み改行形式の両方をGatewayが処理します。
- PSEUDONYMIZATION_HMAC_SECRET: 個人情報マスキング用のランダムな秘密値。端末のターミナルで openssl rand -hex 32 を実行し、その出力をSecrets入力に使います。チャットへ貼り付けないでください。

Service Accountには、Gatewayが使うFirestore REST APIの読み書きに必要な範囲だけを付与します。Ownerなどの広すぎる権限は付けません。Service AccountのキーJSON全体は公開せず、上記2項目だけをSecretsに分けて登録します。

## 3. Rate Limiting

wrangler.toml に RATE_LIMITER bindingを設定済みです。初期値はユーザーUIDごとに1分あたり10リクエストです。namespace ID 20270101 はCloudflareアカウント内で未使用である必要があります。既に使用中の場合だけ、アカウント内で未使用の正の整数へ変更します。

CloudflareのRate Limiting bindingは、地域ごとに独立した近似カウントであり、厳密なグローバル上限ではありません。これは通常の乱用抑制用で、厳密な課金上限の代わりにはなりません。

## 4. デプロイと疎通確認（Rules検証後）

    cd raimei-gateway
    npx wrangler deploy

最初のデプロイでは AI_ENABLED=false のままにします。Workerの /health にアクセスし、status: "ok" と aiEnabled: false が返ることだけ確認します。AIチャットはこの状態では必ず AI_DISABLED を返し、推論は実行しません。

WorkerのURLが確定したら、公開URLだけを raimei-app/gateway-config.js の url に設定します。秘密値をそこへコピーしてはいけません。

## 5. AIを有効化する段階

この段階は、Rulesの実データ検証・先生との確認・iPhoneの接続テストが完了した後に限ります。

1. Cloudflare WorkerのVariablesで AI_ENABLED を true に変更し、再デプロイします。
2. 共有知識検索は別管理です。運用ルールと部活共有知識コーパスを確認するまでは RAIMEI_CLUB_KNOWLEDGE_RETRIEVAL=false のままにします。
3. AIが有効でも、Firebase側で未承認のユーザーはチャットを送信できないことをPWAから確認します。

## 6. PWA側の公開設定

`raimei-app/firebase-config.js` には、既存本番 `index.html` から取得した公開Web App設定（apiKey / authDomain / projectId / appId）を入力済みです。projectIdは `light-65413`。App Check Site Keyは既存プロジェクト側の登録・強制状況が未確認のため空欄のままです。

`raimei-app/gateway-config.js` のWorker URLだけは、実際の初回デプロイ後に得られるURLを設定します。予測したURLや仮URLを入れてはいけません。

## 7. 初回実機確認

AIを有効にする前に、iPhone Safariとホーム画面PWAの両方で、起動・ログイン・プロフィール・参加申請・個人PDF/記憶・バックアップの読み書き・管理権限の表示を確認します。その後、AIを有効化した別段階で、ルリ／ルイ（内部ID: light／oto）の返答・履歴保存・二重送信防止・権限外ユーザー拒否・エラー時の再試行を確認します。
