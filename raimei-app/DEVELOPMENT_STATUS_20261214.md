> **歴史的な設計・進捗・評価資料 — 現行仕様はMasterが唯一の正本**
> 本文は当時の作業、旧機能、評価方法の証拠として保持します。採用済みの現行製品要件は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` を参照してください。古い画面案・旧人格・旧音声実装・未確認の評価基準を現行実装と取り違えないでください。

---

> **2026-12-21 現行方針の追記・この文書の古いFirebase案を停止**  
> 本文中の「新規Firebase Projectを作成する」「既存 `light-65413` を使わない」「旧Firebaseを一切再利用しない」という方針は、後からの本人の決定で superseded。現行方針は既存 `light-65413` を維持すること。ここに書かれた新規Project用セットアップ手順は実行しない。現在のDraft branchは新規Firebase向けschema/configが残るため、実際の公開URLと現行Firestore/Auth/Rulesをread-onlyで照合し、既存データを保ったまま互換性を確認するまで接続・デプロイ・Rules変更・移行を行わない。  
> 最新実装・CI・ブロッカーはrepository rootの `RAIMEI_CURRENT_IMPLEMENTATION_20261221.md` を参照。

# ライメイ本体 再構築・開発引継ぎ

更新日: 2026-12-14 JST
作業ブランチ: `raimei/app-rebuild-2026-12-14`
基点: `raimei/fresh-firebase-foundation`
状態: P0認証・参加申請 / P1会話履歴・個人記憶・共有知識 / P2バンド運用・機材・トラブル・部史の一部 / PDF原本の端末内視覚表示 / Gateway安全骨格
公開 main・Firebase本番・GitHub Pagesには変更なし。

## 1. 開発の最優先方針

- ワールド制作より先にライメイ本体アプリを完成させる。
- 既存の学生画面のUI/3D/音声/メディア体験を可能な限り維持しながら、認証・データ・AI接続を新基盤へ置き換える。
- Light/Otoは部員全員で共有する二人格。個人ごとのAI個体にはしない。
- 通常はターン単位で人格を自動選択。Nightfall中はOto固定、Daybreakで自動選択へ戻す。通常の手動人格切替ボタンは追加しない。
- Lightは準備・基礎・手順・伝達、OtoはPA・機材・分析・原因切り分けを得意とする。役割は排他的にしない。
- 個人会話・個人記憶を先生や他部員へ自動公開しない。personal / club / bandの境界をRulesとアプリの両方で守る。
- Firebase Spark・無料運用を優先。Blazeへの自動移行・課金必須機能を前提にしない。
- セットリストと先生管理Sheetsは正本。アプリから勝手に上書きしない。
- 機材トラブルは「現場復旧」と「原因調査完了」を別状態で管理する。
- 通知の発信者色と重要度P0-P3、既読と対応完了を別軸で扱う。
- バックアップはイベント後＋月次を基本とする。
- アバターの新規造形・アイコン作成は本体完成の必須条件に含めず、後工程にする。

## 2. Firebase方針

2026-12-05の本人決定は「新規Firebaseを空から構築」「旧ログイン・旧プロフィール・旧記憶・旧Firestore構造は移行しない」。旧 `light-65413` は削除も設定変更もせず、そのまま保全する。

この方針を覆す後発の明確な本人指示は今回の履歴照合では確認できなかったため、本ブランチは新規Firebase基盤を前提にする。旧Firebase維持案はアシスタント側の後発提案と混同しない。

### 新規基盤として既にあるもの
- `fresh-firebase/firebase.json`
- `fresh-firebase/firestore.rules`
- `fresh-firebase/firestore.indexes.json`
- `fresh-firebase/schema/manifest.json`
- 初期化・初期部活作成スクリプト
- Firestore Rules Emulatorテスト
- GitHub ActionsのRules検証workflow

PR #3の記録ではRules Emulator 13/13 pass。これはdemo projectによる検証であり、本番Firebaseは未作成・未接続。

### ユーザー側の操作が必要なゲート
1. Firebase Consoleで新規Projectを作成しSparkを選択。
2. Email/Password Authを有効化し、初期管理者アカウントを作成。
3. Cloud Firestoreを作成しリージョンを確定。
4. GitHub PagesのAuthorized Domainを登録。
5. Project IDと初期管理者UIDを開発側へ渡す。
6. 初期化スクリプトを新規Projectに対して実行する。

Project IDが確定するまでは、実Firebase接続テストや本番Rulesデプロイを完了扱いにしない。秘密鍵・サービスアカウント鍵をGitHubへ置かない。

## 3. 現行コード監査（main）

対象: `index.html` / `admin.html`、main HEAD時点の学生画面blob SHA `66089556d2ec3a575dc93f466ab0c522599b2e15`。

確認事項:
- 学生画面は単一の大きな `index.html`（約1,516行）にUI・認証・Firestore・AI・記憶・音声・3Dが密結合。
- Firebase project IDは旧 `light-65413`。
- Firebase Authは合言葉から擬似メールアドレスを生成する旧方式。Firestore profileは `light_users/{userKey}`。
- 旧記憶・履歴・機材/資料等は `light_*` collection群を直接参照。監査でトップレベル23 collectionとnested chunksを確認。
- AIはクライアントからFirebase AI Logic / Gemini Developer APIへ直接接続。App Check site keyは空欄。
- `requestAI` は会話本文・画像をクライアントから直接モデルへ送る。新基盤のサーバー側AI境界と一致しない。
- `admin.html` も旧userKey/旧collectionを前提とした管理UI。
- したがって、Firebase設定値だけ差し替える方法は不可。認証・DBアクセス・AI接続をまとめて再設計する必要がある。

## 4. 実装バックログ（優先順）

### P0: アプリ基盤
- 新規Firebase設定を環境設定ファイルへ分離し、未設定時は明確なセットアップ画面を出す。
- Firebase Auth UIDを唯一の内部ユーザーIDにする。
- 新規登録、ログイン、ログアウト、登録メール宛てパスワード再設定、プロフィール初期設定。
- club membership / teacher / system_adminの権限判定を共通化。
- student/admin画面を新schemaへ接続。クライアントから管理者権限を付与できない構造にする。
- 認証・Rules Emulator・別UID拒否テストをCIに組み込む。

### P1: チャットとAI
- 既存チャットUIを維持し、会話一覧・会話本文をUID owner-onlyで保存。
- クライアントからモデルAPIへ直接送信しない。ID Token検証を行うWorker/API層を設ける。
- Light/Otoの人格ポリシー、ターン単位自動選択、Nightfall/Daybreakを実装。
- 会話本文・画像・system promptの送信境界、保持期間、外部AI利用条件を明示。
- モデルは無料枠・未成年利用条件・実機速度を確認してから採用。実測なしでモデル名や無料を断定しない。

### P2: 記憶・資料
- personal memory、club knowledge、band knowledgeを別のデータ境界で実装。
- 自動保存候補、確度・有効性・出典、所有者承認、抑制/復元を実装。
- PDF/資料検索は添付の保存先とRulesを先に確定。初期manifestではattachments disabledなので、無断で有効化しない。
- 写真・会話画像はプライバシー境界と保存方式が決まるまで外部AIへ送らない。

### P3: 軽音運用機能
- 機材カルテ、トラブル記録、現場復旧/原因調査の別状態。
- 部史・ライブ記録・スタッフ記録。
- バンド申請/先生承認/初代バンマス選出フロー。
- 時間割・通知・変更申請・既読/対応完了。
- セットリスト・先生Sheetsは読み取り専用連携。

### P4: 管理・保全・実機QA
- 管理者画面、承認キュー、監査ログ、バックアップ/復元。
- iPhone Safari実機で全主要導線、音声、カメラ、チャット、認証を検査。
- Rules Emulator negative tests、CI、アクセシビリティ、通信失敗時の復帰を検査。
- 先生/学校の運用責任・外部AI契約条件の確認を本番公開ゲートにする。

## 5. 完了条件

「完成」は画面が表示されることではなく、以下をすべて満たすこと。
- 新規アカウントで登録・ログイン・再設定・ログアウトが通る。
- 2つ以上のUIDで個人データの相互閲覧が拒否される。
- 未承認ユーザー・一般部員が管理者権限を自己付与できない。
- Light/Otoの自動選択と固定モードが仕様どおり動く。
- チャット、記憶、機材、トラブル、部史、資料、通知、管理画面が実データで動く。
- AI送信先・データ保持・失敗時の挙動が検証済み。
- iPhone実機で主要導線の受入テストが通る。
- 本番Rules/設定とコードが一致し、バックアップ/復元が検証済み。
- 検査結果・未解決事項を本書と関連資料へ同期する。

## 6. 今回追加した実装（2026-12-14）

- `raimei-app/` に独立したVanilla JSアプリ基盤を追加。既存mainは未変更。
- 新規Firebase設定プレースホルダーを追加。旧 `light-65413` を誤接続しないガードを実装。
- Firebase Authのメール/パスワード登録・ログイン・ログアウト・パスワード再設定を実装。
- `users/{uid}` の最小プロフィール作成/更新、UID本人の所属・system admin状態確認を実装。
- 軽音楽部への参加申請と、却下後の再申請を実装。再申請は本人がrejected状態の申請に対してstatus/message/updatedAtだけ更新可能。
- Rulesに却下済み申請の再申請ルールを追加。管理者のpending申請承認/却下権限は維持。
- 入力検証テスト4/4 pass、Node syntax check pass（GitHub Actions）。
- Firestore Rules Emulator **16/16 pass**。却下済み申請の再申請、pending申請の本人改変拒否、教師による承認/部員作成の原子的batch、一般部員による他人の申請承認拒否を検証済み。
- Firebase実接続は未設定のため、Auth/Firestore実機動作は未検証。
- Draft PR #4を作成。CI検証のため一時的に基盤ブランチをbaseにしてRules Emulatorを実行し、成功確認後にbaseをmainへ戻した。PRはDraftのまま、未マージ。

## 7. 現時点の未完了・制約

- 新規Firebase Projectはまだ作成されていない。
- Auth/Firestore/Pages domainの実設定と初期管理者作成が必要。
- アプリ本体はまだ新schemaへ移植されていない。
- 実AI Worker・実モデル接続は未完了。12/5のWorker試作は架空シナリオ用モックであり、自由チャットの完成を意味しない。
- 新schemaのRulesは基礎であり、資料・写真・添付・通知・全機材運用の詳細Rulesは未完成。
- 既存mainと新schemaの間にはデータモデルの互換性がない。旧コードを部分的に残したまま新Rulesへ接続しない。
- main、Firebase本番、Pages公開先には一切変更していない。

## 8. 次の実装開始点

次はP0の管理者/部員の承認フローとRules Emulatorの追加テストを確定し、学生画面の旧UI/3D/音声を新アプリへ移植する。続いてFirestore repositoryを新schemaへ接続し、P1のAI Gatewayを設計・実装する。既存mainへ直接上書きせず、このブランチで検証してからPR化する。


## 9. 追加作業（2026-12-14 続行分）

- 旧 `main/index.html` 全1,516行（約173KB）を読み、機能・DOM・Firestoreコレクションを棚卸し。`raimei-app/LEGACY_FEATURE_INVENTORY.md` を新規作成。
- 旧版の実装領域として、認証/プロフィール、Light/Otoチャット・自動モード、AI Provider、個人/共有記憶、抑制/復元/監査、写真/カメラ、PDF資料、タイムライン、時間割、音声入出力、VRMアバター、変更申請/エラーログを確認。
- 旧版は巨大な単一moduleに責務が集中しているため、一括コピーせず、新schemaのrepository/service層へ機能単位で再実装する方針を確定。
- 新アプリにログイン後のホーム/ナビゲーションシェルを追加。ホーム、AI、記録、部活の4セクションと主要モジュールの配置を追加。現時点で未実装の機能は「移植作業中」と明示し、実装済みと誤認させない。
- メンバー承認済みのアカウントにのみワークスペースを表示するよう接続。
- GitHub Actions `Verify Raimei app foundation` run #25: **success**（commit `994c12e`）。
- 旧main、Firebase本番、GitHub Pages公開先は変更していない。PR #4はDraftのまま。

## 10. 次の実装対象

次は画面の飾りを増やすのではなく、実データ機能へ進む。最優先は新schemaのrepository層とチャット履歴（conversation/message）の保存・取得・UID分離テスト。その後にGatewayを安全なモック境界で組み込み、Light/Otoモード切替とチャット画面を接続する。Firebase実接続の設定は、Emulatorとコード側の実装が整ってからユーザー作業としてまとめて依頼する。


## 11. 続行作業（2026-12-14 / チャット・記憶・Gateway）

### 新アプリ
- ログイン後ホームに加え、AI / 記録 / 部活の画面シェルを作成。
- 会話一覧・会話本文のUID owner-only repositoryを追加。会話作成、一覧取得（最大50件）、メッセージ取得（最新200件を時系列表示）、モード保存、ユーザーメッセージ保存を実装。
- ユーザーメッセージ作成と会話タイトル/updatedAt更新をFirestore batchで原子的に処理。
- 会話本文は `users/{uid}/conversations/{conversationId}/messages` のみに保存。別UIDからの読取をRules Emulatorで拒否。
- チャット画面は現時点で**履歴保存のみ**。AI応答を捏造せず、外部AIへの送信をしていない。
- 個人記憶の登録/一覧UIとrepositoryを追加。category / details / source / certainty / validityを保存し、個人記憶はowner-only。
- 個人記憶のdetails 4,000文字・source 500文字上限をアプリとRulesの両方で検証。
- 通常のLight/Oto手動切替UIは撤去。Nightfall / Daybreakは単独語としてのみ認識するparserと単体テストを追加。切替状態をどの範囲（全体/部活/ユーザー/会話）に保存するかは過去記録上未決定のため、parserのみで実際の状態変更は未接続。通常時の自動判断を維持する。

### AI Gateway
- `raimei-gateway/` にCloudflare Worker骨格を追加。
- Firebase ID TokenのRS256署名・audience・issuer・sub・exp・iat・auth_timeを検証する。
- Google Secure Token JWKをキャッシュし、未知kid時は再取得。
- CORS allowlist、payload実サイズ上限、conversationId/message検証を実装。
- AI Providerへの送信は意図的に無効。認証済みでもAI_DISABLEDを返す。本文は外部へ転送せず、ログ出力もしない。
- Workerは未デプロイ。Firebase実Projectを使った認証検証・レート制限・AI Provider審査・Gateway URL接続は未完了。

### 検証結果
- App unit tests: **13/13 pass**（validation / conversation schema / memory schema / Nightfall-Daybreak parser）。
- App JavaScript syntax checks: **pass**。
- Firestore Rules Emulator: **20/20 pass**。個人会話/メッセージの別UID読取拒否、client assistant message拒否、親会話なしの孤立メッセージ拒否、個人記憶source必須・文字数制限を含む。
- Gateway tests: **8/8 pass**（Firebase ID token署名/audience検証、Bearer parser、CORS、payload、未設定時のfail-closed）。
- CI workflow:
  - App: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49210647210
  - Firestore Rules: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49210876990
  - Gateway: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49211130288
- これらはGitHub Actions / Emulator / Node testsの成功であり、実Firebase・Cloudflare・iPhone実機の成功を意味しない。

### 安全上の決定
- Firestore Rulesではクライアントが `role: assistant` のメッセージを書けない。信頼されたGateway/Admin SDK側だけがassistant messageを追加できる想定。
- 個人会話と個人記憶は本人のみ閲覧。教師/部活管理者にも自動公開しない。
- GatewayはAI無効のfail-closed。プロバイダー選定、外部送信範囲、保存期間、未成年利用条件が確定するまで有効化しない。
- 旧main、旧Firebase `light-65413`、Pages公開先は変更していない。PR #4はDraftのまま。

## 12. 次の実装順
1. チャットUI/データ層の競合・失敗復帰・ページング/検索を補強し、Firebase Emulatorでrepository統合テストを追加。
2. Nightfall/Daybreakの状態保存範囲が確定するまで実切替は保留。単独語parserは実装済み。
3. personal / club / band knowledgeの承認・出典・確度・有効性・監査境界を実装。
4. バンド申請/先生承認/バンマス選出、機材、トラブルの運用機能を実装。
5. Gatewayのデプロイ前設定・レート制限・実Firebase ID token検証。AI Providerは別途審査後。
6. PDF/写真/音声/VRM/通知/バックアップ、管理者画面を移植。
7. 最後にFirebase Consoleのユーザー操作をまとめて依頼し、iPhone Safari実機QAへ進む。


## 13. 部活共有機能・通知（2026-12-14 続行）

### 共有知識
- `clubs/{clubId}/knowledge` の一覧/追記を実装。全アクティブ部員が閲覧でき、追記は先生/部活管理者のみ。
- title/details/tags/source/certainty/validity/createdByUidを保存。
- sourceは必須。既存レコードはRulesでupdate/delete不可のappend-only。訂正は新しい記録を追記する設計。

### お知らせ
- `clubs/{clubId}/announcements` の一覧/投稿を実装。部員は閲覧、先生/部活管理者はP0-P3重要度付きで投稿可能。
- title/body/priority/createdByUidを保存。Rulesで不正なpriority・一般部員の投稿・既存投稿の編集/削除を拒否。

### 部活予定
- `clubs/{clubId}/timetables` の一覧/登録を実装。先生/部活管理者が登録し、部員が閲覧。
- startAt/endAt、場所、メモを保存。終了が開始以前の予定、一般部員の登録、既存予定の編集/削除をRulesで拒否。
- 現時点は追記型。予定変更は既存予定を上書きせず、別途変更記録/新予定として扱う方針。

### 個人通知
- `users/{uid}/notifications` の一覧、既読化、対応完了化を実装。
- 既読（isRead/readAt）と対応完了（isCompleted/completedAt）は独立して保持。
- 通知作成/削除はtrusted server only。クライアントは本人の通知状態のみ更新可能。
- 通知の発生元/配信Workerは未実装。現段階ではUIと権限境界のみ。

### 検証（現行CI）
- App unit tests: **19/19 pass**。App syntax checks: **pass**。
- Firestore Rules Emulator: **24/24 pass**。共有知識のappend-only、出典必須、管理者のみ投稿、お知らせの権限/重要度/immutability、予定の時間整合性、通知の既読/対応完了独立を検証。
- Gateway tests: **8/8 pass**。
- App CI: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49212567101
- Rules CI: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49212567207
- Gateway CI: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49212567125

### 未実装の重要機能
- バンド作成申請→先生承認、結成メンバー投票による初代バンマス、通常加入申請→バンマス承認、バンマス不在時の先生対応、同時複数バンマス禁止/引継ぎ、締切後特例の先生最終承認。仕様の一部（投票同票・辞退等）は未決定のため、勝手な仕様を入れず後続工程で実装。
- 機材カルテ、トラブル（現場復旧/原因調査を別状態）、イベント/部史、写真/PDF、音声/3D、バックアップ/復元。
- 通知を作成するtrusted server側の発生ルール、送信者色、重要度P0-P3、既読/対応完了の通知生成は未接続。


## 14. 本体機能の追加実装（2026-12-14 続行・現行）

### 個人ワークスペースとチャット
- プロフィール登録済みなら、軽音への参加承認前でも個人ホーム / AI履歴 / 記録を利用可能に変更。部活タブだけはアクティブ在籍後に表示。
- 個人会話はUID owner-only。会話作成・一覧・最新200件表示・ユーザーメッセージ保存、タイトル変更、アーカイブを実装。
- アーカイブ済み会話は閲覧可能だが、クライアントとFirestore Rulesの両方で新規メッセージ追加を拒否。
- Nightfall（ナイトフォール）でOto強制、Daybreak（デイブレイク）で通常自動判断へ戻す操作コマンドを実接続。旧版と同じく単独語のみ反応し、状態はログイン中のメモリ上に保持（サインアウト/再読み込みで解除）。AIモデルは未接続のため、現時点で表示・状態管理のみ。
- 通常のLight/Oto手動切替UIは設けていない。

### 個人記憶
- 本人だけが作成・一覧・削除可能。教師・部活管理者にも自動公開しない。
- 分類 / 内容 / 出典 / 確度 / 有効期間を保存。削除は本人の明示確認後のみ。
- 共有記憶とは別コレクション、別Rules。

### PDF資料（個人 / バンド）
- **文字だけ抽出してFirestoreへ保存する旧試作方式は廃止**。図・表・配線図・写真・配置を落とすため、ライメイの資料本体として採用しない。
- 個人PDFはPDF.js **3.4.120**で原本のページをCanvas画像へオンデマンド描画。本文をテキスト化せず、元PDF Blobを端末IndexedDBに保存する。
- 上限: 原本20MB、100ページ、1アカウントあたり端末内100資料。描画は1ページ約4.2M pixelsを上限に縮小し、ページ切替で必要なページのみ描画。
- 個人PDF原本はFirebase/外部AIへ送信せず、アカウント間・別端末へ同期しない。本人が端末内の原本を書き出し/削除できる。
- IndexedDBはブラウザ管理の端末内保存。サイトデータ削除・容量整理などで消える可能性があり、永続ストレージ許可もブラウザ判断で拒否される場合がある。
- 現行バックアップにはPDF原本を含めない。AIによる図表自動解釈も未実装。
- バンド共有PDFは停止。視覚を保った共有ストレージと、未成年ユーザーにも適合する視覚解析方式が確定するまで有効化しない。
- Firestoreの旧PDF documents/chunks pathは個人/バンドともRulesでread/write拒否。該当する旧text-onlyクライアントモジュールも削除済み。

### バンド / 軽音運用
- バンド結成申請 → 先生承認 → 結成メンバー登録 → 初代バンマス投票 → 先生による最多得票者確定。
- 初代バンマス選出後、一般部員が加入申請し、バンマスまたは先生/部活管理者が承認・却下。却下後の再申請にも対応。
- 投票は一人一票、投票後変更不可。現時点で同票の場合は確定を停止（再投票等の運用仕様は未決定）。
- 教師/部活管理者はバンドに所属していなくても管理・閲覧可能。通常部員は所属バンドの名簿・運用記録を閲覧。
- バンド名簿に表示名とバンマスを表示。
- 機材カルテ: 機材名 / 分類 / メーカー / 型番 / 保管場所 / メモ / 状態。作成・状態更新は先生/部活管理者/バンマス。
- トラブル: 部員が発生内容を報告。状態は「現場復旧（未復旧 / 仮復旧 / 現場復旧）」と「原因調査（未着手 / 調査中 / 原因特定 / 調査完了）」の2軸。状態更新は先生/部活管理者/バンマス。
- バンド共有知識: 出典 / 確度 / 有効期間 / タグ付きで追記。既存レコードは上書き不可。
- バンド活動履歴: ライブ / 練習 / ミーティング / 録音制作 / その他。出典必須、追記専用。

### 共有部活情報 / 通知
- 部活共有知識、お知らせ、時間割を実装済み。先生/部活管理者が追記、部員が閲覧。共有知識・お知らせ・予定は既存レコードを更新/削除できない。
- 個人通知の既読 / 対応完了は独立状態。いずれも一度trueにした後、クライアントから未読/未対応へ戻せない。
- 通知の生成・配信元は未実装。現段階は一覧・状態操作・Rulesのみ。

### iPhone向け準備
- iOS Home Screen web app向けmeta（standalone capability / title / status bar）を追加。
- サービスワーカー、オフライン動作、アイコン、実iPhone Safariの受入確認は未完了。

### 現行検証（2026-12-14）
- App unit / schema / markup / PDF visual / backup tests: **55/55 pass**。
- App JavaScript syntax checks: **pass**（PDF.js visual modules、IndexedDB library、service workerを含む）。
- Firestore Rules Emulator: **39/39 pass**。個人データ分離、旧text-only PDF path拒否、暗号化Vault owner-only、read-only conversation archive、共有知識append-only、バンド結成/投票/加入、機材、トラブル監査履歴、通知状態などを検証。
- AI Gateway tests: **8/8 pass**。Gatewayは未デプロイ、AI Provider呼び出しはfail-closedのまま。
- App CI: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49276061092
- Rules CI: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49276061024
- Gateway CI: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49276061025
- CI成功はNode/Emulator上の検証。Firebase実Project・Cloudflare実環境・iPhone実機の成功を意味しない。

## 15. 現時点で残る主要作業・制約

- **AI応答本体**: Chat画面は現在、会話履歴の保存のみ。AI Gatewayは認証・Origin・入力検証の骨格で、意図的に `AI_DISABLED` を返す。Provider、未成年利用条件、データ保持、外部送信範囲、コストを確認するまで自由会話や画像を外部AIへ送らない。
- **Firebase実環境**: 新規Project未作成。Auth / Firestore / Rules / Authorized Domain / 初期管理者の設定とiPhone Safari実接続は未実施。
- **Trusted server機能**: 通知生成、assistant role message保存、監査ログ、バンド変更承認・退会/引継ぎなどの信頼境界は未完成。
- **メディア**: 写真・カメラ、音声入出力、VRM/3Dアバターは未移植。PDFは原本をIndexedDBへ保存しページ画像として表示する基礎を実装。バンド共有、別端末同期、AIによる図表自動解釈は未実装。
- **記憶高度化**: 個人/部活/バンドの手動記録は実装したが、AI記憶候補、重複/競合判定、保存抑制/復元、関連人物、全文検索・ランキングは未実装。
- **バックアップ**: 暗号化ローカル/Firestore保管、UID一致検証付き復元、既存データを上書きしない重複スキップを基礎実装済み。対象は会話履歴・個人記憶のみで、PDF原本は含まない。復元後監査ログ・スケジュール自動化・iPhone実機検証は未実装。
- **管理・監査**: 管理画面、全操作監査ログ、変更申請/承認、通知生成、退部/退会、バンマス交代/辞退/同票時の運用ルールは未完成。
- PR #4はDraftのまま。main / 旧Firebase `light-65413` / GitHub Pages公開先は引き続き変更していない。


## 16. iPhone Home Screen / PWAシェル（2026-12-14）

- `manifest.webmanifest` とシンプルなRAIMEI SVGアイコンを追加。standalone表示、ホーム画面用名称、テーマカラーを設定。
- iOS Home Screen向け meta、manifest link、icon linkを追加。
- `sw.js` で同一オリジンのHTML/CSS/JS/manifest/iconをキャッシュ。JavaScript CDNはFirebase SDKとPDF.jsの配信ホストだけを許可して、初回通信が成功したものをキャッシュする設計。PDF.jsは原本ページの表示にのみ使用。Firestore/AuthenticationのデータAPIはキャッシュしない。
- ネットワーク状態を画面上に表示し、オフラインではログイン/読み書きができないことを明記。キャッシュ対象はアプリシェルであり、完全オフライン動作やFirestoreローカル永続化の受け入れは未確認。
- PWA markup / shell-cache testsを追加。全 `src/*.js` をPWA shell cacheに含むことをCIで検証。
- iPhone Safari「ホーム画面に追加」、standalone起動、アップデート挙動、通信断時の画面は実機未確認。main未反映なので現行Pages本番にはまだ表示されない。


## 17. トラブル対応の監査履歴（2026-12-14）

- トラブル報告の作成と初回報告イベントを同一Firestore batchで保存。
- 管理者/バンマスが現場復旧または原因調査の状態を更新すると、変更前/変更後の2軸状態、実行者UID、時刻、対応メモを別サブコレクションへ追記。
- 既存の履歴は更新/削除不可。新しい更新は親トラブルの lastUpdateId と同じIDの履歴ドキュメントを同一batchで作成することをRulesで要求。履歴なしの状態変更を拒否。
- 現場復旧と原因調査の独立状態は維持。例えば「現場復旧済み・原因調査中」を記録できる。
- 履歴は在籍バンドメンバー・先生/部活管理者が閲覧でき、追加はバンド管理権限または初回報告を行う在籍部員に限定。
- App syntax/markup checksは通過。Firestore Rules Emulator **39/39 pass**（current run: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49276061024）。


## 18. 暗号化個人バックアップ / 復元（2026-12-14）

### 暗号方式と保存先
- パスフレーズは16〜128文字。アプリ/Firestore/localStorageへ保存しない。忘れた場合は復号できない旨をUIで案内。
- Web Crypto APIのPBKDF2-HMAC-SHA-256（600,000 iterations）で鍵導出し、AES-256-GCMで暗号化。salt 16 bytes、IV 12 bytes、format/versionをAdditional Authenticated Dataとして認証。
- 暗号化対象データは会話履歴・個人記憶のみ。個人PDF原本/ページ画像は端末IndexedDBにとどまり、このバックアップへ含めない。
- プロフィール、通知、部活所属、バンド所属、部活共有データ、バンド共有データは対象外。権限・所属情報をバックアップから復元しない。
- ローカル暗号化JSONファイルを書き出し/読み込み可能。Firestore Vaultには暗号文だけを保存（9MiB以下、300,000文字単位、最大40チャンク）。Firestore側メタデータには日時/サイズ/暗号方式/分割数などは残るが、個人本文・パスフレーズ・鍵は保存しない。
- Firestore上の暗号化Backupは本人だけが閲覧・削除可能。チャンクもowner-only。
- KDFはクライアント側で実行。AI Gatewayや外部AIには送信しない。

### 復元設計
- 復号後、バックアップ内UIDが現在のFirebase Auth UIDと完全一致することを必須化。
- 個人記憶は本人の個人領域へ追加。既存レコードと完全一致する記憶はスキップ。既存データを上書きしない。PDF原本は別途端末内管理。
- 会話履歴は通常の会話collectionへ戻さず、`conversation_archives` に読み取り専用として保存。assistant roleの過去発言はアーカイブで表示するだけで、AIの現在コンテキスト/新しい会話には混ぜない。
- 復元アーカイブの本文・親レコードはowner-only、作成後の編集/削除は禁止。
- 復元範囲に所属/権限/通知を含めない。バンド・部活共有領域へ個人データを復元しない。

### 現行上限
- 暗号化前JSON: 8MiB以下
- パスフレーズ: 16〜128文字
- Firestore Vault暗号文: 9MiB以下
- Vault chunk: 300,000文字以下 / 最大40個
- 1バックアップ内: 個人記憶500件、会話50件、会話あたりメッセージ200件。PDF原本はバックアップ対象外。

### 検証
- App tests: **55/55 pass**（暗号化往復、誤パスフレーズ拒否、UID境界、バックアップスキーマ、PDF原本メタデータ/視覚レンダリング検証を含む）
- App syntax / markup / PWA checks: pass
- Firestore Rules Emulator: **39/39 pass**（旧text-only PDF pathの拒否、owner-only暗号化Vault、read-only会話archiveを含む）
- Gateway tests: **8/8 pass**
- App: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49276061092
- Rules: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49276061024
- Gateway: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/49276061025

### 未確認
- iPhone SafariでのPBKDF2 600,000回処理時間/メモリ負荷・ファイル保存/読込、IndexedDBの実容量/永続化挙動は実機未確認。PDF原本は現行バックアップに含まれず、端末内で別途保持。
- Firestore Vaultは暗号文のみだが、保存時刻/暗号方式/暗号化後サイズ/チャンク数といったメタデータは見える。
- ファイル/Firestoreサイズ上限を超える場合は中断し、データを勝手に切り捨てない。


## 2026-12-26 update — personal backup restore reliability

- Personal backup includes owner-owned memories, read-only conversation history archives and content-free suppression metadata; PDF originals are excluded.
- Restore now preflights memory IDs/deduplication/capacity, suppression event/state/pointer consistency, and conversation archive IDs/capacity before the first Firestore write.
- After preflight, commits remain bounded and separate; this is not a global transaction. Network/runtime failure during commit can leave partial progress. Retry skips identical existing records and does not overwrite user data.
- UI reports preflight rejection (no restore writes), commit-stage failure (partial progress possible), and post-save list-refresh failure separately. Added/skipped counts appear once for both file and encrypted Vault restore.
- Service Worker cache: `raimei-shell-v34`.
- Latest App CI #1356: **188/188 passed**, zero failures; `npm run check` passed. The common PR CI HEAD also passed Gateway #949 (124/124) and Rules #981 (106/106).
- The Rules suite remains synthetic compatibility coverage; exact private production Rules verification and owner-led iPhone acceptance are still outstanding.


## 2026-12-26 verification follow-up

- The backup preflight test now verifies the final 500-conversation-archive cap and duplicate source-ID handling within the archive planning phase; it also verifies all memory/suppression/archive planning completes before the first commit.
- Latest verified common CI HEAD `5be3daf52dd73d6296a457ca8845f7010e12291a`: App **188/188** (#1360), Gateway **124/124** (#951), Rules **106/106** (#983). App/Gateway syntax checks passed.
- Installed PWA Service Worker cache: `raimei-shell-v34`.


## 2026-12-26 update — tab-local restore concurrency

- The file-restore and encrypted-Vault restore paths now share a module-level in-flight guard. A second attempt in the same PWA tab is rejected while the first is planning/committing. The lock is released in `finally` and the UI gives a distinct message.
- This is not cross-tab/device Firestore locking; separate clients could still race. The existing three-domain preflight still runs before writes.
- Service Worker shell cache: `raimei-shell-v35`.
- Latest common CI HEAD `d683d5be84b50c02c83976229736d2e928508494`: App **189/189** (#1371), Gateway **128/128** (#965), Rules **106/106** (#992). App/Gateway syntax checks passed.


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
