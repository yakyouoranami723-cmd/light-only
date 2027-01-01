# Firestore Rules 再構築・リポジトリ整理計画

更新日: 2027-01-01
対象基点: `raimei/app-rebuild-2026-12-14`
基点 commit: `ec502a3b39e4c22364d61ee392bb828d5e6d10d8`
作業 branch: `work/team-c/C-003-firestore-rules-rebuild`
状態: 設計・現行実装棚卸し中（Rules書換え・Emulator検証前）

## 1. 今回の正しい前提

- Firebase project は既存の `light-65413` を継続する。Spark 無料枠を維持する。
- Firestore Security Rules の本文・構成・フォルダ分類はゼロから再設計してよい。既存Rules本文を残す/overlayで継ぎ足す方針は採用しない。
- ただし、既存Firebase Authユーザー、UID、Firestore文書、`light_*` コレクション、Storageデータは削除・上書き・一括移行しない。
- 旧版Authは既存Auth UIDへのログイン互換に限る。旧プロフィール・旧記憶・旧バンド所属は新データへ移行しない。
- 旧 `light_admins/{uid}` は、本人の既存ロール確認に必要な最小読取だけを残す。TeacherをSystem Adminへ昇格させない。
- 新しい部員資格は `clubs/{clubId}/members/{uid}` の明示承認で付与する。旧 `light_band_members` 等は新membershipとして扱わない。
- 部員承認前は個人プロフィール・個人記憶・個人バックアップの範囲に限る。Light/Otoの新規会話作成・送信・再試行は不可。Rulesでも防ぐ。
- 本番Rules公開、Firestore実データ書込、Worker公開、AI有効化、Pages公開、PR #4 mergeはこの作業に含めない。

この方針により、現在公開中Rulesの全文を貼り合わせることは完成条件ではない。既存Rulesのバックアップは公開前にFirebase Consoleで利用者側が保管するが、新しい正本は新設する。

## 2. 現在のリポジトリ構成で確認した問題

現行treeではFirebase関連が次の2系統に分かれている。

- `fresh-firebase/`: 新規空DB向けのRules全文、manifest、Emulator tests、空DB bootstrap。
- `existing-project-rules/`: 既存Rulesに追加するoverlay、composer、synthetic legacy fixture、private-source runner。

今の要件は既存 `light-65413` へ新しいRaimei namespaceを構築する一つの方式であり、この二重構成・新規Projectというフォルダ名は誤解を生む。**Firebase設定・Rules・schema・scripts・testsを一つの `firebase/` に統合**し、overlay/composer方式は現行の運用経路から外す。

アプリとGatewayの公開パスを壊さないため、最初の整理では `raimei-app/` と `raimei-gateway/` の配置は変更しない。トップレベルの公開入口 `index.html` / `admin.html` もパス互換を別途検証するまで動かさない。現行URLを壊す大移動はしない。

## 3. 現行アプリから確認したFirestore path inventory

### Global

- `system/config` — 認証済みクライアントの設定読取。
- `system/schema`, `system/bootstrap` — setup / schema metadata。通常クライアント書込不可。
- `system_admins/{uid}` — System Admin grant。クライアント書込不可、Admin SDK管理。
- `light_admins/{uid}` — 旧管理ロール確認。本人のgetのみ、list/writeは禁止。
- `raimei_avatar_config/main`
- `raimei_avatar_files/{role}` と `chunks/{chunkId}`

### Per-user: `users/{uid}`

- profile document
- `preferences/{preferenceId}`
- `conversations/{conversationId}`
  - `messages/{messageId}`
- `memories/{memoryId}`
- `memory_suppressions/{suppressionId}`
- `memory_suppression_state/{memoryId}`
- `notifications/{notificationId}`
- `conversation_archives/{archiveId}`
  - `messages/{messageId}`
- `backups/{backupId}`
  - `chunks/{chunkId}`
- `documents/{documentId}/chunks/{chunkId}` は現時点でvisual-preserving storage未実装のためdeny。

### Club: `clubs/{clubId}`

- root club config
- `members/{memberUid}`
- `join_requests/{requestUid}`
- `band_requests/{requestId}`
- `knowledge/{knowledgeId}`
- `announcements/{announcementId}`
- `history/{historyId}`
- `timetables/{entryId}`
- `audit_logs/{logId}`
- `bands/{bandId}`
  - `members/{memberUid}`
  - `join_requests/{requestUid}`
  - `knowledge/{knowledgeId}`
  - `events/{eventId}`
  - `equipment/{equipmentId}`
  - `equipment_proposals/{proposalId}`
  - `troubles/{troubleId}/updates/{updateId}`
  - `documents/{documentId}/chunks/{chunkId}` は現時点でdeny。

Firestore REST経由のGatewayは `clubs/{clubId}/members/{uid}` と `users/{uid}/conversations/{conversationId}/messages` をID tokenで再検証する。AI応答保存はWorkerのAdmin SDK経路であり、Rulesによるクライアント許可とは分ける。

## 4. 現時点で確認した具体的な不整合

1. **旧管理ロール読取の欠落**  
   `admin-site.js` は `system_admins/{uid}`、club membership、`light_admins/{uid}` を `Promise.all` で読む。一方、現行Rules全文には `light_admins` match がない。旧grant読取だけがpermission-deniedになると管理者判定全体が失敗する。

2. **画面の旧ロール判定とRulesの不一致**  
   `legacy-admin-role.js` は `enabled == true` かつ roleが未設定/`system_admin`/`developer` をSystem Admin、role=`teacher`をTeacherと判定する。画面側は旧Teacherをclub managerとして扱うが、現行Rulesの `clubManager()` は新membershipの `teacher`/`club_admin` と新 `system_admins` しか見ない。画面上Teacherでも更新が拒否され得る。新Rulesでは旧ロールを厳密に分け、Teacherはclub運営権限だけ、System Adminは既存の定義どおりとする。

3. **承認前チャットのRules gate不足**  
   PWAとGatewayはactive membershipを要求するが、現行Rulesのconversation create / user message createにactive membership gateがない。直接Firestore APIを使えば、未承認ユーザーが会話文書やuser messageだけを作れる。新規会話作成とuser message作成にもactive membershipを要求し、personal memory/backupのowner-only操作は維持する。

4. **schema manifestの欠落**  
   実コードとRulesに存在する `equipment_proposals` が現在のmanifestのbands subcollection一覧にない。正本manifestとRules/testsを一致させる。

5. **新規Project用手順が残存**  
   現行 `bootstrap-firestore.mjs` は空DBを要求し、`light-65413` を明示拒否する。現在のセットアップ手順としては不適切。既存Project用のcreate-only準備手順に置き換えるか、利用経路から明確に隔離する。既存データを消す/書換えるスクリプトは追加しない。

これらは現在取得できたGitHubコードからの静的確認。Emulator検証前のため、Rules動作合格とは扱わない。

## 5. 新しい正本の置き方

目標:

```
firebase/
  firebase.json
  .firebaserc
  firestore.rules
  firestore.indexes.json
  package.json
  README.md
  schema/
    manifest.json
  scripts/
    ensure-existing-project-basics.mjs
  tests/
    firestore.rules.test.mjs
    setup-policy.test.mjs
```

- `firebase/firestore.rules` が唯一のデプロイ候補。
- overlay/composer/private-rules-input/synthetic-legacy-baseという分岐は撤去する。
- 未許可パスは明示的default-deny。
- 旧 `light_*` データは保持されるが、新Raimeiからは原則読取不可。例外は本人の `light_admins/{uid}` getだけ。
- Rules positive/negativeテストは同じ唯一のRules全文をFirestore Emulatorへ読み込んで実行する。
- setup scriptはproject IDを `light-65413` に固定確認し、既存docを絶対に上書きしないcreate-only方式。Dry-runが既定で、Applyは個別の明示トークンを要求する。

## 6. 段階検証ゲート

- Gate 0: 基点HEAD、open PR、既存ワークツリーの所有範囲を確認（完了）。
- Gate 1: 現行App/Gatewayのpath・role・transaction inventoryを確定。
- Gate 2: 新しい単一Rules全文・schema manifestを作成。
- Gate 3: Emulator positive/negative tests（本人/他人、未承認/承認済み、別club/別band、Teacher/System Admin/一般部員/未ログイン、atomic writes）。
- Gate 4: AppとRulesのpath契約テスト、全CIを同一HEADで確認。
- Gate 5: フォルダ参照、README、workflow、旧手順の残存検索を実施。
- Gate 6: 完全なRules全文、folder tree、差分、テスト結果、利用者側手順を提示。

CI合格はEmulator合格のみを示す。本番ConsoleのRules公開や実機受入を意味しない。

## 7. Implementation checkpoint — 2027-01-01

- Canonical Rules now include self-only `light_admins` get, exact legacy System Admin / Teacher role mapping, active-membership gates for client conversation creation and user messages, and a final default-deny rule.
- CI on `6aa2e819cdc088581dc88441c52bbedb2be9d3e3` passed 106/106. This run included the current Rules tests plus historical synthetic overlay/reference policy tests.
- Follow-up test commit `e9290aa597d54a4700b7cb80f23235b3e79dff81` adds list-denial, disabled/unknown legacy-role denial and pre-approval encrypted backup creation. Its CI still needs confirmation.
- Firebase source consolidation to one `firebase/` folder is underway; the fresh/overlay split will be retired from active use.
- No live Firebase writes, Rules publication, Worker deploy, AI activation, Pages publication or merge occurred.


## 8. Canonical folder and CI result — 2027-01-01

- Consolidated the Firebase code into `firebase/` and removed the split `fresh-firebase/` + `existing-project-rules/` active paths.
- Exact task commit: `fefc9dda4eba9691363816bb264b6ea1c9e866c4`.
- GitHub Actions run `53096950044`: setup script syntax check PASS; canonical Firestore Emulator **66/66 pass** (59 Rules + 4 setup policy + 3 manager grant policy).
- No live data write, Rules deployment, Worker deploy, AI activation, Pages publish or merge.
