# 【失効・実行禁止】Clean Start手順ではありません

2027-01-01時点の本人決定では、既存Firebase `light-65413` を維持します。この文書にある「新規Firebase作成」「旧Projectを接続しない」「新Rules全文で置換」「Bootstrap/初期部活作成」の手順は、現在の決定と矛盾するため**すべて実行禁止**です。

現行の停止・再開条件は、リポジトリ直下の `FRESH_FIREBASE_START_HERE.md` を参照してください。ここに記載された設定値入力、Console操作、Rules公開、Bootstrapは行わないでください。本文は過去のClean Start案を監査可能な形で残したもので、現行手順ではありません。

---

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
- 旧プロジェクトのデータは「消す」のではなく、そのまま触らずに残す。ライメイから参照もしない。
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

Rulesファイル名は `firestore.rules` のまま。これは `firebase.json` が参照する正式なファイル名なので、別名にしてはいけない。Firebase Consoleへ貼るときは、ファイルの一部分やoverlayではなく、`fresh-firebase/firestore.rules` の全文で置き換える。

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

コピー元: `fresh-firebase/firestore.rules`

このファイルは新規DB用の完全版。既存Rulesへの追記用overlayではない。公開前には必ずProject IDが新しいライメイ専用プロジェクトであることを確認する。

## 4. Rulesと初期化スクリプトをローカルで検証する

必要環境はNode.js 24.12以上。実行するのはローカルのFirestore Emulatorだけで、実Firebaseには接続しない。

```bash
cd fresh-firebase
npm install --no-audit --no-fund
npm run check:setup
npm run test:emulator
```

CIでの成功はRulesロジックの検証であり、実プロジェクトのAuth・公開設定・iPhone Safari動作を検証したことにはならない。

## 5. アプリにFirebase Web設定を入れる

`raimei-app/firebase-config.js` の空欄へ、今回新規作成したFirebase Web Appの値を入れる。サービスアカウント秘密鍵、Admin SDK秘密鍵、Worker秘密情報は絶対にここへ入れない。

## 6. 最初のSystem Adminを作る

最初の管理者は新しいFirebase Authentication上に作成したEmail/Passwordユーザー1名。Firebase ConsoleのAuthentication → Usersから作成し、そのUIDを控える。Admin SDKを使う環境でApplication Default Credentialsを設定する。サービスアカウント秘密鍵をGitHubへ置かない。

```bash
cd fresh-firebase
gcloud auth application-default login
export FRESH_FIREBASE_PROJECT_ID="新しいProject ID"
export CONFIRM_FRESH_FIREBASE_PROJECT_ID="新しいProject ID"
export INITIAL_SYSTEM_ADMIN_UID="新しいAuthユーザーのUID"
npm run bootstrap
```

## 7. 最初の部活を作る

Bootstrap完了後、同じ新Project IDと初代System Admin UIDを使う。新DBの部活ルート文書だけを作成する。

## 8. アプリとAIの現状

- アプリはiPhone向けPWA。Chromebookは開発用。
- Vanilla JavaScript構成。Reactは使用しない。
- AIモデル指定はCloudflare Workers AI `@cf/google/gemma-4-26b-a4b-it`。Gatewayはfail-closedで未有効化。

## 9. まだ実施していないこと

新Firebase作成、Rules公開、Bootstrap、Workerデプロイ、AI有効化、Pages公開、iPhone実機試験は未実施。実運用開始とは扱わない。
