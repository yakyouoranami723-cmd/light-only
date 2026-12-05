# ライメイ再監査要約（2026-12-05）

## GitHub
対象：yakyouoranami723-cmd/light-only
作業ブランチ：raimei/rebuild-2026-12-05
基準main HEAD：2a3d49ad1cb59ec6c18224100c19702cc7aea1ee
確認した現行学生HTML blob：66089556d2ec3a575dc93f466ab0c522599b2e15
確認した現行管理HTML blob：309386eb7fce023d60a423155f93592920bfa0e3

mainは2026-10-11がHEAD。学生画面は旧合言葉・userKey方式とFirebase AI Logic/Gemini Developer API接続、管理画面は旧管理者UI。mainのファイルは変更せず、専用ブランチを切った。

## 過去仕様との照合
2026-11-09保存版v0.1.2と2026-11-11統合仕様、2026-11-20 AI選定メモ、2026-11-22履歴監査を参照した。

UID基準の保存版v0.1.2の構造：
- light_user_profiles/{uid}
- light_registration_requests/{uid}
- light_club_members/{uid}
- light_admins/{uid}

承認時は申請更新とactive membership作成を原子的batchで実行する。今回のWorkerは同一UIDの部員文書のみをID Tokenで読み、UID・active・approvedByUid・schemaVersion=1を検証する。保存版Rulesは本人によるmembershipのgetを許可していたが、Firebase Consoleに現在適用中のRulesは未確認。

## 維持した本人決定
- Light/Otoは部員全員が共有する二人格。個人別AI個体ではない。
- Lightは準備・基礎・手順・情報整理、OtoはPA・機材・原因切分けが得意。役割は排他的でない。
- 通常自動選択、ナイトフォールでOto固定、デイブレイクで自動選択へ復帰。手動切替ボタンは追加しない。
- 個人会話・非公開相談を先生や他部員が自動閲覧できない。
- scope / privacy / role / certainty / validityは別概念。
- セットリストと先生のSheetsを正本として、ライメイから勝手に上書きしない。
- Firebase Spark・カード登録なしを優先。BlazeやCloud Storageを必須にしない。
- ゼロちの端末内LLM設計と、部全体で共有するライメイの設計を混同しない。

## 重要な不一致
現行mainの旧userKey方式とv0.1.2のUID方式はデータ境界が異なる。旧データの自動移行や一括上書きは行わない。Firebase実際のRules/Auth/App Check/旧コレクションの読み取り監査後に、移行表と権限検査を設計する必要がある。

現行mainの3D・音声・メディア画面を今回の簡易学生UIへまだ移植していない。UI完全維持は未達。現行UIの見た目を残したまま新Auth/AI接続を組み直す作業が次段階。

## 今回のコード試験
Workerは架空シナリオIDだけを受け付け、自由入力・画像・履歴・system promptの持ち込みを拒否。Firebase ID Token検証、任意App Check、同一UID membership確認、CORS、1KiB streaming body limit、モデルallowlist、暫定レート制限、SSEを実装。AI_TEST_MODEはfalse初期値。実ユーザーUIDはAI推論要求に含めない。

ローカルWorkerテスト27/27 pass。模擬RSA鍵・模擬Firestore・模擬AI応答であり、実Firebase/Cloudflareを検証していない。

未実施：Firebase実ログイン、実Rules/Emulator、App Check enforcement、Cloudflare Worker公開と実推論、実機描画・速度、学校承認。main・Firebase・Rules・Pagesの変更なし。


## 2026-12-05追加の履歴照合

11/22の本人回答Q01〜Q36を11/11統合仕様より新しい本人回答として優先し、11/20 AI選定、11/22の全75項目台帳、12/03の資料同期ルール、12/05の調査先行手順を個別に照合した。検索ログと時系列監査、75項目の個別ステータスCSVをブランチに追加。

特に以下を反映：
- 共通LLMから始め、性能差が測定できた用途だけ分離（Q01）。
- 自動人格判定はターン単位。Nightfall/Daybreak固定を優先（Q02）。
- personal / club_sharedから開始、related共有は延期。情報所有者がnon-privateを確定（Q13〜16）。
- 機材記録の現場復旧と原因調査完了は別状態（Q28）。
- 学校管理の原本保管先を使い、Google Sheetsは読み取り専用（Q29〜30）。
- バックアップはイベント後＋月次、パスワード復旧は登録メール（Q32〜33）。
- Q22〜26のバンド作成・初代マスター等は、ユーザー回答と検索できた履歴で確定できないため未決を維持。

## 認証・セキュリティ追補

- 試作UIにFirebaseの登録メール宛てパスワード再設定を追加。Firebase AuthのsendPasswordResetEmailを呼ぶ構成だが、実メール配信はテストしていない。
- 管理者の判定はlight_admins/{uid}のenabled=trueに加えrole=teacher|system_adminを要求。2026-11-09保存版に見られたrole-less bootstrap用の特例UIDを試作側とDraft Rulesから除外した。従来管理者文書は明示role移行まで拒否される。Firebase本番は一切変更していない。
- Firebase公式トークン検証要件に基づき、future iat / auth_timeを拒否。公開鍵キャッシュはCache-Control max-ageを尊重。
- Workerモックテスト27/27 pass。模擬署名鍵・Firestore・AIストリームの範囲であり、本番のFirebase/Cloudflareを検証したものではない。

## なお残る未達

学生画面の現行3D・音声・メディアUIを新UID認証へ完全移植していない。学校運用責任者/サービス契約主体、Firestore実Rules/Emulator、App Check、実Worker、実モデル、iPhone/Chromebook実機、本人受入試験は未完了。
