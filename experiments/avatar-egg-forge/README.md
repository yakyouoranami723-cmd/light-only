# AVATAR EGG FORGE — 文章から3Dアバターを作る試作

ライメイ本体とは独立した試作です。文章で書いたキャラクター説明を、Gemma 4で3D生成向けの英語プロンプトに整理し、Tripo H3.5でテクスチャ付き3Dモデル（GLB）にします。

## この試作でできること

1. 日本語でキャラクターの形状・四肢数・色・特徴を記述
2. Cloudflare Workers AI の Gemma 4 26B A4B IT が造形指定を保って英語プロンプトに整理
3. Tripo H3.5 Text-to-3D API で3Dモデルを生成
4. iPhone Safari上でGLBを回転・拡大してプレビュー
5. GLBを端末へ保存

Gemma 4のAI bindingがない環境では、入力文を残した基本プロンプトへフォールバックします。

## 重要：費用とデータ

- Tripo公式の現行API価格表示では、H3.5 Text-to-3Dは標準テクスチャ込みで約 **¥2.80/回** です。再生成も都度課金されます。価格・クレジット体系は変更される可能性があります。
- Gemma 4による文章整理はCloudflare Workers AIを使用します。こちらもCloudflare側の利用枠・課金条件に従います。
- API利用にはTripo APIキーと残高が必要です。未成年者が利用する場合、アカウント所有者・保護者の許可を得た環境でのみ利用してください。この試作は自動課金・自動チャージを行いません。
- 入力したキャラクター説明はGemma 4によるプロンプト整理時にCloudflareへ、最終プロンプトはTripoの3D生成サービスへ送信されます。個人情報や他人の会話内容を入れないでください。
- Tripoの生成ファイルはサーバー側で7日後に削除される場合があるため、完成後すぐにGLBを保存してください。
- Tripo APIキーはブラウザへ渡しません。Cloudflare Worker Secret `TRIPO_API_KEY` にのみ保存します。

## 必要なもの

- CloudflareアカウントとWorkers AIが利用できる環境
- Tripo APIキー（アカウント所有者・保護者の許可を得て用意）
- Node.js 20.0.0以降（開発・デプロイ時）

## 初期設定

```bash
npm install
npx wrangler login
npx wrangler secret put TRIPO_API_KEY
npx wrangler secret put APP_PASSWORD
```

`APP_PASSWORD` は、この試作アプリを開くための十分に長いパスワードです。ソースコードには書かないでください。

設定後、

```bash
npm test
npm run dev
```

でテストとローカル起動を行い、問題がなければ

```bash
npm run deploy
```

でCloudflare Workerへデプロイします。`wrangler.toml` にはWorkers AI binding `AI` が設定されています。

## 主要ファイル

- `public/index.html` — iPhone向けUI、プロンプト確認、ポーリング、GLBプレビュー・保存
- `src/index.js` — Gemma 4プロンプト整理、Tripo APIの安全なサーバー側プロキシ
- `wrangler.toml` — Cloudflare Workers / Workers AI / 静的アセット設定
- `test/worker.test.js` — APIキー漏えい防止、認証、生成リクエスト等のテスト

## 技術的な制限

- 現段階の成果物はテクスチャ付きGLBです。骨格（リギング）、表情、口パク、音声、アニメーションはまだ付いていません。
- 生成モデルの解剖学的な正確さは保証されません。プロンプトを編集して再生成し、実物の3Dプレビューで確認する必要があります。
- H3.5は高精細モデルを優先しています。スマホでの描画負荷が高いモデルが生成される可能性があります。次段階でリトポロジーと自動リギングを追加する想定です。
- iPhoneでプレビューするにはインターネット接続が必要です。保存したGLBは対応ビューアでオフライン閲覧できます。

## 公開前のセキュリティ制限

- 現在のアクセス制御は試作用の共有パスワードです。個人別アカウント、生成回数のレート制限、利用者ごとのクレジット上限、監査ログは未実装です。公開URLで不特定多数へ提供しないでください。
- APIキーはWorker Secretに保管します。チャットやソースコードへ貼り付けないでください。公開前にCloudflare側のアクセス制限・利用上限を設定し、個人別認証へ置き換える必要があります。

## API仕様

- Text-to-3D: `POST https://openapi.tripo3d.ai/v3/generation/text-to-model`
- Task query: `GET https://openapi.tripo3d.ai/v3/tasks/{task_id}`
- Model download: Tripoのタスク出力 `model_url` をWorkerが取得し、同一オリジンで配信
- Model: `v3.5-20261108`
