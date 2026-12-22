# 既存 light-65413 Firestore Rules 照合結果（2026-12-22）

## 対象
- 対象Firebase project: `light-65413`
- 対象: ユーザーがFirebase Consoleの Firestore Database → Rules からコピーした、現在公開中のRules全文
- 開発側: `raimei/app-rebuild-2026-12-14` / Draft PR #4
- この文書はRulesの照合メモ。公開中Rules本文、ユーザーデータ、Auth UID、秘密情報はrepoへ複製しない。
- この確認によってFirebase Console上のRulesは変更していない。デプロイ・実Firestore接続・データ変更も行っていない。

## 結論

受領したRulesは旧mainの `light_*` コレクションを保護する現行ルールで、新branchの `users/{uid}` / `clubs/{clubId}/...` を許可するルールは含まれていない。末尾のcatch-allが未定義パスを拒否するため、**今のまま新branchを既存projectへ接続しても、新プロフィール作成・プロフィール読込・個人会話・個人記憶・部活参加申請などの新path操作はSecurity Rulesで拒否される**。

一方、旧Rules内の各 `light_*` matchは保持すべきであり、`fresh-firebase/firestore.rules` を既存Rulesの代わりにデプロイしてはいけない。

## 実際のpath照合

| 新branchの操作 | Firestore path | 現行Rulesでの判定 |
|---|---|---|
| 通常/旧版ログイン後のprofile read/create/update | `users/{uid}` | 明示matchなし。拒否 |
| 個人会話の作成・一覧・更新 | `users/{uid}/conversations/{conversationId}` | 明示matchなし。拒否 |
| user messageの追加/読込 | `users/{uid}/conversations/{conversationId}/messages/{messageId}` | 明示matchなし。拒否 |
| 個人記憶のCRUD | `users/{uid}/memories/{memoryId}` | 明示matchなし。拒否 |
| club membership / join request | `clubs/light-music-club/members/{uid}`, `clubs/light-music-club/join_requests/{uid}` | 明示matchなし。拒否 |
| club knowledge / announcements / timetable | `clubs/light-music-club/{collection}/{id}` | 明示matchなし。拒否 |
| band / band membership / votes / join requests | `clubs/light-music-club/bands/{bandId}/...` | 明示matchなし。拒否 |
| band knowledge / events / equipment / troubles | `clubs/light-music-club/bands/{bandId}/{collection}/{id}` | 明示matchなし。拒否 |
| system admin grant read | `system_admins/{uid}` | 明示matchなし。拒否 |

上記はrepoの現行client実装が使うpathと、受領Rulesのmatch構造の照合。Firestore内に既存ドキュメントがあるかどうかは未確認。

## 既存Rulesを壊さず統合する設計方針

1. 既存の `light_*` match、helper、catch-allを削除・置換しない。
2. 新しい `users/{uid}` と `clubs/{clubId}` のmatchを追加する。Firestore Rulesは複数matchのallowがOR評価されるため、既存matchへの上書きではなく別pathの追加で構成する。
3. helper名 `signedIn()` は既存定義があるため二重定義しない。新規helperは既存名と衝突しない名前にする。
4. 新しい管理者判定は、新branchの `system_admins/{uid}` に加えて、既存の `isAdmin()`（enabledな `light_admins/{uid}`）を管理者権限の橋渡し候補として扱う。ただし、client側の管理画面判定も別途整合させる必要がある。
5. `raimeiClub.id` は現在 `light-music-club` 固定。旧 `light_band_members` や `light_bands` からclub membershipへ自動変換・昇格しない。
6. club membershipは、新path上の明示的な承認記録を正本とする。自己申請はpendingまで、active化はclub managerの承認に限定する。
7. 新規Rulesの範囲は現行アプリで実際に使うprofile / conversation / memory / club / band pathsへ限定し、未実装機能まで一括解放しない。
8. `fresh-firebase/firestore.rules` は別用途の独立したRules一式であり、そのまま既存projectへデプロイしない。

## 追加で確認された運用上のブロッカー

- 新branchの `getOwnAccountState()` と管理画面コードは `system_admins/{uid}` または新しいclub membershipを見て管理者/先生を判定する。既存 `light_admins/{uid}` だけでは画面上の管理者判定が成立しない可能性がある。
- `system_admins` はclientから書き込めない設計。初期管理者と `clubs/light-music-club` / teacher membershipをどう安全にprovisionするか、Admin SDKを使う非公開・手動手順が必要。サービスアカウント資格情報をrepoやclientへ置いてはいけない。
- Worker Gatewayはactive club membershipを要求する設計。personal workspaceをclub承認前からどこまで使えるようにするか（特にAI応答を許可するか）は、Rulesだけでは解決しない別の認可方針。
- Firebase Web configは空、Worker未デプロイ、AI_ENABLED未設定のまま維持する。

## 現行Rulesで見つかった旧機能の注意点（今回変更しない）

- `canUseScope(data)` は `scopeType == 'club'` ならログイン済みでtrueになる。そのため `light_memory_files` / `light_images` / `light_relations` のclub scopeは、club membershipではなくFirebase Authログインを境界にしている。
- `light_history` のclub scope readも、ログイン済みであれば許可される条件になっている。
- `light_band_members` は本人によるcreate/updateが可能で、`isMemberOfBand` はdocument内のuid一致を確認するがstatus/roleを検証しない。この旧pathを新club membershipの根拠に使わない。
- これらは既存アプリの現行挙動に関わるため、この追加Rules案で範囲を拡張も変更もしない。旧データの保全と新機能の認可を分離し、旧Rules自体の改善は別レビューにする。

## Emulator検証の必須ケース

### 旧path互換
- 既存Rules本文をそのまま基礎に残し、旧 `light_users` / `light_bands` / `light_band_members` / `light_brains` / `light_memories` / `light_memory_files` / `light_history` に対する既存の許可/拒否が変化しないこと。
- disabled admin、別UID、未認証利用者が、旧pathの既存境界を越えないこと。

### 新profile / personal data
- own UIDによる `users/{uid}` create/get/update成功、other UIDによるread/write失敗。
- profileへrole/admin権限を追加する更新失敗。
- own conversation / user message / memoryは許可。other UIDは拒否。
- clientがassistant messageを作成・更新・削除する操作は拒否。assistant responseはWorker/Admin SDK側のみ。

### club / band
- self join requestはpendingのみ許可。別UIDの申請改ざん、自己承認、他人のmembership作成は拒否。
- managerによる承認は、join requestとmembershipの一貫した更新のみ許可。
- active club memberだけがclub共有情報を読めること。
- active band member / band master / club managerの境界をpositive/negativeの両方で確認。
- 旧 `light_band_members` が存在しても、新 `clubs/{clubId}/members/{uid}` のactive権限に自動変換されないこと。

## 次の作業順
1. このRules照合結果に基づく追加match/helperの差分案を作る（現行Rules本文そのものは公開repoへcommitしない）。
2. 現行Rules本文と差分をローカルの一時テスト入力として合成し、旧pathと新pathの両方をEmulatorで検証する。公開repoに実Rules全文や実データを残さない。
3. 初期管理者/teacher membershipのprovision手順と、Gatewayのactive membership gateを別々にレビューする。
4. テスト・差分・rollback手順が揃うまで、Firebase Consoleへの貼付け、Rules公開、Auth/Firestore本接続は実施しない。
