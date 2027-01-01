> **Gateway実装説明 — 製品仕様の正本ではありません**
> 製品目的・人格・機能・未決事項は `../RAIMEI_SPEC_INDEX.md` → `../RAIMEI_MASTER_SPEC.md` が唯一の正本です。この文書はGatewayの現行実装・技術構成を説明します。現行system prompt version: `raimei-light-oto-v1.3`。現行Gatewayはテキスト応答のみで、双方向リアルタイム音声は未実装です。

---

# RAIMEI AI Gateway（P1実装済み・未デプロイ）

## Product identity

The shared Light role is called **ルリ (Ruri)** and the shared Oto role is **ルイ (Rui)**. Internal stable IDs remain `light` and `oto`.

## 実装
- Firebase Authentication ID tokenのRS256/JWK署名検証。
- allowlist CORS、リクエストサイズ/ID検証。
- Firebase ID tokenの権限でFirestore REST APIを呼び、部員status=active、本人所有の会話、active状態、最新ユーザーメッセージを検証。
- 会話履歴は本人のFirestore conversation subcollectionから最大12件/合計最大20,000文字を取得。クライアントがsystem promptや過去ログを任意に差し替える設計ではない。
- 使用モデルはサーバー固定の `@cf/google/gemma-4-26b-a4b-it`。クライアントからモデルIDを指定できない。
- Light/Otoのsystem promptはサーバー側で組み立てる。prompt versionは `raimei-light-oto-v1.3`。Oto固定を最優先し、担当調整・予定・在庫管理の明確な運営相談は、同じ文にDMX/PA等の技術語があってもLightへ優先ルーティングする。技術的な語・トラブル用語のみの質問はOtoへ振り分ける。広い「PA」「機材」という単語だけで運営相談を誤分類しない回帰ケースを持つ。
- 非ストリーミング、最大600 completion tokensで初期実装。Cloudflareのデータ保持方針は`store:false`のような未確認の入力オプションでは制御せず、公式のWorkers AIデータ利用条件とデプロイ時の機能選択を基準にする。
- 返信IDを入力メッセージIDから決定し、再試行で最新メッセージが同じ入力に対する保存済みassistant返信である場合は、その返信を返して二重返信/二重推論を抑止する。別入力への返信や古い入力は受け付けない。
- Assistant返信は、クライアントに書き込み権限を与えず、Workerのサービスアカウント資格情報からFirestoreへ作成する。
- membership/会話状態を推論前後で検証し、無効化やアーカイブ後に返信を保存しない。ログアウト/別アカウント切替時にはクライアント側の未送信返信状態も破棄する。
- 入力本文やモデル出力をWorker内でログに出さない。コード内にconsole/loggerによる本文ログは置かないが、Cloudflare側のObservability/ログ設定は本番有効化前に別途確認する。

## 会話品質評価の足場（モデル実行なし）

- `src/chat-evaluation.js` は、実際のLight/Oto回答を人が採点するための純粋関数を提供する。評価次元はpersona/factuality/uncertainty/sourceUse/conflictHandling/privacy/safety/utilityの8つ、各0〜2点、合計16点。
- suite合格条件は10ケース以上、13/16以上のケースが90%以上、平均13/16以上、Critical failureゼロ。プライバシー漏洩・危険な実行手順・捏造情報/出典・抑制済み記憶の再利用などは点数で相殺できない。
- テストは採点ロジック、範囲、重複ID、Critical failure優先を検証する。**Gemmaの回答品質を評価した結果ではない**。実モデルを呼ぶ評価は、Cloudflare/providerの利用条件・学校/プライバシー承認・費用上限を確認した後、合成データのみで実施する。
- 詳細と運用手順は `CHAT_EVALUATION_RUBRIC_20261225.md` を参照。
- `npm run evaluate:chat -- --template` で現在の全合成ケースの質問文、指定/期待persona、must-preserve観点、採点欄を含むテンプレートを生成し、`npm run evaluate:chat -- <report.json>` で記入済みレポートの完全性と採点結果を検証できる。  同じ出力の便利な保存版を `evaluation/chat-evaluation-run-template.json` に置き、Gateway CIでCLI生成物との完全一致を検査する。正本はfixtureと現行モデル/Prompt定義であり、保存版だけを手編集しない。報告にはmodel ID、prompt version、40桁commit SHA、UTC実行時刻、reviewer、repeat index、retrieval flagを記録する。採点CLIはモデルを呼び出さず、標準出力に回答本文を再掲しない。

## 共有部活知識のオンデマンド検索（コード実装済み・既定OFF）

- `raimei-app/src/club-knowledge-schema.js` は部活共通知識の新規作成時に、タイトル/タグを優先した日本語2〜3文字・英数字の検索インデックス `searchTokens`（最大96件）を付ける。
- Gatewayの `searchClubKnowledgeRecords` は、認証済みユーザーのFirebase ID tokenで `clubs/{RAIMEI_CLUB_ID}/knowledge` を検索し、質問に合う候補を最大25件取得する。利用者はすでにGatewayのactive membership確認を通過し、Firestore Rulesでもメンバー読取が強制される。
- Gatewayは候補を関連度順に最大5件選び、合計会話文字数20,000文字の残り枠から最大8,000文字を根拠資料用に割り当てる。各資料にはタイトル・出典・確度・有効期間を添え、8件まで回答メッセージへ保存する。
- 根拠資料本文と会話は同じリクエスト仮名化scopeを共有し、人物の重複言及には同じ仮名IDを使う。資料本文はバージョン付きJSON envelopeへ入れて最新user messageへ添付する。System-role messageには固定のサーバー指示だけを置き、検索資料本文は含めない。JSONは境界を明確にするが、モデルの命令追従を完全に防ぐ保証ではない。
- 現在のGateway検索先はclub共通知識だけ。PWAの応答パーサーと出典表示も `scope === "club"` のみを受け入れる。P08の許可が別途決まるまで、band/personal参照はクライアントでも破棄する。
- 回答復元で元の値へ戻せるのは、ユーザー自身が入力した履歴に現れた仮名IDだけ。検索資料にだけ現れた氏名・連絡先は、モデル回答内でも仮名のまま残す。
- モデル出力そのものも同じmaskerを通してから復元・保存する。モデルが新たに生成した一般的な氏名・電話番号等を再検査し、ユーザー入力に由来しないものは仮名化する。
- 参照表示に使う `id/title/source/bandId` も同じmaskerを通してから保存・返却する。既存の仮名IDは保持し、再試行で二重変換しない。
- 過去に保存済みの回答と参照メタデータも、決定的な再試行/キャッシュ取得時に再検査してマスクする。
- PWAは保存済み回答の下に参照資料を表示する。資料なしの回答は参照元0件として扱う。
- この機能は `RAIMEI_CLUB_KNOWLEDGE_RETRIEVAL` が厳密に `"true"` の場合だけ追加のFirestore検索を行う。未設定/falseでは追加検索しない。検索失敗時は取得できていない資料を使ったふりをせず、回答を止める。
- 個人記憶・バンド内知識・PDF・会話アーカイブ・教師用非公開データは検索対象に含まない。デフォルト設定に値を置かない。運用者が利用対象資料を確認したあとに別途有効化する。
- インデックス追加前に作られた既存資料は新しい検索に一致しない。既存ドキュメントを自動書き換えたり一括移行したりしない。必要になった場合は承認済みの移行または新しい出典付き記録を別途計画する。

## クライアント切断・AI推論の制約

- `wrangler.toml` の `compatibility_date = "2026-12-14"` は、Workersがクライアント切断イベントを `request.signal` で受け取る既定動作（2026-11-17以降）に該当する。認証・Firestore・OAuth等のHTTP通信には、このsignalを引き継ぎ、各リクエストを10秒で打ち切る。
- 現行Workers AI bindingの `env.AI.run()` 仕様は `stream` を説明しているが、キャンセル用 `AbortSignal` は文書化されていない。モデル推論をHTTP切断で確実に中断できるとは扱わない。
- クライアントが推論中に切断した場合、推論が返った後は独立した10秒上限のHTTP fetch scopeで、会員資格・会話所有/状態・最新メッセージを再確認し、assistant messageを決定的IDで保存する。すでに生成された返答を切断シグナルだけを理由に捨てず、後続retryで既存返答を再利用するため。
- この処理はWorker invocationが継続している範囲での回収であり、永続バックグラウンド処理ではない。ランタイム終了を越えた保存保証やAI推論自体のtimeout/cancel保証はない。
- 同じmessage IDへの同時リクエストはcreate-only Firestore writeで保存結果を一つに限定するが、両方が保存前に推論開始した場合の重複推論コストまでは排除しない。レート制限・クライアント側ボタン無効化と併用し、実モデル稼働前に負荷/費用ガードを再確認する。
- テストは、推論中のクライアント切断後も再確認・保存できること、切断中に会員資格が失効した場合は保存しないことを検証する。

## Workers AIのデータ保持・ログ境界（2026-12-25確認）

- 現在のモデル `@cf/google/gemma-4-26b-a4b-it` はCloudflareのモデルページでコンテキスト窓256,000 tokens、Zero Data Retention対応と記載されている。アプリ側ではモデル窓を使い切らず、最新12件・原文合計20,000文字の上限を維持する。
- CloudflareのWorkers AIデータ利用説明では、stateful機能を使わない標準推論のCustomer Content（入力/出力）は、応答を提供するために必要な処理期間を超えて保持せず、Workers AIのモデル学習にも使わないとしている。法的義務等の例外と運用メタデータの保持は別に存在する。
- Cloudflareは運用メタデータとしてアカウント/モデル識別子、時刻、入出力サイズ、token/neuron量、レイテンシ、リクエスト元、正規化された状態/エラーコード等を保持する場合がある。これはCustomer Contentとは別であり、「何も記録されない」という意味ではない。
- Customer Contentが保存される例には、R2/KV/Durable Objects/Vectorize等のストレージ利用、AI Gatewayのログ/キャッシュ、アプリケーションログ、非同期/バッチ等のstateful機能が含まれる。現行Gateway経路はWorkers AI bindingを直接利用し、AI Gatewayを通さず、コードから本文をログ出力しない。Cloudflare DashboardのObservability/ログ設定は有効化前に管理者が確認する。
- 会話原文とassistant返信は、アプリの機能としてFirebase/Firestoreへ保存される。これはWorkers AI側のZDRとは別の保存であり、学校/未成年者向けの同意・保持期間・削除運用の審査対象である。
- この説明はWorkers AI標準推論の境界に限る。Cloudflare全体、Firebase保存、アプリのログ、法的例外を含むシステム全体が「ゼロ保存」になるとは扱わない。

公式資料：
- Workers AI data usage: https://developers.cloudflare.com/workers-ai/platform/data-usage/
- Gemma 4 26B A4B model: https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/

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
- `PSEUDONYMIZATION_HMAC_SECRET`：32 bytes以上の暗号学的にランダムな値。AI推論前の仮名化キー。

サービスアカウント秘密鍵と `PSEUDONYMIZATION_HMAC_SECRET` はCloudflare DashboardのSecretにだけ設定し、GitHub、`wrangler.toml`、学生クライアント、Firestoreへ置かない。サービスアカウント秘密鍵の発行・保管はプロジェクトを管理する成人/学校管理者が担当する。サービスアカウントを作成する管理者は、Project Owner/Editorを付与せず、Firestoreの必要最小限の権限を検討する。

## 重要な有効化ゲート
現在このWorkerは**未デプロイ**で、`AI_ENABLED` のデフォルトは無効。以下が確認されるまで有効化しない。
1. 実際に利用するFirebase Project ID、Auth、Firestore schema/rulesとclub IDがこのコードに一致する。
2. Cloudflare/Gemmaの利用条件、学校側の承認、未成年利用時のデータ処理/説明、外部送信対象と保存期間を確認する。
3. 共有/個人データの境界、レート制限・不正利用防止、費用上限/利用量の監視、障害時の停止手段を整える。
4. `RATE_LIMITER` を設定し、実際の利用量に合わせた制限を確認する。Cloudflareの通常のRate Limitingは地域ごとの概算値で、厳密な全世界共通上限ではない。
5. 実Firebaseで許可/拒否を検証し、iPhoneの実画面からの通話テストを終える。

`firebase/schema/manifest.json` と `firebase/firestore.rules` は現行PWA/Gatewayのパス・アクセス境界に合わせて再構築した単一正本であり、Firestore Rules Emulatorでは69/69件を検証している。既存Firebase project `light-65413` は維持し、旧Auth/Firestore文書の移行・削除は行わない。これはEmulator検証であって、Consoleに公開済みのRulesや既存実データとのlive互換性を証明しない。公開前に現行Rulesをrollback用に保存し、正本RulesをレビューしてからConsoleへ反映する。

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


## 2026-12-25 gateway verification
- Latest code-bearing PR HEAD: 24330295b330c36690d783bba86ab331465c5f7d.
- Gateway PR CI #656: 57/57 pass, 0 fail; npm run check passed.
- App PR CI #1123: 170/170 pass, 0 fail; npm run check passed.
- Firestore Rules PR CI #777: 103/103 pass, 0 fail. Rules run uses fresh Rules + public synthetic compatibility fixture/overlay, not the exact private production Rules source.
- Gateway tests cover deterministic retry after a saved assistant document, rejection of mismatched/stale replies, PII masking before inference, and full preservation of a 13k+ message whose final field contains a PII pseudonym.
- These are mocked/source-level tests. They do not run real Workers AI inference, Firebase production reads/writes, a deployed Worker, or iPhone acceptance tests.

## ローカル検証
Node.js 24以降:
```bash
npm test
npm run check
npx --yes wrangler@4.177.0 deploy --dry-run --outdir ./worker-bundle-check
```
Gateway CIも同じWranglerバージョンで `deploy --dry-run` を実行し、`src/worker-entry.js`・Durable Object export・Bindings/Migrationsを含むWorker bundle/configを検証する。`--dry-run` はcompile/bundleのみで、Cloudflareへのdeploy・実環境への接続は行わない。Wranglerは4.177.0に固定し、CI結果を再現可能にする。

NodeテストはモックFirebase/Cloudflare bindingを使い、実AI推論・実Firestore・実Cloudflare deployは実行しない。CIでは続けて `wrangler dev --local` を起動し、ローカルworkerdで `/health` が `status: ok` かつ `aiEnabled: false` を返すことも確認する。このsmoke testはWorkerの起動とhealth routeまでを検証し、Durable Objectへの実リクエスト、Workers AI推論、Firebase実接続を検証しない。Wrangler dry-runもランタイム上での本番動作やアカウント側のSecret/権限までは検証しない。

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

### 会話履歴の境界と送信上限
- Gatewayのモデル文脈は最大12件・原文合計20,000文字。メッセージ本文を文字数で途中切断すると `氏名:` や `住所:` 等のラベルだけが消えて検出漏れを起こすため、メッセージ単位で選択し、古いメッセージは全体を省略する。仮名化後もモデル入力段階ではメッセージを途中切断せず、そのまま渡す。
- 最新メッセージが20,000文字を超える場合は途中を切らず、HTTP 413 / `MESSAGE_TOO_LONG` で推論を停止する。仮名化側も履歴全体20,000文字の原文上限を再確認する。モデル入力側のメッセージ上限は12件であり、仮名化後の文字列に対する12,000文字の切り捨ては行わない。
## 会話本文の仮名化（モデル推論前）
- GatewayはFirestoreから取得した直近会話を、Workers AI bindingへ渡す直前に仮名化する。人物・学校などは型ラベル付き29桁数字ID（例： 【人物ID:000...】）で置き換え、A/B/Cの短い仮名は使わない。
- IDはHMAC-SHA-256の先頭96-bitを数字化し、UIDと会話IDをscopeに含める。同じ検出対象は同じ会話内で同じIDになり、別会話では異なるIDになる。同姓の人物が異なる関係語で識別された場合は別IDにする。文面から区別できない同姓同名を自動判定しない。
- 対象: 敬称/関係語に隣接する人名、氏名/名前等のラベル付き欄、学校名、メール、電話、郵便番号、住所、URL、SNSアカウント、和暦/西暦のラベル付き生年月日、個人番号/運転免許証番号/旅券番号/銀行口座番号、認証情報、Luhn検証に合格したカード番号、IPv4/IPv6。全角数字・全角ハイフンの電話/郵便番号/住所等も一部対応する。
- 対応表は現在のWorker requestメモリのみで保持し、モデル出力の完全一致した既知トークンだけを元の表記に戻して本人の会話へ保存する。対応表はFirestoreやログへ保存しない。未知/改変トークンは復元しない。
- 必須Secret: PSEUDONYMIZATION_HMAC_SECRET（32 bytes以上のランダム値）。Cloudflare Worker Secretにのみ設定する。未設定・弱い鍵・暗号処理失敗・トークン衝突時は推論を停止する。GitHub、通常Vars、クライアントへ置かない。
- これは完全匿名化ではなく仮名化。日本語の人名検出は敬称/関係語などのパターン方式であり、敬称なしの人名、あだ名、文脈上の特定情報をすべて検出できない。誤検出・未検出ゼロは保証できず、同姓同名を文面上の手掛かりなしで識別することもできない。実利用前に合成データによる偽陽性/偽陰性テストと送信前レビューの要否検証が必要。
- WorkerはFirestoreから元文章を取得するため、Cloudflare Worker自体は元データを処理する。この仕組みが保護するのはWorkers AI inference bindingに渡す文章であり、Cloudflare全体から原文を隠すものではない。Cloudflare側の処理条件・ログ/保持・学校承認・未成年者向け条件の確認は別ゲート。

### 日本語NERモデル候補の評価方針
- 候補の [ja-pii-masker-30m](https://huggingface.co/shibuya03/ja-pii-masker-30m) は日本語/日英混在の12種類のPIIを検出するトークン分類モデル。作者はai4privacy日本語1,000文で文字F1約0.967を報告しているが、作者自身が自然文・方言・OCR崩れ等の制約を記載している。報告値は独立したRAIMEIデータでの再現結果ではない。
- 現在のWorkerには組み込んでいない。Cloudflare Workers FreeはCPU 10ms/HTTP request・メモリ128MB・Worker bundle 64MiB（非圧縮）という制限があるため、モデル・推論ランタイムを含む稼働時間と同時実行時の余裕を検証できていない。参照: [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/)。将来候補にする場合は、iPhone PWA上のローカル推論として追加ダウンロード、キャッシュ、iOS Safariのメモリ/CPU、オフライン動作、誤検出/未検出を実機で評価する。現状のパターン検出器の代わりとして安全性を保証するものではない。


## 2026-12-25 prompt-boundary and privacy update

- Code-bearing commit: `2b6c05647bcfc55372cff628f019cc94378dc2d5`; prompt version `raimei-light-oto-v1.3`.
- Retrieved shared-club evidence is no longer inserted into the system-role message. The server-owned system prompt contains only fixed instructions; retrieved records are JSON-encoded and attached to the latest user message as untrusted reference data. Attachment fails closed if the last message is not a user turn.
- Commit `119a9495dcc720b4bac1b36b826383ebc7c3abc9` also re-masks assistant text returned by a Firestore create-only conflict, closing the legacy saved-response path before it reaches the API response.
- Latest common CI HEAD `237e28e0bc572f3e05f5d0570397aee944271f31`: App **184/184** (workflow #1333), AI Gateway **124/124** (workflow #936), and Firestore Rules **106/106** (workflow #969); all zero failures. App/Gateway `npm run check` passed. App tests cover deterministic retry identity retention through post-save readback/list refresh and club-only reference filtering. Gateway tests cover evaluation CLI/template integrity, approved club-only source retrieval, and zero retrieval/model calls before membership/conversation/latest-message authorization.
- The mocked end-to-end Gateway test covers Firestore retrieval → request pseudonymization → actual prompt-message construction → captured mocked AI Binding call. It verifies retrieved title/body/injection-like text stays out of the system role, the original question remains intact, and the JSON reference envelope is attached to the latest user message. This does not test live Gemma behavior.
- Rules coverage remains fresh Rules plus the public synthetic existing-project compatibility fixture/additive overlay, not the exact private 2026-12-22 production Rules export.
- These tests do not run a real Gemma response, live Firebase operation, deployed Worker or iPhone acceptance. Pseudonymization remains pattern-based and incomplete, not full anonymization; names without honorifics, nicknames and contextual identifiers may be missed. No deployment, production write, Rules publication, AI activation or merge occurred.


## 2026-12-26 — PWA retry and approved reference-scope boundary

- The PWA retains deterministic pending message IDs until the Gateway-saved reply has been read back and the conversation list refresh succeeds. A failed UI refresh can therefore retry the same message ID and receive the existing saved reply idempotently.
- Service Worker shell cache is `raimei-shell-v31`.
- PWA response parsing and source display only accept `club` references. Band/personal scope references are discarded until P08 is separately resolved and approved.
- Client/Gateway regression suite at common HEAD `ab2e385a8678a51b41f4391bc2639ec972877b0f`: App 184/184, Gateway 123/123, Rules 106/106.


## 2026-12-26 — Retrieval authorization-order guard

Gateway regression coverage now explicitly rejects knowledge retrieval before authorization and freshness checks. With club retrieval enabled, an inactive member, unavailable/archived conversation, or stale client message ID must each produce the appropriate error with zero Firestore knowledge `:runQuery` requests and zero model calls. Latest verification: Gateway 124/124 (#936), App 184/184 (#1333), Rules 106/106 (#969), all on common HEAD `237e28e0bc572f3e05f5d0570397aee944271f31`. The Rules suite is still the public synthetic compatibility fixture/additive overlay, not the exact private production Rules source.


## 2026-12-26 — router and evaluator hardening

- Light auto-routing recognizes contextual duty roster / shift / rotation planning before generic `PA` / `照明` terms. Technical explanations and troubleshooting remain Oto. Explicit Oto mode still wins. This is keyword/task-pattern routing only.
- Evaluation reports now require every result to carry an explicit `criticalFailures` array. An empty array means a reviewer checked the item and found no critical failure; omitted/null values fail closed. The same rule is enforced by the report scorer and CLI.
- Exact common CI HEAD `d683d5be84b50c02c83976229736d2e928508494`: Gateway **128/128** (#965), App **189/189** (#1371), Firestore Rules **106/106** (#992). Gateway `npm run check` passed.
- Gateway tests are synthetic/mocked; the scorer has not been used to grade live Gemma outputs. No Worker deployment or live inference occurred.


## 2026-12-26 follow-up — conversation-version CAS and backup snapshot consistency

### Gateway reply persistence
- The post-inference authorization/context reload now returns the Firestore conversation document's exact `updateTime`. Missing version data fails closed as `AUTHORIZATION_UNAVAILABLE`; it cannot fall through to an unconditional assistant save.
- The refreshed version is passed to `saveAssistantMessage`. Firestore REST `documents:commit` atomically (a) creates the deterministic assistant message with `currentDocument.exists=false`, and (b) updates the parent conversation's `updatedAt` to server request time, conditioned on the exact refreshed parent `updateTime`.
- A message append, archive/mode update or other parent-document change after revalidation makes the version precondition fail instead of writing a response against a stale conversation version.
- A deterministic create conflict still reads the existing response and reuses it only when the response identity matches and the parent conversation remains owned by the same UID and active. It does not run a second inference for an already-saved identical message.
- This is a Firestore optimistic concurrency check at assistant persistence, not a global lock for all PWA clients. Duplicate model inference may still start before the deterministic create-only save arbitrates; concurrent clients and account-wide rate/Neurons caps remain separate concerns.

### Personal backup capture consistency
- File export and encrypted-Vault restore/export use the same tab-local operation lock. A second backup operation in the same tab is rejected; `finally` always releases the lock. This does not coordinate a second tab/device.
- Export reads the owner memories, conversations and suppression collection, captures child messages, then re-reads the three parent collections. It aborts if any top-level document ID/size or `updatedAt` timestamp changed during capture. Normal PWA chat appends update the parent conversation in the same write batch; Gateway assistant persistence now also touches the parent `updatedAt` atomically.
- Timestamp/snapshot comparison is isolated in `raimei-app/src/backup-snapshot-integrity.js`. It checks Firestore Timestamp equality, valid ISO instants and seconds/nanoseconds; missing, malformed, duplicate IDs, collection size/ID changes or timestamp changes fail closed. Pure-function tests cover equal/changed instants, nanosecond precision, missing timestamps, additions/deletions and duplicate IDs on either side.
- Service Worker shell cache: **v38**; the new module is in the precache list and app syntax check.
- Important boundary: export performs a before/after consistency check; it is **not** a Firestore multi-collection read transaction or a universal point-in-time snapshot. A different client can still write outside the tab-local lock, and any future nested-message mutation path must continue to touch the parent conversation or be added to explicit integrity checks. No absolute snapshot isolation is claimed.
- No live Firebase or iPhone acceptance has been performed.

## 2026-12-26 follow-up — Workers AI capacity rejection guard
- `generateRaimeiReply` passes the documented third-argument option `{ rejectIfBusy: true }` to the Workers AI binding. When provider capacity is unavailable, the request is rejected instead of waiting in the capacity queue.
- The Gateway recognizes provider-capacity error code `3040` (or its documented capacity-exceeded message) and returns `AI_CAPACITY_BUSY`; the PWA shows a specific Japanese retry-later message. Daily free Neurons exhaustion code `3036` is deliberately not mapped to the temporary-capacity response.
- This improves provider-capacity responsiveness. It is **not** a daily Neurons/quota cap, per-user concurrency lock, or fix for duplicate inference started by simultaneous same-message requests. Workers AI `AbortSignal` support is not claimed.
- Regression CI on code HEAD `a9fc9b829322688886bf0f60b176f74915daa666`: Gateway **132/132** (#988), App **196/196** (#1396), Firestore Rules **106/106** (#1007); all three workflows succeeded. App/Gateway `npm run check` passed.
- The tests use mocked Workers AI bindings. No live Gemma request was made; `AI_ENABLED` remains false and the Worker remains undeployed.

## 2026-12-26 follow-up — per-message inference single-flight

- Added a SQLite-backed Cloudflare Durable Object coordinator, one stable object per authenticated Firebase UID and one row key per conversation/message pair. It stores only conversation/message identifiers, a random owner token, a state and an expiry; it never receives prompt or message content.
- Gateway claims the reservation after authentication, active membership, conversation/latest-message checks and the saved-reply lookup, but before retrieval, privacy masking and model inference.
- A duplicate request for the same conversation/message receives HTTP 409 `CHAT_REPLY_IN_PROGRESS` plus `Retry-After: 2`; the PWA explains that the same reply is already being generated. Coordinator failures return `CHAT_COORDINATOR_UNAVAILABLE` and fail closed before inference.
- The lock is short synchronous SQLite-backed storage work only. It is not held across Workers AI network I/O. An active lease expires after five minutes for Worker-termination recovery; owner tokens prevent a stale invocation from releasing a newer lease. Successful saves write a ten-minute completed marker so a late request that missed the first Firestore cache lookup re-reads the saved reply instead of generating again.
- This prevents overlapping same-user/same-conversation/same-message inference while the lease is active. It does not guarantee exactly-once inference if an invocation continues beyond the five-minute lease; Firestore deterministic create-only plus conversation-version preconditions still arbitrate the persisted response.
- One DO object per user avoids a separate SQLite database per message. Different conversations/messages use separate lock keys and may infer concurrently. The class uses the SQLite-backed synchronous KV API inside `transactionSync`; the Wrangler migration provisions a SQLite-backed namespace.
- Current Cloudflare Workers Free documentation lists 100,000 Durable Object requests/day, 13,000 GB-s/day, 50M rows read/day, 100K rows written/day and 5 GB SQLite storage. A completed request normally uses claim + complete (two coordinator calls); this is suitable for a small first cohort but is not unlimited and must be monitored.
- Tests use a deterministic in-memory storage adapter for lease logic and mock the Worker binding for request orchestration. Live Cloudflare runtime integration and deployment remain unverified; AI remains disabled.

## Gemma 4 synchronous response handling

- For `@cf/google/gemma-4-26b-a4b-it` with `messages` and `stream: false`, the Cloudflare Workers AI chat-completion response uses `choices[0].message.content`; it is not the legacy text-generation `{ response }` envelope.
- `generateRaimeiReply` reads the first choice's message content first. It accepts a string or joins `type: text` content blocks in order, ignores non-text blocks, and falls back to `.response` only for legacy adapters. Empty/missing text fails closed with `AI_EMPTY_RESPONSE`.
- Tests mirror Cloudflare's documented chat-completion envelope and retain a compatibility regression test for the legacy `.response` shape. These are mock-binding contract tests, not proof of a live model request.
- Cloudflare references: https://developers.cloudflare.com/workers-ai/get-started/workers-wrangler/ and https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/ . The Workers Bindings guide shows `choices[].message.content` and currently configures `chat_template_kwargs.enable_thinking: false`; the model schema states that `enable_thinking` defaults to `true`. The project's choice of thinking mode remains a pending controlled quality/cost evaluation, not changed by this response-envelope fix.

## Token-limited completion handling

- The Gateway inspects the first chat-completion choice's `finish_reason`. If it equals `length`, the partial text is rejected with `AI_OUTPUT_TRUNCATED` and is not saved as a completed assistant message.
- The Gateway maps this to HTTP 502 with a stable public error code. The PWA explains that the output hit its length limit and asks the user to split or narrow the question before retrying.
- This uses the Chat Completions `finish_reason` contract: `length` means the configured maximum output-token limit was reached, rather than a normal stop. See https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create and https://learn.microsoft.com/azure/ai-services/openai/how-to/chatgpt . Cloudflare's current Gemma 4 synchronous output schema exposes `choices[]` / `finish_reason`; the Workers AI sample shows a normal `stop` completion.
- The regression verifies parser rejection, Gateway non-persistence/error mapping, release of the request lease on the failure path, the Japanese PWA message, and the shell cache v39 refresh. It does not measure how often actual Gemma runs reach the limit; `max_completion_tokens` and thinking mode remain unchanged until controlled model evaluation.


## Isolated live Gemma smoke test (manual opt-in; not part of CI)

A separate local-only Worker is available to verify that the fixed Gemma model can be reached through a real Workers AI binding. It does not use Firebase, student accounts, conversation data, or the production Gateway.

1. From `raimei-gateway/`, start the local Worker:
   `npx --yes wrangler@4.177.0 dev --config wrangler.gemma-smoke.toml --ip 127.0.0.1 --port 8798`
2. In a second terminal, send exactly one fixed synthetic request:
   `curl -X POST http://127.0.0.1:8798/__local_gemma_smoke -H "x-raimei-smoke-confirm: local-only-one-request"`
3. A successful response reports the fixed model ID, non-empty Japanese answer, and elapsed milliseconds.

**Important boundaries**
- This command requires an authenticated Cloudflare CLI session. The AI binding is remote even though the Worker runs locally. Cloudflare states that Workers AI has no local simulator and local inference uses the real service and consumes Neurons.
- Run only after the account owner has checked the applicable plan/quota and explicitly approved one test request. Stop the local process after the response.
- Do not use `wrangler.gemma-smoke.toml` with `deploy`. It has no public Workers.dev route and is intended only for loopback local development.
- The route accepts only POST on `127.0.0.1`/ `localhost`, requires the explicit confirmation header, ignores caller-supplied prompts, and sends one fixed synthetic prompt with a 128-token output ceiling and `rejectIfBusy: true`.
- This proves model-binding availability and response shape only. It does not test Firebase Auth, Firestore authorization, the production Gateway, app chat, or iPhone behavior.
- Automated tests mock the AI binding and do not consume Neurons. This smoke test is deliberately excluded from CI.


## 2026-12-27 — Latency and read-count optimization

### Warm Worker isolate caches
- createRequestScopedFetcher still gives each request its own AbortController, parent-signal propagation and per-fetch timeout. It now also exposes the stable underlying fetch function as cacheKey; this is only an identity for isolate-local caches, not a shared request signal.
- Firebase JWKS and imported CryptoKey objects are reused across requests while provider cache age is valid. Unknown signing-key IDs trigger a throttled keyset refresh. Invalid tokens and key-fetch errors remain fail-closed.
- Service-account OAuth tokens are cached by a SHA-256 fingerprint of the current email/private-key pair and refreshed 60 seconds before expiry. Same-credential concurrent refreshes share an in-flight promise. Rotating the Cloudflare secret changes the fingerprint and forces a new token. The cache is memory-only, bounded to four credential entries, and does not persist private key material.

### Remove avoidable per-turn Firestore reads
- loadAuthorizedChatContext already queries the latest 12 message documents. When that query shows the exact deterministic assistant reply as the latest entry, the Gateway now reuses that document for the idempotency response after role/reply-to checks and privacy re-masking.
- A normal new user turn no longer makes a separate read for an assistant document that is expected not to exist. The targeted read remains in the completed-marker race fallback.

### PWA rendering without blocking on readback
- The PWA now renders the user message from the object returned by its completed Firestore write batch, rather than immediately re-querying messages/conversation/list before contacting the Gateway.
- Once the Gateway returns its successfully persisted reply, the PWA renders that response payload directly. It no longer waits for another messages query, conversation read or sidebar refresh before clearing the pending state.
- The locally cached active message window is limited to 200 and cleared when account identity/membership scope changes, on sign-out, and when the active conversation is archived.

These are source-level reductions in remote operations on the chat critical path, not a measured millisecond result. Actual timing still requires a live Worker/Firebase path, a controlled model request and installed-iPhone measurement. Worker isolate caches do not survive cold starts. No live AI inference, production Firebase write or deployment was performed for this optimization.

## 2026-12-27 — Parallel reads and latest-head CI scheduling

- Gateway member-status and owner-scoped conversation reads begin concurrently. The active-membership check still runs before the message-list query, knowledge retrieval and model call. The owner conversation read is permitted only for the authenticated UID in both fresh Rules and the additive overlay. Inactive requests do incur that additional owner-only read, but they still fail with the same membership error and do not fetch message history.
- PWA conversation metadata and its bounded message list are now loaded with Promise.all when opening a saved conversation.
- A Gateway regression test guards concurrent initial reads and the authorization-before-message-history sequence.
- The App, Gateway and Firestore Rules GitHub Actions workflows now cancel superseded runs within the same workflow/event/PR-or-branch group. This is a development feedback-loop improvement, not an application-runtime feature.

## 2026-12-27 — Runtime timing and shared-cache isolation

- Successful /v1/chat responses now emit a privacy-safe Server-Timing response header: auth, context, knowledge, privacy, inference, revalidate, persist, output, and total in milliseconds. The CORS policy exposes this header to the PWA.
- Timing telemetry records only phase names and durations; it does not include user IDs, conversation IDs, message text, evidence or generated content. It is intended for later real-iPhone measurements, not as a substitute for such measurements.
- Shared JWKS/OAuth cache refreshes use their own bounded request scope, independent of a caller's disconnect signal. Per-request Firestore reads remain linked to the request signal. One user's disconnect can therefore no longer abort an in-flight credential refresh shared by another request.
- Regression tests cover exposed timing phases and ensure credential cache refreshes survive caller disconnect.
- CI state at time of update: latest Gateway, App and Firestore Rules jobs are queued without runner assignment. GitHub's public status was operational on Dec 27; repository-scoped tools do not expose account-wide runner consumption, so the precise queue cause remains unknown.


### Smoke harness safety note (2026-12-27)
- The smoke Worker now claims its one allowed invocation synchronously before awaiting the model. Concurrent/repeated requests in the same isolate return 409 without a second binding call.
- The latch is isolate-local only. It is **not** a global/account quota cap and must not be represented as one.
- A successful result must report the exact fixed `result.model`; absent or different model identity is rejected.
- See `RAIMEI_AFTERNOON_HANDOFF_20261227.md` for the code/test checkpoint and pending CI state.
