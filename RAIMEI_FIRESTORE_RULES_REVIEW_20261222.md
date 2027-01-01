> **歴史資料・現行仕様ではない — 参照順の固定**
> この文書は当時の判断・実装・進捗の証拠として保存しています。現行製品仕様の決定権はありません。読む前に `RAIMEI_SPEC_INDEX.md` と `RAIMEI_MASTER_SPEC.md` を参照してください。内容に相違がある場合はMasterを優先し、新しい本人決定があればMasterを先に更新してください。削除せず、履歴・証拠として保持します。

---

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

- 新branchの `getOwnAccountState()` と管理画面コードは、`system_admins/{uid}` / 新しいclub membershipに加え、本人の `light_admins/{uid}` が `enabled == true` の場合に旧admin grantとして認識する互換adapterを追加済み。Firestore overlay側も既存 `isAdmin()` を呼び出して新path上の管理者権限へ橋渡しする。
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

## 2026-12-22 追加overlay実装・CI検証（最新）

- `existing-project-rules/firestore.rules.overlay` は新helperを `raimei*` にnamespacingし、既存の `signedIn()` / `isAdmin()` と衝突させない。旧 `light_*` matchはoverlayに含めず、既存Rulesを維持する。
- `raimeiSystemAdmin()` は既存 `isAdmin()` とAdmin SDKが作成した `system_admins/{uid}` grantを橋渡しする。クライアントからsystem admin grantを書き込めない。
- `raimei-app/src/admin-compat.js` は本人UIDの `light_admins/{uid}` だけを読み、`enabled === true` の場合に限り旧admin grantを反映。
- `compose.mjs` は現行Rules全文を保持したまま、overlayをdocuments match内の**既存catch-all直前**へ挿入する。overlay単体・fresh Rules全体を既存projectへ置換しない。
- 旧Rulesの実本文はrepo外のprivate inputとして保持し、public repoへcommitしていない。今回の合成版は `/mnt/data/RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-22_LATEST.rules`（1,122行 / 60,907 bytes）。
- 合成前後の照合: 元Rulesのoverlay挿入点より前のprefixと後ろのcatch-all suffixを完全保持し、挿入部を外すと受領原文へbyte-for-byte復元できる。旧 `light_*` match 26個、helper群、最後のcatch-all denyを維持。
- 合成版の静的検査: brace/parenthesis/bracket balance、rules_version/service/documents match/catch-allが各1つであること、新規timetable write拒否、bandmaster vote pathとrole昇格経路の不許可を確認。
- バンド所属の初回付与は、申請承認とmember作成を同一transactionで行う。申請のないmanager作成、別UIDへの昇格、既存membership上書きは拒否。
- 初代バンマス制度は未決定。以前のメンバー投票→先生が最多得票者を確定する実装案を撤去し、新バンドは `masterElectionStatus: pending_policy`。決定まで初代master選出・役割昇格・新規バンド加入を停止する。既存のmasterがいるバンドの加入承認はatomicな申請/member作成条件を維持。
- 時間割は先生管理Google Sheetsが正本。アプリの書き込みUI/APIと新Rulesのwrite権限を停止し、read-only扱い。
- GitHub Actions（commit `03a8839`）: App **93/93 pass**、Gateway **28/28 pass**、Firestore Emulator **53/53 pass**。Rules EmulatorはCI用synthetic legacy fixtureを利用。ユーザー提供の実Rules全文そのものをEmulatorへ読み込ませた結果ではない。
- 実Rules全文 + overlay のEmulator検証は未実施。ローカルEmulator CLI取得はこの環境でタイムアウトした。Firebase Console上のRulesは未変更、実Firestore接続も未実施。

## 次の作業順

1. 既存Rulesと新Rulesの操作pathを照合し、CI testのpositive/negative coverageを継続追加。
2. 実Rules全文 + overlay のEmulator testを安全に実施できる環境が得られた段階で実行する。ユーザーに手動composer操作を要求しない。
3. 管理者/teacherの初期provision、Gatewayのactive membership gate、学校/プライバシー条件を別途レビューする。
4. 上記レビューとユーザーのバックアップ・差分確認を終えるまで、Firebase Consoleへの貼付け・publish、Firebase Web configの設定、Worker deploy、AI enableは行わない。


## 2026-12-23 follow-up

- The additive overlay was re-fetched from the latest CI artifact and composed with the exact private base supplied on 2026-12-22. The regenerated private output is `/mnt/data/RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-23_LATEST.rules` (1,170 lines; 68,463 bytes). The former claimed 2026-12-22 combined output was not present in the working container; this new file was built afresh.
- Static verification passed: the original published Rules text is byte-for-byte retained outside the insertion point; all 26 legacy `light_*` matches remain; wrapper/documents/catch-all counts are each one; delimiters balance; the additive rules are before catch-all; timetable writes and band vote paths remain disabled.
- Firestore Rules Emulator CI run `51216158044` passed **60/60** with the synthetic legacy fixture. Three additional equipment-correction tests cover proposal confidentiality/immutability, requiring a matching equipment write for approval, rejection without an equipment update, and atomic multi-field approval by a club teacher.
- Important: this is still not the exact user-provided full Rules base. The local environment could not run the exact private source because Node.js is 22.16 (< the repo's >=24.12 requirement), Firebase CLI is absent, and npm DNS retrieval failed. Exact-source Emulator verification is still a release blocker.
- Firebase Console Rules remain unchanged. Do not publish or paste the regenerated output until exact-source Emulator verification and user's backup/diff review are complete.


## 2026-12-23 final checkpoint (after work-log commit)

- Work log: `RAIMEI_WORK_LOG_20261223.md`.
- Latest Firestore Rules compatibility test commit: `7fae7f8339b956802a5d197fbf9f730d38dc6997`; GitHub Actions run `51216751822`: **62/62 pass, 0 fail** against the synthetic legacy fixture + current overlay. This includes five new equipment-proposal boundary tests. It is not a test of the exact private published Rules source.
- The private combined Rules were statically checked and remain outside the public repository. Exact-source Emulator verification is still blocked by the current execution environment (Node 22.16 vs required >=24.12; Firebase CLI absent; npm DNS `EAI_AGAIN`).
- **New product decision needed:** before club approval, the personal workspace's memory/PDF/backup/history areas are accessible, but opening a new personal conversation enables the composer while the Gateway rejects inference unless the user has active club membership. Decide whether AI conversation itself should be allowed before approval (then revisit the Gateway gate) or remain locked until approval (then align the UI). No change has been made pending user decision.
- PR #4 remains Draft/open/unmerged. Firebase/Worker/AI/Pages production actions remain untouched.


## 2026-12-23 user decision — AI chat requires club approval

- The user selected policy B: **Light/Oto AI conversations are available only after active club membership is approved.**
- Before approval, the personal workspace remains available for private PDFs, memories, backups, and conversation-history viewing. Existing conversations remain read-only; creating new AI conversations, sending messages, and retrying assistant replies are locked.
- `canUseAiChat({ membershipStatus })` in `raimei-app/src/access-policy.js` defines the gate. App UI and event handlers enforce it; the Gateway continues to require active club membership as a server-side authorization check.
- Opening a conversation before approval does not queue an unfinished user message for AI retry.
- UI notice explains the restriction; Service Worker shell cache was bumped from v10 to v11.
- App CI for code commit `284c9dff6c6566471dbb0bce17dba1eaa523d478`, run `51219608356`: **98/98 tests pass, 0 fail**, and `npm run check` passes.
- First App CI run `51219474938` exposed a missing membership guard in pending-reply recovery; it was fixed before the passing run. No unresolved App test failures remain at this checkpoint.
- This policy decision is unrelated to the future physical Light Driver / Denkyaku-inspired concept. No hardware or standalone Light/Oto architecture was introduced. Light and Oto names remain provisional.


## 2026-12-23 latest correction — band join approval guard

This entry supersedes older test counts and any earlier description that implies the first-bandmaster gate applies only to new requests.

- New band formation still leaves `masterUid: null` and `masterElectionStatus: "pending_policy"` until the user decides the first-bandmaster method. This policy remains **unresolved**; no vote or appointment path was introduced.
- New join-request creation was already denied while that state was pending. The audit found that a previously-created / stale pending request could still be approved by a club manager or System Admin.
- The approval branch in `existing-project-rules/firestore.rules.overlay` now independently requires `masterElectionStatus == 'elected'` and a non-empty `masterUid`. The rejection branch remains usable.
- Both the existing management site's `admin.html` queue and the student app's band-manager queue hide the Approve action while the first-master policy is pending, while retaining Reject. Both review handlers independently reject an approval, so this is not UI-only enforcement.
- A Rules Emulator regression test seeds a valid active club applicant and a stale pending request, verifies that the atomic approve+membership batch is denied, verifies rejection succeeds, and verifies no band membership document is created.
- App handler/UI regression tests were added. Service Worker cache name advanced from v19 to v20.

### Latest CI on code HEAD `1c23fce2de1897504d75ec9047d87f1db1814de8`
- App: **129/129 PASS**; push run `51239472210`, PR run `51239478960`.
- AI Gateway: **28/28 PASS**; PR run `51239478948`.
- Firestore Rules Emulator: **81/81 PASS**; push run `51239472217`, PR run `51239478963`.
- The Rules tests continue to use the synthetic legacy fixture plus additive overlay. They do not establish that the exact private, currently deployed Rules source has passed Emulator testing.
- The exact source and combined artifact were recorded in the earlier work session under `/mnt/data/RAIMEI_CURRENT_FIRESTORE_RULES_2026-12-22.rules` and `/mnt/data/RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-23_LATEST.rules`, outside the public repo. Their contents are not mounted in the current runtime. Do not substitute the November trial Rules or ask the user to reattach before exhausting the saved work areas and logs again.
- No Firebase Console Rules publish, live data/configuration write, Worker deploy, AI activation, Pages deploy, PR merge, actual operation, school trial, or iPhone acceptance test occurred. PR #4 remains Draft/open/unmerged.


## 2026-12-23 follow-up — align fresh and existing-project band join Rules

### Audit finding
- The current existing-project overlay was already blocking new band join requests unless the band's first-master policy was `elected`, and the review path now blocked stale approvals while pending.
- The fresh-project Rules template still had a parity gap: it allowed an old pending join request to be approved even while `masterElectionStatus == "pending_policy"`. Both the fresh and existing-project request-creation rules also checked that `masterUid` was a string but did not reject an empty string.
- The branch's fresh-project README still mentioned `bandmaster_votes` / first-master voting in its old 2026-12-14 implementation summary, despite that approach being an unapproved historical proposal.

### Changes
- `fresh-firebase/firestore.rules`: band join creation requires `masterElectionStatus == 'elected'`, a string `masterUid`, and `masterUid.size() > 0`; manager approval now requires the same three conditions. Rejection remains available while pending.
- `existing-project-rules/firestore.rules.overlay`: band join request creation now also rejects an empty master UID; its approval branch retains the elected/non-empty-master condition.
- Added fresh Rules Emulator regressions:
  1. A stale request cannot be approved while first-master policy is pending; rejection succeeds and creates no membership.
  2. A band with `masterElectionStatus: 'elected'` but an empty `masterUid` cannot accept a request.
- Added the empty-master creation regression to the existing-project overlay suite as well.
- Updated the historical feature inventory / current implementation note and the fresh-project README so first-master voting is clearly not current policy. Corrected older teacher-account provisioning notes: no teacher account/profile/membership is assumed or required for existing administrator-site use.

### Verification on code HEAD `1252fa689f1f1d0ec70b0b2ddef8368cd8a15b68`
- Firestore Rules Emulator CI run `51240270083`: **84 passed, 0 failed**. Both new pending-policy and empty-master regressions passed in the fresh Rules suite; matching empty-master regression passed in existing-project compatibility suite.
- App: **129/129 pass**, Gateway: **28/28 pass** from unchanged code HEAD `1c23fce2de1897504d75ec9047d87f1db1814de8`. This follow-up changed only Rules and Rules tests; no App/Gateway source changed.
- Latest docs-only commits on top of the tested code are `0090ac7e665c3db844e1bfdb7b1f5e5953d8d60b` and `3c253e7afa9c4b3f99f4f81cef9b995ec08e49aa`.

### Boundaries
- The 84 CI tests use the synthetic legacy fixture plus overlay, not the user's exact private, currently deployed Rules source. A fresh runtime check confirmed that the historical private source/combined output files are not mounted in `/mnt/data`; conversation-file listing is empty and Library search surfaced only older November test Rules. The old Rules must not be substituted. Continue trying to recover the exact December 22 source from the recorded private work area before asking the user; do not ask for re-upload now.
- No Firebase Console Rules publish, live data/config write, Worker deploy, AI activation, Pages deploy, PR merge, real operation, school/club trial, or iPhone acceptance test occurred. PR #4 remains Draft/open/unmerged.


## 2026-12-23 implementation — club-wide history / timeline

### Delivered on code HEAD `47010f15e5b24ab6c4562395fec668062333db0b`
- Added a separate UID-first `clubs/{clubId}/history/{historyId}` collection. It is separate from the preserved legacy `light_history` collection and from band-level `bands/{bandId}/events`.
- Existing root `admin.html` is the publisher: the existing authenticated System Admin / club-manager role can append official records with event date, type, title, detail, source, certainty, validity, tags and an optional related band ID.
- Active club members can see the read-only, newest-first timeline in the student PWA. Firestore Rules deny member publishing, all edits and all deletes. The archive is append-only.
- Individual chats and personal photos are not copied or promoted into shared history automatically. Timetable/Google Sheets remains a separate future-schedule source of truth.
- Added schema validation, root admin form/list, student read-only feed, PWA cache v21 and source syntax checking.

### CI on this exact code HEAD
- App foundation: **138 passed, 0 failed**; push run `51246101279`, PR run `51246109306`. The `npm run check` step also succeeded.
- AI Gateway: **28 passed, 0 failed**; PR run `51246109219`.
- Firestore Rules Emulator: **86 passed, 0 failed**; push run `51246101283`, PR run `51246109235`.
- The Rules suite includes both fresh-project Rules and the existing-project additive overlay using the synthetic legacy fixture. It does **not** mean the exact private December 22 production Rules text was tested.

### Boundaries
- No live Firebase Rules publish, Firestore/Auth/config write, Worker deployment, AI activation, GitHub Pages deployment, merge, pilot, real operation or iPhone acceptance test occurred. PR #4 remains Draft/open/unmerged.
- No existing `light_history` data was moved, rewritten, deleted or exposed through the new Raimei path.


## 2026-12-23 recovery audit — exact private Rules source; no repeat upload request

### Previously recorded source locations
- The full Firestore Rules text supplied from Firebase Console on 2026-12-22 was recorded at `/mnt/data/RAIMEI_CURRENT_FIRESTORE_RULES_2026-12-22.rules` (historical note: 1,122 lines / 60,907 bytes).
- The previously generated private combined output was recorded at `/mnt/data/RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-23_LATEST.rules` (historical note: 1,170 lines / 68,463 bytes).
- These records establish that the user already supplied the base Rules. Do **not** ask the user to upload or paste the same Rules again.

### Recovery checks performed in the current session
- Checked the exact two paths and searched the current filesystem for both filenames; neither file is present under the current `/mnt/data`, `/home/oai`, `/tmp`, or `/workspace` mounts.
- Current conversation file listing contains only the three newly downloaded GitHub Actions ZIP artifacts. Their contents are the public overlay/composer, synthetic fixture/test harness, and CI test log; none contains the private base Rules or combined output.
- Searched the available Library content and metadata, including exact filename terms. The surfaced Rules files are older (October/November); no December 22 base Rules file was surfaced.
- Inspected `.github/workflows/verify-fresh-firestore-rules.yml`: the workflow runs fresh-project Rules and existing-project tests against the synthetic compatibility fixture. It uploads only the overlay/composer and test harness/log. It does not receive, upload, or Emulator-test the exact private base.
- These current-session checks do not disprove that the files existed in the earlier work session; they establish only that their bytes are not currently mounted or present in the inspected accessible stores.

### Current disposition
- Do not substitute old October/November Rules.
- Do not claim the exact base has passed Emulator. Current Rules CI remains synthetic-fixture + overlay only.
- Keep exact-source Emulator verification as a release gate. Do not repeat an upload request to the user. Continue only from a recovered existing copy or another already-authorized source; no production Rules publish, Firebase data/config write, Worker deployment, AI activation, Pages deployment, or merge is authorized by this audit.
## 2026-12-24 recovery correction

The exact 2026-12-22 Console export is the source file (1,122 lines / 60,907 bytes), not the combined output. The correct historical combined candidate regenerated on 2026-12-23 is 1,170 lines / 68,463 bytes at /mnt/data/RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-23_LATEST.rules. The former combined filename dated 2026-12-22 with the source-size metadata is an outdated/inaccurate note.
Current runtime and the full paginated Library scan did not recover either file. Do not ask the user to re-upload; do not run an older October/November Rules file instead.
