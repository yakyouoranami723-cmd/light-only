# ライメイ Firebase セットアップ — 既存Project版

更新日: 2027-01-01  
対象Project: `light-65413`  
料金プラン: Firebase Spark  
Rules正本: `firebase/firestore.rules`

## 1. 最重要の前提

- **既存Firebase `light-65413` を継続利用する。新規Projectは作らない。**
- Firestore Rules本文はゼロから再設計した完全置換版を使う。overlayを追記する方式ではない。
- 既存Authアカウント/UID、既存Firestore文書・コレクション、Storageデータは削除・上書き・一括移行しない。
- 旧 `light_*` データは残すが、新Raimeiからは原則読まない。例外はログイン中本人の `light_admins/{uid}` を権限確認目的で1件読むことだけ。
- 旧バンド所属を新しい部活membershipへ変換しない。新membershipは明示的な申請と管理者承認で作る。
- 先生用Authアカウントや先生membershipを勝手に作らない。このセットアップスクリプトもAuthアカウントやmembershipを作らない。
- WorkerのGemma推論は別ゲート。AI有効化・Worker公開・Pages公開はこの手順に含めない。

## 2. 唯一のFirebase正本

`firebase/` にRules、schema、indexes、setup scripts、Emulator testsを集約した。

| ファイル | 用途 |
|---|---|
| `firestore.rules` | Firebase Consoleへ貼る完全なRules置換本文 |
| `firestore.indexes.json` | Firestore index定義 |
| `firebase.json` | Rules / indexes / Emulator参照 |
| `schema/manifest.json` | 現行Firestore pathとprivacy境界の台帳 |
| `scripts/prepare-existing-project.mjs` | 既存Projectの不足root文書をcreate-onlyで準備 |
| `scripts/grant-club-manager.mjs` | 既存System Adminが既存Auth UIDへ管理ロールを付与する任意スクリプト |
| `tests/firestore.rules.test.mjs` | Rules全文を読み込むFirestore Emulatorテスト |

## 3. 検証

必要環境はNode.js 24.12以上。

```bash
cd firebase
npm install --no-audit --no-fund
npm run check
npm run test:emulator
```

Emulator projectは `demo-raimei-firestore-rules`。本番Project ID `light-65413` へ接続しない。

## 4. 既存Projectの不足文書を調べる

このスクリプトはdry-runが初期値。実行にはApplication Default Credentialsと、既存 `light_admins/{uid}` が有効なSystem Admin（roleなし / system_admin / developer）のAuth UIDが必要。Teacher権限では実行できない。

```bash
export FIREBASE_PROJECT_ID="light-65413"
export CONFIRM_FIREBASE_PROJECT_ID="light-65413"
export EXISTING_SYSTEM_ADMIN_UID="既存System AdminのAuth UID"
export RAIMEI_CLUB_NAME="軽音楽部"
npm run prepare:existing-project
```

初期状態では読み取りと作成計画表示だけで、Firestoreへの書き込みはしない。作成対象は不足時の次の3文書だけ。

- `system/config`
- `system/schema`
- `clubs/light-music-club`（結成期間は初期値 `closed`）

既存文書があればそのまま保持する。不整合があれば上書きせず停止する。適用は出力と対象を確認した後、次の明示tokenを追加して再実行した場合だけ。

```bash
export APPLY_EXISTING_PROJECT_SETUP="APPLY_NONDESTRUCTIVE_EXISTING_PROJECT_SETUP"
npm run prepare:existing-project
```

このscriptは旧コレクションの読取・更新・削除、Authアカウント作成、個人profile作成、club membership作成を行わない。

## 5. Firestore Rulesの置き換え

1. Firebase Consoleで対象が `light-65413` であることを確認する。
2. 現在公開中Rulesをローカルへバックアップする。これはロールバック用であり、この新Rulesへ混ぜない。
3. このリポジトリの `firebase/firestore.rules` 全文をFirestore Rules画面へ貼り、置き換える。
4. 保存・公開はEmulatorテスト結果とdiffを確認したうえで、Project所有者が別途判断する。このPRやGitHub ActionsはRulesを公開しない。

**置換後も旧Firestoreデータ自体は消えないが、旧Light OS用collectionは新Rulesで読めなくなる。** 旧アプリを再び使う必要が生じた場合は、事前バックアップしたRulesへ戻す。データを移行する場合は別の設計・承認・テストが必要。

## 6. ロールと利用範囲

- 旧 `light_admins` の有効なSystem Admin（role未設定 / system_admin / developer）はSystem Adminとして扱う。
- 旧 `light_admins` の `teacher` は部活運営権限のみ。System Admin権限は付与しない。
- 新 `system_admins/{uid}` もAdmin SDK管理。クライアントから変更できない。
- 旧role文書は本人UIDのgetのみ。list・他人の文書・作成/更新/削除は禁止。
- 承認前でも自分のprofile、記憶、会話履歴の閲覧、暗号化backupは本人の範囲で利用可能。
- 新しいAI会話の作成とuser message送信は、`clubs/light-music-club/members/{uid}.status == active` が必須。
- 旧バンド所属だけでは新membershipやAI利用権限は付与されない。

## 7. 未実施のこと

Firebase Consoleでの本番Rules公開、既存Projectへのcreate-only setup適用、Firebase Web App設定/App Check/Gateway URL入力、Cloudflare Worker公開・Gemma実推論・AI有効化、GitHub Pages公開、iPhone Safari / ホーム画面PWA受入、学校・先生との利用合意と試用は未実施。
CI / EmulatorがPASSしても、本番Project接続・実AI・iPhone受入完了とは扱わない。
