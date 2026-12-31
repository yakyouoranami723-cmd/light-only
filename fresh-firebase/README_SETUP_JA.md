# ライメイ Firebase セットアップ — Clean Start

更新日: 2027-01-01  
対象リポジトリ: `yakyouoranami723-cmd/light-only`  
対象ブランチ: `raimei/app-rebuild-2026-12-14`  
対象PR: Draft #4（未マージ）

## 0. 今回の大前提

**ライメイは専用の新しいFirebaseプロジェクトで、空の状態から開始する。**

- 旧Firebase `light-65413` は接続しない。既存のデータやRulesを変更・削除しない。
- 旧アカウント、旧userKey、旧プロフィール、旧会話、旧記憶、旧写真、旧アバター、旧バンド、旧部史、旧バックアップは一切移行しない。
- 旧データのインポート、移行、復元、同期、互換ログインは行わない。
- 旧プロジェクトへ向けた互換Rules、旧管理者権限の橋渡し、旧データ閲覧・バックアップ画面は、このブランチの有効な構成から除外している。
- 旧プロジェクトのデータは「消す」のではなく、**そのまま触らずに残す**。ライメイから参照もしない。
- 新しいFirebase Project IDとWeb App設定はまだ確定していないため、アプリ設定値は空欄のまま。適当な値を入れない。

過去の「既存Firebase互換」手順は廃止。この文書だけを現行手順として扱う。

## 1. 使用ファイルと名前

| ファイル | 用途 |
|---|---|
| `fresh-firebase/firestore.rules` | 新FirebaseへコピーするRules全文 |
| `fresh-firebase/firestore.indexes.json` | Firestoreの複合インデックス定義 |
| `fresh-firebase/firebase.json` | Rules・Indexes・Emulatorの参照先 |
| `fresh-firebase/schema/manifest.json` | 新DBのコレクション設計台帳 |
| `fresh-firebase/scripts/bootstrap-firestore.mjs` | 空DBへの初期設定と初代System Admin登録 |
| `fresh-firebase/scripts/create-initial-club.mjs` | 最初の部活ルート文書の作成 |
| `fresh-firebase/tests/firestore.rules.test.mjs` | 新RulesのEmulatorテスト |
| `raimei-app/firebase-config.js` | Firebase Web Appの公開設定値 |
| `raimei-app/gateway-config.js` | Cloudflare Workerの公開URL設定 |

Rulesファイル名は `firestore.rules` のまま。これは `firebase.json` が参照する正式なファイル名なので、別名にしてはいけない。Firebase Consoleへ貼るときは、ファイルの一部分やoverlayではなく、**`fresh-firebase/firestore.rules` の全文で置き換える**。

## 2. 新しいFirebaseプロジェクトを作る

Firebase Consoleでライメイ専用の新規プロジェクトを作成する。既存の `light-65413` を選ばない。

プロジェクト作成後に以下を設定する。

1. AuthenticationでEmail/Passwordを有効化する。
2. Cloud Firestoreを作成し、利用リージョンを決める。
3. Firebase Web Appを1つ登録する。
4. AuthenticationのAuthorized domainsに、実際にアプリを公開するドメインを追加する。GitHub Pagesを使う場合は `yakyouoranami723-cmd.github.io` を登録する。
5. Firebase Web Appの設定から `apiKey`、`authDomain`、`projectId`、`appId` を控える。

**旧Project IDや旧Web App設定はコピーしない。**

## 3. Rulesを登録する

Firebase Console → Firestore Database → Rulesを開き、既存内容を新規プロジェクト用のRules全文で置き換える。

コピー元:

`fresh-firebase/firestore.rules`

GitHub上のファイル:
https://github.com/yakyouoranami723-cmd/light-only/blob/raimei/app-rebuild-2026-12-14/fresh-firebase/firestore.rules

このファイルは新規DB用の完全版。既存Rulesへの追記用overlayではない。公開前には必ずProject IDが新しいライメイ専用プロジェクトであることを確認する。

## 4. Rulesと初期化スクリプトをローカルで検証する

必要環境はNode.js 24.12以上。実行するのはローカルのFirestore Emulatorだけで、実Firebaseには接続しない。

```bash
cd fresh-firebase
npm install --no-audit --no-fund
npm run check:setup
npm run test:emulator
```

CIでも同じく新RulesのEmulatorテストを実行する。テスト成功はRulesロジックの検証であり、実プロジェクトのAuth・公開設定・iPhone Safari動作を検証したことにはならない。

## 5. アプリにFirebase Web設定を入れる

`raimei-app/firebase-config.js` の空欄へ、今回新規作成したFirebase Web Appの値を入れる。

```js
export const firebaseConfig = Object.freeze({
  apiKey: "新プロジェクトのWeb API Key",
  authDomain: "新プロジェクトのAuth Domain",
  projectId: "新プロジェクトのProject ID",
  appId: "新プロジェクトのApp ID",
  appCheckSiteKey: ""
});
```

サービスアカウント秘密鍵、Admin SDK秘密鍵、Worker秘密情報は絶対にここへ入れない。Firebase Web API設定値はクライアント公開情報だが、RulesとAuthで権限を保護する必要がある。

App Checkを有効化する場合は、新しいWeb App用のreCAPTCHA Enterprise site keyを設定し、App Check側の登録と実際のEnforcement状態を確認してから有効化する。旧Projectのsite keyを流用しない。

## 6. 最初のSystem Adminを作る

最初の管理者は新しいFirebase Authentication上に作成したEmail/Passwordユーザー1名。Firebase ConsoleのAuthentication → Usersから作成し、そのUIDを控える。

Admin SDKを使う環境でApplication Default Credentialsを設定する。サービスアカウント秘密鍵をGitHubへ置かない。

```bash
cd fresh-firebase
gcloud auth application-default login

export FRESH_FIREBASE_PROJECT_ID="新しいProject ID"
export CONFIRM_FRESH_FIREBASE_PROJECT_ID="新しいProject ID"
export INITIAL_SYSTEM_ADMIN_UID="新しいAuthユーザーのUID"

npm run bootstrap
```

初期化スクリプトの安全策:

- Project IDの2項目が完全一致しない場合は停止。
- `light-65413` は明示的に拒否。
- Authに存在しないUID、Email/Password以外のユーザーは拒否。
- Firestoreにルートコレクションが1つでもあれば停止し、既存文書を上書きしない。
- 既に同じ初期化マーカーがあれば再書込みせず終了する。
- 書き込むのは `system/config`、`system/schema`、`system/bootstrap`、`system_admins/{uid}` の4文書だけ。
- 旧データの検索・移行・復元・削除は行わない。

System Adminと先生の役割は別。初代System Adminを自動で先生扱いにしない。今回、先生用Authアカウントやteacher membershipを先行作成する必要はない。

## 7. 最初の部活を作る

Bootstrap完了後、同じ新Project IDと初代System Admin UIDを使う。

```bash
export FRESH_FIREBASE_PROJECT_ID="新しいProject ID"
export CONFIRM_FRESH_FIREBASE_PROJECT_ID="新しいProject ID"
export INITIAL_SYSTEM_ADMIN_UID="新しいAuthユーザーのUID"
export INITIAL_CLUB_ID="light-music-club"
export INITIAL_CLUB_NAME="軽音楽部"

npm run create:club
```

このスクリプトは `clubs/light-music-club` のルート文書だけを新規作成する。既に存在する場合は上書きせず停止し、System Adminをteacherへ変更せず、先生アカウントや部員プロフィールも作らない。

`light-music-club` は新DBで使う部活IDであり、旧Firebaseのデータ参照を意味しない。

## 7-A. バンド結成申請期間

新規部活の初期値は `bandFormationWindow: "closed"` です。先生またはSystem Adminが管理サイトから明示的に開閉します。

- `year1_first_half`: 1年生前期
- `year1_second_half`: 1年生後期
- `year2_plus`: 2年生以降
- `closed`: 受付停止

申請時と承認時の両方で期間を確認します。申請後に期間が変わった場合、その申請は承認できません。進級だけでバンドを自動再編せず、2年生から3年生へ進級しても自動リセットしません。

## 7-C. 先生・部活管理者の権限付与

先生本人が管理サイトでEmail/Passwordアカウントを作成し、Firebase AuthenticationでUIDを確認します。アカウントを作成しただけでは管理権限はありません。初代System AdminがUIDを確認して、次のAdmin SDKスクリプトで新Raimeiの部活管理membershipだけを追加します。

```bash
cd fresh-firebase
gcloud auth application-default login

export FRESH_FIREBASE_PROJECT_ID="新しいProject ID"
export CONFIRM_FRESH_FIREBASE_PROJECT_ID="新しいProject ID"
export INITIAL_SYSTEM_ADMIN_UID="初代System AdminのUID"
export TARGET_MANAGER_UID="先生本人のAuth UID"
export MANAGER_ROLE="teacher"
export INITIAL_CLUB_ID="light-music-club"

npm run grant:club-manager
```

- 付与可能なロールは `teacher` / `club_admin`。System Adminの権限は付与できません。
- 実行者のSystem Admin権限、両Authアカウントの存在・有効状態・Email/Passwordプロバイダー、部活の存在を検証します。
- 既に同じロールが有効ならno-op。別ロールや無効状態など既存membershipと衝突したら、上書きせず停止します。
- Authアカウント、個人プロフィール、他のデータは作成・変更しません。
- UIDは本人のログインアカウントをFirebase Consoleで確認して使い、推測しないでください。

## 8. アプリとAIの現状

- アプリはiPhone向けPWA。Chromebookは開発用。
- Vanilla JavaScript構成。Reactは使用しない。
- Firebase AuthのUIDが新しいユーザー内部ID。旧userKey/合言葉ログインは廃止。
- 個人PDFの原本は端末内IndexedDBに保存し、Firestoreへアップロードしない。
- Light/Otoの人格IDはそれぞれ `light` / `oto`。表示名・アバターは後から管理できる。
- アバター保存先は新しい `raimei_avatar_config` / `raimei_avatar_files`。
- AIモデル指定はCloudflare Workers AI `@cf/google/gemma-4-26b-a4b-it`。ただしGatewayはfail-closedで、AIはまだ有効化していない。
- `raimei-app/gateway-config.js` のWorker URLは未設定。Worker公開・AI有効化はこのセットアップとは別作業。
- 先生の承認前はAI会話の新規作成・送信・再試行を許可しない。
- 初代バンマス方針は未確定状態を維持。投票・自動選出は実装せず、確定前はバンド加入承認を止める。

## 9. まだ実施していないこと

2026-12-31時点で、以下は未実施。

- Firebase新規プロジェクトの作成・Web設定入力
- Rulesの実プロジェクトへの貼り付け・公開
- Bootstrapと初期部活作成
- Workerのデプロイ、AI有効化、実際のGemma推論
- GitHub Pagesへの新ブランチ公開
- iPhone実機でのAuth・Firestore・PWA受入テスト
- 学校・先生との情報取扱い確認と部内試用

**このファイルの手順を実行するまでは、実運用できる状態とは扱わない。** 旧Firebaseのデータは引き続き触らない。
