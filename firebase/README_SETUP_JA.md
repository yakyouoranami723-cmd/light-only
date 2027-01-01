> **セットアップ手順書 — 製品仕様の正本ではありません**
> 製品要件は `../RAIMEI_SPEC_INDEX.md` → `../RAIMEI_MASTER_SPEC.md` が唯一の正本です。この文書はFirebaseのセットアップ方法を説明します。仕様や公開許可が必要な場合はMasterと明示的な承認を確認してください。

---

# ライメイ Firebase 正式セットアップ

更新日: 2027-01-01  
対象Firebase: `light-65413`（Spark無料枠）  
正本: `firebase/`  
対象ブランチ: `raimei/app-rebuild-2026-12-14` / Draft PR #4

## 方針

既存Firebase `light-65413` を継続利用する。新規Projectは作らない。Firestore Rules本文とスキーマはライメイ用にゼロから再設計し、`firebase/firestore.rules` だけを唯一の正本とする。

Rulesを置き換えても既存Firestore文書やAuthアカウントは削除されない。ただし旧Light OSの `light_*` データは、本人UIDの `light_admins/{uid}` getを除き、ライメイのClient SDKからアクセス不可になる。旧プロフィール・会話・記憶・旧バンド等の移行や書換えは行わない。

## 1. 公開前バックアップ

Firebase ConsoleでProject IDが `light-65413`、プランがSparkであることを確認する。現在公開中のFirestore Rules全文を別ファイルに保存する。これは復旧用バックアップであり、新Rulesに合成する入力ではない。

## 2. Rules全文の置き換え

Firebase Console → Firestore Database → Rulesを開き、レビュー後に `firebase/firestore.rules` の**全文**で置き換える。overlay方式ではない。途中の一部分だけを追加しない。

- `light_admins/{uid}`: 本人のgetだけ許可。
- その他の旧 `light_*`: ライメイClientからアクセス不可。
- 個人データ: `users/{authUid}` 配下。
- 部活データ: `clubs/light-music-club` 配下。
- 所属承認: pending申請とrole=memberの作成を同一トランザクションで実行。
- teacher / club_adminの初回付与: 信頼されたAdmin SDK手順のみ。
- System Admin grantとassistant messageはクライアント書込不可。

Rules公開はユーザー自身がConsoleで実施する。CI成功は本番公開の自動許可ではない。

## 3. Emulator検証

Node.js 24.12以上:

```bash
cd firebase
npm install --no-audit --no-fund
npm run check:setup
npm run test:emulator
```

CIも同じ `firebase/firestore.rules` を検証する。synthetic fixtureへのoverlayテストや旧Rules合成処理は使用しない。

## 4. 既存Projectの初期設定（任意・dry-runが初期値）

既存の有効なSystem Adminが必要。旧 `light_admins` のroleが `system_admin` / `developer`、または新 `system_admins` に有効なgrantがあるAuth UIDに限る。旧teacherをSystem Adminへ昇格させる処理はない。UIDをチャットやGitHubへ貼る必要はない。

```bash
cd firebase
gcloud auth application-default login
export RAIMEI_FIREBASE_PROJECT_ID="light-65413"
export CONFIRM_RAIMEI_FIREBASE_PROJECT_ID="light-65413"
export RAIMEI_SYSTEM_ADMIN_UID="既存System AdminのAuth UID"
npm run bootstrap:existing
```

最初はdry-runのみ。作成予定の `system/config`、`system/schema`、`clubs/light-music-club` を確認する。適用すると決めた場合だけ次を設定し再実行する。

```bash
export RAIMEI_APPLY_EXISTING_SETUP="APPLY_NONDESTRUCTIVE_SETUP"
npm run bootstrap:existing
```

不足文書のみcreate-onlyで作成する。既存文書が想定と衝突する場合は停止し、上書きしない。Authユーザー・個人プロフィール・旧データの作成/移行/削除はしない。

## 5. Teacher / club_adminの付与

対象者自身の既存Firebase Authアカウントが必要。Authアカウントは作成しない。System AdminがAdmin SDK経由で実行する。

```bash
export RAIMEI_FIREBASE_PROJECT_ID="light-65413"
export CONFIRM_RAIMEI_FIREBASE_PROJECT_ID="light-65413"
export RAIMEI_SYSTEM_ADMIN_UID="System Admin UID"
export RAIMEI_TARGET_UID="付与対象者の既存Auth UID"
export RAIMEI_MANAGER_ROLE="teacher"
npm run grant:club-manager
```

create-only。既に同じ権限ならno-op、別ロールの所属文書があれば上書きせず停止する。秘密鍵やUIDをGitHubへ保存しない。

## 6. 実行条件

- 実行対象はiPhone PWA。Chromebookは開発用。Vanilla JS、React/Xcodeなし。
- モデルはCloudflare Workers AI `@cf/google/gemma-4-26b-a4b-it` 固定。
- AIは `AI_ENABLED=false` のまま。実Gateway・利用条件・学校側確認・iPhone受入を終えるまで有効化しない。
- 個人PDF原本はIndexedDBに保持し、Cloud Firestoreへ原本・抽出テキストを保存しない。
- PR #4はDraft/open/unmerged。Rules公開、実データ書込、Worker/Pages公開、AI有効化、mergeは別の明示的判断が必要。
