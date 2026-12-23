# 新規Firebaseプロジェクト セットアップ

**旧データ移行なし／旧ログイン廃止／新規環境専用**

## 設計方針
- 既存の light-65413 は使わず、新しいFirebase Project IDを使う。
- Sparkプラン、GitHub Pages、Email/Password Auth、Cloud Firestoreを基本にする。
- Cloud Functions、Cloud Storage、Firebase Hostingは初期基盤では使わない。
- Firebase Auth UIDを唯一のユーザー内部IDとする。パスワードをFirestore・localStorage・画面へ保存しない。
- 個人会話・個人記憶は本人だけが閲覧できる。先生・管理者に個人会話を自動公開しない。
- 旧アカウント、旧userKey、旧記憶、旧写真、旧部史は移行しない。
- 添付ファイルとrelated共有scopeは初期状態で無効。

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

## 初期DB構造
- system/config、system/schema、system/bootstrap
- system_admins/{uid}
- users/{uid}/preferences
- users/{uid}/conversations/{conversationId}/messages
- users/{uid}/memories
- users/{uid}/notifications
- clubs/{clubId}/members、join_requests、knowledge、announcements、timetables、audit_logs
- clubs/{clubId}/bands/{bandId}/members、join_requests、knowledge、events、equipment、troubles、documents

最初のドキュメントが書かれるまでは、Firestore Consoleに各空コレクションが表示されないのが正常です。

## 未完了
このパッケージはFirebase AuthとFirestoreの土台です。Light/Otoのチャット画面、モデル接続、音声、添付、アバター、管理UIはまだ含みません。RulesのEmulatorテストが成功するまで本番デプロイは完了扱いにしません。
