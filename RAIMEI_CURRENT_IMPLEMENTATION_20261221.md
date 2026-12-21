# ライメイ現行実装ステータス（2026-12-21）

> この文書を、過去の作業メモより優先する現行方針・実装状況として扱う。これは開発ブランチ上の状態であり、本番デプロイ済みを意味しない。

## 現在の確定方針
- AIの標準モデルは Cloudflare Workers AI `@cf/google/gemma-4-26b-a4b-it`。問題が具体的に発生するまではモデル比較を再開しない。
- Light / Oto は当面同じモデルを使い、サーバー側の役割プロンプトとルーティングで区別する。
- Firebaseは既存プロジェクト `light-65413` を維持する。新規Firebaseプロジェクト作成・旧プロジェクトの変更・データ移行は現在のタスクではない。
- ただし、現在の開発ブランチのFirebaseスキーマは新規プロジェクト向けのままなので、既存 `light-65413` の実Firestore構造/Rulesと照合して互換性を解決するまでは接続・デプロイしない。
- フロントはHTML/CSS/Vanilla JS。Reactを導入しない。スマートフォン、特にiPhoneを優先。
- アバター制作は独立工程。本体開発を止めず、完成素材ができたら受け入れ確認・軽量化・組み込み・iPhone検証を行う。
- 短い空き時間でも成果を積めるよう、5分/10分/20〜30分の小タスクに分割し、毎回ログと再開位置を残す。
- 初回配布目標は2027年2月中旬。実データの外部AI送信は、プロバイダー条件・学校承認・プライバシー/データ保持・安全対策を確認するまで行わず、開発中は合成データを用いる。

## 今回の実装（PR #4 / Draft）
Branch: `raimei/app-rebuild-2026-12-14`  
Current HEAD: `567a6778749ed338694cb809448756094970ffb0`  
PR: https://github.com/yakyouoranami723-cmd/light-only/pull/4

### Gateway
- Firebase ID token検証。
- CORS allowlist、payload/ID検査。
- Firestore上でclub memberのactive状態、本人所有conversation、active状態、最新user messageを検証。
- UID由来の本人会話履歴をサーバー側から取得。クライアントが任意のsystem promptや履歴を差し替えない。
- Gemma 4のmodel IDをサーバー固定。
- Light/Otoのpersona promptをサーバー側で組み立てる。PA/音響/機材キーワードでOtoへ自動振り分け、Oto固定も可能。
- Workers AIへ `store:false`、非ストリーミング、最大600 completion tokensで初期要求。
- 返信IDを決定的にし、リトライによる重複保存・重複推論を抑止。
- Firebase Rulesでクライアント書き込み不可のassistant返信を、Workerのサーバー資格情報で保存するコードを実装。
- 推論前後のmember/conversation状態再検証。
- UID単位のRate Limiting bindingが無い/障害の場合はfail-closed。通常のCloudflare Rate Limitingは厳密な全世界共通費用上限として扱わない。
- `AI_ENABLED` は明示的な `"true"` が無い限り無効。

### Frontend
- Firebase ID tokenでGatewayへ接続するclient moduleを追加。
- クライアントからはconversation ID、message ID、personaだけを送り、ユーザー本文はFirestoreからGatewayが本人認証付きで読む。
- 送信本文はまず本人の会話履歴へ保存。Gateway失敗時には再試行できるようにし、ページ再読み込み後も最後のuser messageから再開できる。
- アカウント切替/ログアウト時に未完了AI返信状態を破棄。
- Gateway URLは空のplaceholderのまま。実Gateway URLはまだ設定していない。
- PWA shell cacheへ追加モジュールを登録。

## 自動検証結果
- App: **74/74 tests pass**、syntax check pass（GitHub Actions run 50793680603）。この後に追加したコミットはデプロイ手順の注意書き/進捗文書のみで、Appのソースコードは変更していない。
- Gateway: **27/27 tests pass**、syntax check pass（run 50793582946）。
- Firestore Rules Emulator: **39/39 tests pass**（run 50793587577）。
- いずれもモック/Emulatorでの検証。実Cloudflare AI推論・実Firebaseプロジェクト接続・iPhone実機からの往復を証明するものではない。

## 現在の重大な未解決点
1. 実際にユーザーが開いているライメイの公開URLが未確認。正本repo/branch/Pages sourceを断定できない。
2. 現行 branchの `firebase-config.js` は未設定で、`light-65413` を除外している。
3. `fresh-firebase/` のRulesは `clubs/{clubId}/members/{uid}` と `users/{uid}/conversations/{conversationId}` を前提とし、既存 `light-65413` のRules/schemaとは未照合。
4. Cloudflare Workerは未デプロイ。AI binding、Firebase project/club variables、rate limiter、管理者が保管するサービス資格情報も未設定。
5. 実モデル接続、実ユーザーの権限境界、iPhoneでの会話、障害/費用監視は未検証。
6. プロバイダー利用条件、未成年ユーザーへの適用、データ処理/保持、学校承認の実運用確認は未完了。

## 絶対に未実施のまま保つ操作
- Draft PR #4をmainへマージしない。
- 現在のGitHub Pages公開先を変更しない。
- 既存 `light-65413` のRules/データを上書き・削除・移行しない。
- `AI_ENABLED=true` にしない。
- 実部員のメッセージ/個人情報を外部AIへ送らない。
- サービスアカウント秘密鍵をGitHub、フロントエンド、Firestoreに置かない。

## 次の再開点
最初に実公開URLを確認する。URLだけでよく、ログイン情報・APIキー・秘密鍵は共有しない。そこからGitHub Pagesの配信元、commit、Firebase projectを照合する。
その後、既存 `light-65413` の実schemaとcurrent branchのrepository/rulesをread-onlyで調べ、破壊的変更なしに適合させる方針を立てる。Project IDが一致しない状態でWorkerやRulesをデプロイしない。
