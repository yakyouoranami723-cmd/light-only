# AVATAR EGG FORGE — 文章から3Dアバターを作る試作

ライメイ本体とは独立した試作です。日本語のキャラクター説明をGemma 4で3D生成向けに整理し、Tripo H3.5でテクスチャ付き3Dモデル（GLB）にします。

## この試作でできること

1. 日本語でキャラクターの形状・四肢数・色・特徴を記述
2. Cloudflare Workers AI の Gemma 4 26B A4B IT が造形指定を保って英語プロンプトに整理
3. Tripo H3.5 Text-to-3D API で3Dモデルを生成
4. iPhone Safari上でGLBを回転・拡大してプレビュー
5. GLBを端末へ保存

Gemma 4のAI bindingがない環境では、入力文を残す基本プロンプトへフォールバックします。

## 重要：費用とデータ

- Tripo公式の日本語API価格表示では、H3.5 Text-to-3Dは標準テクスチャ込みで **¥2.80/回** です。再生成も都度課金されます。価格・クレジット体系は変更される可能性があります。
- Gemma 4による文章整理はCloudflare Workers AIを使用します。こちらもCloudflare側の利用枠・課金条件に従います。
- Tripo APIの利用・課金設定は、アカウント所有者・保護者の許可を得た環境で行ってください。この試作は自動課金・自動チャージを行いません。
- 入力したキャラクター説明はGemma 4によるプロンプト整理時にCloudflareへ、最終プロンプトはTripoの3D生成サービスへ送信されます。個人情報や他人の会話内容を入れないでください。
- Tripoの生成ファイルはサーバー側の保持期間後に削除されます。完成後すぐにGLBを保存してください。
- Tripo APIキーはブラウザへ渡しません。Cloudflare Worker Secretとして保存します。

## 公開方法（GitHub Actions）

この試作には、専用ブランチからCloudflare Workerへ手動デプロイするGitHub Actionsワークフローがあります。

**注意：** ワークフローは最初にデフォルトブランチへ取り込まれている必要があります。取り込んだ後も、デプロイ対象として選べるのは `prototype/avatar-egg-forge-v0.1` ブランチだけです。ライメイ本体のmainにこの試作アプリを組み込むことはありません。

### 必要なGitHub Actions Secrets

リポジトリの Settings → Secrets and variables → Actions → New repository secret に、以下4つを登録します。

| Secret名 | 内容 |
|---|---|
| `CLOUDFLARE_API_TOKEN` | 対象CloudflareアカウントのWorkerデプロイ権限を持つAPI Token |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare Account ID |
| `APP_PASSWORD` | 試作アプリに入るための十分に長い共有パスワード |
| `TRIPO_API_KEY` | Tripo APIキー（アカウント所有者・保護者の許可を得て設定） |

**APIキーやパスワードをチャット、ソースコード、README、通常のコミットへ貼り付けないでください。** GitHub Actions Secretsに登録した値はワークフローから暗号化シークレットとしてCloudflare Worker Secretへ渡します。

### デプロイ手順

1. この試作の変更をデフォルトブランチへ取り込む。
2. 上記4つのSecretsをGitHubに登録する。
3. GitHubの Actions タブを開き、`Deploy Avatar Egg Forge` を選ぶ。
4. `Run workflow` でブランチ `prototype/avatar-egg-forge-v0.1` を選んで実行する。
5. 成功後、ワークフロー実行ページのSummaryに表示されるURLをSafariで開く。

デプロイ処理はテストを実行してから行います。Secretsが不足している場合はデプロイを開始せず、足りないSecret名だけをエラー表示します。

### ローカル開発（任意）

開発PCで試す場合はNode.js 20以降を使います。iPhoneで利用するためにChromebook上でアプリを実行し続ける必要はありません。

```bash
npm install
npm test
npm run dev
```

Cloudflare Workerへ直接デプロイする場合は、WranglerログインとWorker Secret設定が別途必要です。

## 主要ファイル

- `public/index.html` — iPhone向けUI、プロンプト確認、ポーリング、GLBプレビュー・保存
- `src/index.js` — Gemma 4プロンプト整理、Tripo APIのサーバー側プロキシ
- `wrangler.toml` — Cloudflare Workers / Workers AI / 静的アセット設定
- `test/worker.test.js` — 認証、プロンプト変換、APIリクエスト等のテスト
- `.github/workflows/deploy-avatar-egg-forge.yml` — GitHub Actionsからの手動デプロイ

## 技術的な制限

- 現段階の成果物はテクスチャ付きGLBです。骨格（リギング）、表情、口パク、音声、アニメーションはまだ付いていません。
- 生成モデルの解剖学的な正確さは保証されません。プロンプトを確認・編集して再生成し、3Dプレビューで確認する必要があります。
- H3.5は高精細モデルを優先しています。スマホでの描画負荷が高いモデルが生成される可能性があります。将来、リトポロジーと自動リギングを追加する想定です。
- iPhoneでプレビューするにはインターネット接続が必要です。保存したGLBは対応ビューアでオフライン閲覧できます。
- 現在のアクセス制御は試作用の共有パスワードです。個人別アカウント、生成回数のレート制限、利用者ごとのクレジット上限、監査ログは未実装です。不特定多数へ公開しないでください。

## API仕様

- Text-to-3D: `POST https://openapi.tripo3d.ai/v3/generation/text-to-model`
- Task query: `GET https://openapi.tripo3d.ai/v3/tasks/{task_id}`
- Model download: Tripoのタスク出力 `model_url` をWorkerが取得し、同一オリジンで配信
- Geometry model: `v3.5-20261108`
