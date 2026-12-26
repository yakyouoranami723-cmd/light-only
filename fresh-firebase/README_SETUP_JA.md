> **2026-12-21 現行方針による注意（最優先）**  
> この文書は過去の「新規Firebaseプロジェクト」案の履歴・参考資料であり、現在の手順として実行しない。既存Firebase `light-65413` を維持する。ライメイに別の公開済みURLや実機環境がある前提はなく、開発対象は `yakyouoranami723-cmd/light-only` のDraft PR #4 / branch `raimei/app-rebuild-2026-12-14`。URLをユーザーに要求しない。旧mainと新branchのFirestore構造は異なるため、既存データ/Rulesを変更せず互換性を確認する。  
> 詳細は `RAIMEI_CURRENT_IMPLEMENTATION_20261221.md` と `RAIMEI_EXISTING_MAIN_STATIC_AUDIT_20261221.md` を参照。



## 既存プロジェクト light-65413 の管理 — 既存管理者サイトを使用

この節だけが既存の `light-65413` 向けです。下の歴史的な「新規Firebaseプロジェクト」手順と、既存Project用スクリプトを混同しないでください。既存Project向けの処理はまだ実行していません。



### ユーザー提供の現行Rules全文をEmulatorで検証する（deployなし）

`existing-project-rules/tests/fixtures/light-legacy-baseline.rules` は互換性テスト専用の合成fixtureです。実際の現行Rules全文を検証する場合は、手元で保管しているRulesファイルを非公開の場所に置き、次の専用コマンドを使います。

```bash
cd fresh-firebase
npm install --no-audit --no-fund

# Rules原文はpublic repository内へ置かず、絶対パスで指定する。
export RAIMEI_LEGACY_RULES_PATH="/absolute/private/path/current-firestore.rules"

# demo project IDのFirestore Emulatorのみを起動して互換性テストを実行。
npm run test:existing-project:emulator
```

- Node.js 24.12以上が必要です。
- テストはRules原文を現在のoverlayとメモリ上で合成し、Firestore Emulatorへ渡します。合成Rulesを本番Firestoreへdeployしません。
- Emulator内のデータはテスト用の合成アカウント/合成文書です。既存Projectの実データへ接続・読書きしません。
- 実行結果は「正確なRulesソース + 合成データでのRules評価」です。実データ構造やFirebase Authの実アカウント統合が確認できたことを意味しません。
- 元ファイルと合成RulesをGitへ追加しないでください。実行後はEmulatorを終了し、Rules差分を人がレビューします。
- このコマンドはまだユーザー提供のRulesファイルでは実行されていません。CIのsynthetic fixture結果と区別して記録してください。

### 何を作るか

`fresh-firebase/scripts/provision-existing-project-admin.mjs` は、必要な場合にだけ利用する任意のAdmin SDK正規化手順です。既存の `light_admins/{uid}` はroleを区別します。role未設定のlegacy開発者管理者、または `role: "developer"` / `role: "system_admin"` だけがSystem Adminです。`role: "teacher"` は部活運営専用であり、System Admin相当にはなりません。既存管理者サイトでの部活運営操作はTeacher用パネルから直接行えるため、このスクリプトや `system_admins/{uid}` の追加は通常不要です。

作成候補は不足している次の文書だけです。

- `system_admins/{initialAdminUid}`：既存の管理者用サイトで使うAuthアカウントと、既存の `light_admins/{uid}.enabled == true` を確認したうえで、新しいRaimei側のシステム管理者権限を追加する。
- `clubs/light-music-club`：まだ存在しない場合だけ、Raimei側の軽音楽部ルート文書を作成する。

**先生用のFirebase Authアカウント、`users/{uid}` プロフィール、teacher membershipは前提にしません。作成もしません。** 先生がRaimeiを使い始める前から先生アカウントが存在する、という運用を想定しないでください。先生が後日実際に利用することになった時点で、通常の初回登録・部活承認の流れを別途検討します。

管理権限は、既存管理者用サイトで認証したUIDと `light_admins/{uid}` の有効なroleを使用します。開発者（role未設定 / developer / system_admin）はSystem Admin、先生（teacher）は部活運営だけを行えます。先生には部活の申請・名簿・バンド・機材・トラブル・共有知識などの新Raimei管理パネルだけを表示し、旧個人データ・技術設定などの開発者専用パネルは表示しません。Teacher membershipや新しい先生アカウントの先行作成は不要です。

注意：ルートの `admin.html` は旧 `light_*` データの既存管理機能を維持したまま、新Raimeiの `clubs/*` 管理機能一式の入口を追加しています。既存の有効な `light_admins/{uid}` 管理者ログインを使うため、先生用Authアカウント、個人プロフィール、teacher membershipを新規作成する必要はありません。

追加した新Raimei管理項目は、部員申請の承認/却下と部員一覧、バンド結成申請の承認/却下、バンド加入申請の承認/却下、機材カルテの追加・状態更新・修正案審査、トラブル記録と対応履歴、バンド共有知識と活動履歴、部活共有知識とお知らせ、時間割ミラーの読み取りです。既存アプリ側のschema validator・transaction・append-only方針を共用し、初代バンマスは `pending_policy` のまま維持します。投票や自動選出は追加していません。時間割はGoogle Sheetsが正本で、管理サイトからも書き換えません。

この管理カードはコード上の接続・CI検証までです。既存FirebaseへRulesを公開していないため、現在は実データを読み書きできる状態として配布していません。PR #4をmergeしたり、本番Rulesを公開したりする操作は別途明示承認が必要です。

既存の `light_*` 文書・既存プロフィール・会話・記憶・共有データは更新・削除しません。既存文書の上書き・昇格も行わず、管理権限や部活文書に不整合があれば停止します。既に同じ内容の文書が揃っていればno-opです。

### 必要な前提（任意の正規化スクリプトを実行する場合のみ）

- 既存管理者サイトで認証できるEmail/Password Authアカウントと、対応する `light_admins/{uid}.enabled == true` の既存開発者/System Admin権限（role未設定、developer、system_adminのいずれか）。Teacher roleはSystem Adminへ昇格できません。
- 既存 `system_admins/{uid}` がまだない場合は、上記の有効なdeveloper/System Admin grantが必要。`role: teacher` のアカウントはこのスクリプトでSystem Admin化できません。既に正しい `system_admins/{uid}` がある場合は整合性を検査して不足文書のみを作成します。
- Google Cloud ADC（Application Default Credentials）で対象ProjectへのAuth/Firestore Admin操作権限があること。サービスアカウント秘密鍵をrepoやアプリへ置かない。
- UIDは既存管理者サイトで実際に認証された後、権限者がFirebase Authで確認する。UIDを推測・仮置きしない。
- **先生UID、Teacher Authアカウント、先生プロフィール、teacher membershipは一切要求しない。**

### 実行モード

初期値はdry-runで、Firestoreへ書き込みません。出力された作成予定pathを権限者が確認した後、明示確認tokenを設定した場合だけ同じtransactionを適用します。

```bash
cd fresh-firebase
npm install --no-audit --no-fund
gcloud auth application-default login

export RAIMEI_PROVISION_PROJECT_ID="light-65413"
export CONFIRM_RAIMEI_PROVISION_PROJECT_ID="light-65413"
export RAIMEI_INITIAL_ADMIN_UID="管理者用サイトで作成し、Authで確認したUID"

# 最初はdry-run。Firestoreへの書き込みは発生しない。
npm run provision:existing-project

# dry-run結果とUIDを十分に確認した後だけ、明示tokenで適用する。
export RAIMEI_PROVISION_APPLY="APPLY_NONDESTRUCTIVE_PROVISION"
npm run provision:existing-project
```

`RAIMEI_PROVISION_APPLY` を設定しなければ常にdry-runです。Project IDの2重一致、管理者Auth UID/アカウント状態、legacy Admin grant、既存管理者/部活文書の整合性を検証し、条件が満たされないときは書込み前に停止します。作成対象は不足している `system_admins/{uid}` と `clubs/light-music-club` だけです。teacher/member文書、Authユーザー、プロフィールは作成しません。

この手順はコードとdry-run用の計画ロジックを用意した段階です。**実UIDの入力、dry-run、applyのいずれもまだ実行していません。** Firebase実運用・部内試用・iPhone実機受入テストも、まだ一度も実施していません。

このスクリプトは既存管理者サイトでの通常操作に必須ではありません。dry-run/applyはいずれも未実行です。Firebase実運用・部内試用・iPhone実機受入テストも、まだ一度も実施していません。

# 新規Firebaseプロジェクト セットアップ

**旧データ移行なし／旧ログイン廃止／新規環境専用**

## 設計方針
- 既存の light-65413 は使わず、新しいFirebase Project IDを使う。
- Sparkプラン、GitHub Pages、Email/Password Auth、Cloud Firestoreを基本にする。
- Cloud Functions、Cloud Storage、Firebase Hostingは初期基盤では使わない。
- Firebase Auth UIDを唯一のユーザー内部IDとする。パスワードをFirestore・localStorage・画面へ保存しない。
- 個人会話・個人記憶は本人だけが閲覧できる。先生・管理者に個人会話を自動公開しない。
- 旧アカウント、旧userKey、旧記憶、旧写真、旧部史は移行しない。
- PDF原本はPDF.js 3.4.120でページ画像として端末内表示し、原本BlobをIndexedDBへ保存。Firebase/外部AIへ送信しない。バンド共有PDFは視覚を保った安全な保存先が確定するまで無効。

## Firestoreの構造
Firestoreはフォルダ型ではなくDocument/Collection型です。コレクションは最初のドキュメントを書いたときに自動で現れます。空のコレクションだけを手作業で並べる必要はありません。

このフォルダには次が含まれます。
- firebase.json：Rules / Indexes / Emulator設定
- firestore.rules：新規Security Rules
- firestore.indexes.json：初期index定義
- schema/manifest.json：コレクション設計の台帳
- scripts/bootstrap-firestore.mjs：空DBへの初期設定
- scripts/create-initial-club.mjs：最初の部活作成
- tests/firestore.rules.test.mjs：Rules Emulatorテスト

## Firebase Consoleで一度だけ行うこと
1. Firebase Consoleで新しいプロジェクトを作成し、Sparkを選ぶ。
2. Authentication → Sign-in method → Email/Passwordを有効化。
3. Authentication → Usersから、最初の管理者用Email/Passwordユーザーを作成しUIDを控える。
4. Firestore Database → Create databaseでCloud Firestoreを作成。リージョンを決める（あとから変更は簡単ではない）。
5. AuthenticationのAuthorized domainsにGitHub Pagesのドメインを追加。

Firebaseプロジェクト自体の作成は、プロジェクト作成権限のあるアカウントでConsole操作が必要です。GitHubへのコード追加だけではProject IDは発行されません。

## コードを準備
Node.js 24.12以降の環境でこのフォルダを開きます。Google Cloud Shellなどブラウザから使える開発環境を利用できます。

```bash
cd fresh-firebase
npm install
cp .firebaserc.example .firebaserc
```

.firebasercのYOUR_NEW_FIREBASE_PROJECT_IDを新しいProject IDに置き換えます。.firebasercはGitHubへコミットしません。

Firebase CLIへログインして新プロジェクトを選択します。

```bash
npx firebase-tools login
npx firebase-tools use --add
```

## Rulesをテストしてデプロイ
Emulatorテストを先に実行します。

```bash
npm run test:emulator
```

成功した場合のみRulesとIndexesをデプロイします。

```bash
npx firebase-tools deploy --only firestore:rules,firestore:indexes --project YOUR_NEW_FIREBASE_PROJECT_ID
```

CLIによるRulesデプロイは、ConsoleにあるFirestore Rulesを置き換えます。対象Project IDを必ず確認してください。

## 初期ドキュメントを作る
Admin SDKはRulesを迂回できる強い権限を持つため、サービスアカウント秘密鍵をGitHubへ置かず、適切な権限でGoogle Cloud ShellのApplication Default Credentials等から実行します。

```bash
export FRESH_FIREBASE_PROJECT_ID="新しいProject ID"
export CONFIRM_FRESH_FIREBASE_PROJECT_ID="新しいProject ID"
export INITIAL_SYSTEM_ADMIN_UID="Firebase Authで作った管理者UID"
gcloud auth application-default login
npm run bootstrap
```

このスクリプトの安全弁：
- light-65413への実行を拒否。
- Project IDを2回確認し、一致しない場合は停止。
- Email/Password Authに存在しない管理者UIDを拒否。
- Firestoreに既存ルートコレクションがあれば停止。
- 同じ初期化の再実行は「初期化済み」として何も書かない。
- 旧データの検索・コピー・移行・削除はしない。

最初の部活は別のスクリプトで作成します。

```bash
export INITIAL_CLUB_ID="light-music-club"
export INITIAL_CLUB_NAME="軽音楽部"
npm run create:club
```

> この後の「新規Firebaseプロジェクト」節は過去の別Project案です。現在の `light-65413` には適用せず、実行しません。初代バンマス投票は旧案で、現行仕様ではありません。既存Projectの正本は `RAIMEI_CURRENT_IMPLEMENTATION_20261221.md` と `RAIMEI_WORK_LOG_CURRENT.md` です。

## 初期DB構造
- system/config、system/schema、system/bootstrap
- system_admins/{uid}
- users/{uid}/preferences
- users/{uid}/conversations/{conversationId}/messages
- users/{uid}/memories
- users/{uid}/notifications
- clubs/{clubId}/members、join_requests、knowledge、announcements、timetables、audit_logs
- clubs/{clubId}/bands/{bandId}/members、join_requests、knowledge、events、equipment、troubles。旧案の `bandmaster_votes` は採用せず、Rulesで書込みを許可しない。

最初のドキュメントが書かれるまでは、Firestore Consoleに各空コレクションが表示されないのが正常です。

## アプリ実装の現状（2026-12-14）

実装ブランチの raimei-app/ には、次のクライアント機能を追加しています。
- UID-first Email/Password認証、プロフィール、部活参加申請/先生承認
- 個人会話の履歴保存、一覧、タイトル変更、アーカイブ
- 個人記憶、個人PDF原本の端末内保存/全ページ画像表示/原本書き出し/削除
- 部活/バンド共有知識、お知らせ、予定、個人通知
- バンド結成申請、加入申請（初代バンマス方針未決定中は申請/承認を停止）、機材カルテ、トラブル2軸/監査履歴、活動履歴。初代バンマス投票/自動選出は現行仕様に含めない。
- PBKDF2-SHA-256 + AES-256-GCMによる個人バックアップ（ローカルJSON / Firestore暗号化Vault）、UID一致確認付き復元、read-only会話アーカイブ
- PWA manifest / service workerのアプリシェルキャッシュ

現時点でAI応答は未接続。Gateway骨格は認証/入力検証までで、Provider呼び出しは AI_DISABLED のfail-closedを維持しています。バックアップは16〜128文字のパスフレーズでクライアント暗号化し、プロフィール・所属・共有データは含みません。会話履歴はread-only archiveとして戻し、通常のAIコンテキストには混ぜません。PDFは原本BlobをIndexedDBに保存し、PDF.jsでページ画像としてオンデマンド描画します。図・表・配線図・ページ配置を保持します。PDF本文を文字だけに変換する旧方式は削除し、Firestore側の個人/バンドPDF pathもRulesで拒否しています。現在は端末内のみで、別端末同期・バンド共有・AIによる図表自動解釈は未実装です。Service Workerはアプリシェル/静的JSのキャッシュのみで、Firestoreのデータ読み書きはオンライン必須です。

## 未完了
- 新規Firebase Project作成、Auth/Firestore実接続、Rules/Indexes本番デプロイ、GitHub Pages Authorized Domain、初期管理者/部活作成
- AI Provider選定、未成年利用条件・外部送信範囲・保持期間・費用審査、Gateway deploy / rate limit
- 写真/カメラ、音声入出力、VRM/3D、管理画面/監査の全体整備、通知生成、自動バックアップ運用
- iPhone Safariでのホーム画面追加/実機QA

Rules Emulatorの成功はテスト用demo Projectでの検証であり、実Firebase環境・iPhoneでの成功を意味しません。本番デプロイは別ゲートとして扱います。


## PDF視覚保持の補足
- 個人PDFは端末のIndexedDBに原本Blobとして保存。原本はFirebaseにアップロードしない。
- PDF.js 3.4.120で必要ページだけCanvasへ描画。画像をまとめて大量生成せず、ページ切替時に1枚ずつレンダリング。
- 100ページ/20MB/端末あたり100資料が現行上限。1ページ描画は約4.2M pixelsを上限に縮小。
- IndexedDBはブラウザ/端末内のみ。ブラウザのサイトデータ削除や容量整理で失われる可能性がある。現行暗号化バックアップにはPDF原本を含めない。
- バンド共有PDFは停止中。Firebase StorageはSparkで利用できずBlazeが必要なため、現状の無料優先方針では使わない。Cloudflare R2も無料枠はあるが課金契約/支払方法の登録が関係するため、無断で採用しない。
- Gemini APIは18歳以上を要求し、18歳未満がアクセスするアプリへの組み込みも規約上認められないため、現行RAIMEIのPDF視覚解析には使用しない。

## 暗号化バックアップの補足
- ローカル暗号化ファイルは暗号化前データ8MiBまで。
- Firestore Vaultは暗号文9MiBまで。Firestoreにはパスフレーズ/復号鍵/個人本文を保存しない。
- Vaultのメタデータ（日時、サイズ、暗号方式、分割数）は保存される。
- 同じFirebase Auth UIDでの復元のみ許可。異なるUIDへ移行する機能ではない。
- パスフレーズを忘れると復号できない。パスフレーズをアプリに保存する仕組みは設けていない。
- 55/39/8件は2026-12-14時点の歴史的テスト数。現行ブランチの最新テスト数は `RAIMEI_WORK_LOG_CURRENT.md` を参照。Emulatorのsynthetic fixture合格は実Firebase運用実績ではない。


## 2026-12-23 role-separated administrator site update

- The administrator site is the intended management entrypoint; do not create a teacher account just to bootstrap Raimei.
- Legacy `light_admins/{uid}` role mapping is explicit: missing role / `developer` / `system_admin` = System Admin; enabled `teacher` = club-only manager; disabled/unknown role = denied.
- Teacher role cannot receive System Admin through a stale `system_admins/{uid}` grant. Rules and the standalone management adapter both enforce this precedence.
- Teacher view is limited to the two club-operations cards; developer-only private-data, AI/provider, and technical panels are hidden and not loaded on teacher login. Client visibility is not a security boundary; exact existing Firestore Rules still need review and Emulator verification before release.
- No account was created, no Firebase documents changed, no Rules deployed, and no real operation/pilot/iPhone test has occurred.
