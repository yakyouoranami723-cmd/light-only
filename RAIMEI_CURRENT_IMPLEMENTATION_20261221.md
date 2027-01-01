> **歴史資料・現行仕様ではない — 参照順の固定**
> この文書は当時の判断・実装・進捗の証拠として保存しています。現行製品仕様の決定権はありません。読む前に `RAIMEI_SPEC_INDEX.md` と `RAIMEI_MASTER_SPEC.md` を参照してください。内容に相違がある場合はMasterを優先し、新しい本人決定があればMasterを先に更新してください。削除せず、履歴・証拠として保持します。

---

> **2026-12-31 更新：この文書は履歴スナップショットで、現行の作業指示ではない。**  
> ライメイは旧 `light-65413` を使わず、新しい空のFirebaseプロジェクトから開始する方針に変更済み。旧データ移行・互換ログイン・既存Project向けRules overlayは廃止。現行手順は `FRESH_FIREBASE_START_HERE.md`、詳細は `fresh-firebase/README_SETUP_JA.md`、現在の正本は `RAIMEI_WORK_LOG_CURRENT.md` を参照。

# ライメイ現行実装ステータス（2026-12-22）

> この文書は開発ブランチ上の実装記録であり、本番デプロイ済みを意味しない。過去の日付入りtest countや進捗は履歴として扱い、最新状態は次のスナップショットと末尾の訂正を参照する。

> **最新スナップショット（2026-12-23）**：日付の古い以下の記録は履歴。現行判断はこのスナップショット、末尾の最終訂正、現在の開発ブランチを優先する。コードHEAD `1252fa689f1f1d0ec70b0b2ddef8368cd8a15b68`。PR #4はDraft/open/unmerged。App **129/129 PASS**、Gateway **28/28 PASS**、Rules Emulator **84/84 PASS**（synthetic legacy fixture + overlay）。実運用・学校/部内試用・iPhone実機受入テストは未実施。Firebase本番データ/Rules/config、Worker、AI、Pagesは未変更。
>
> 今回のRules検証では、初代バンマス方針がpendingの残存加入申請を承認できないこと、空の `masterUid` では加入申請を作れないことを、fresh Rulesと既存Project overlay双方で追加テストした。初代バンマスの選び方・投票・任命方式は未決定のまま。方式を追加していない。
>
> ユーザー提供の現行Rules全文は以前受領し、過去ログに非公開作業領域の保存先が記録されているが、現在の実行環境に原文バイト列は未マウント。84件のテストはその原文全文のEmulator合格を意味しない。古い2026-11試運転Rulesを代用しない。
>
> 管理は既存root `admin.html` を入口とする。先生用Authアカウント・プロフィール・membershipの既存を前提にしない。開発ブランチ上のRules書換え許可とFirebase本番Rules公開は別扱い。

## 現在の確定方針
- AIの標準モデルは Cloudflare Workers AI `@cf/google/gemma-4-26b-a4b-it`。問題が具体的に発生するまではモデル比較を再開しない。
- Light / Oto は当面同じモデルを使い、サーバー側の役割プロンプトとルーティングで区別する。
- Firebaseは既存プロジェクト `light-65413` を維持する。新規Firebaseプロジェクト作成・旧プロジェクトの変更・データ移行は現在のタスクではない。
- ただし、開発ブランチのFirebaseスキーマは旧mainの `light_*` 構造と異なる。既存 `light-65413` の現行Rules全文は2026-12-22に受領し、旧Rulesを保全する追加overlayと合成Emulatorテストを用意した。CIのfixtureテストは成功したが、受領した全文そのもののローカルEmulator検証が終わるまで接続・Rulesデプロイしない。既存コレクションを削除・移行せず、新構造を併存させる。
- フロントはHTML/CSS/Vanilla JS。Reactを導入しない。スマートフォン、特にiPhoneを優先。
- アバター制作は独立工程。本体開発を止めず、完成素材ができたら受け入れ確認・軽量化・組み込み・iPhone検証を行う。
- 短い空き時間でも成果を積めるよう、5分/10分/20〜30分の小タスクに分割し、毎回ログと再開位置を残す。
- 初回配布目標は2027年2月中旬。実データの外部AI送信は、プロバイダー条件・学校承認・プライバシー/データ保持・安全対策を確認するまで行わず、開発中は合成データを用いる。

## 今回の実装（PR #4 / Draft）
Branch: `raimei/app-rebuild-2026-12-14`  
Current HEAD: PR #4の最新headを参照（固定値をここに複製しない）。  
PR: https://github.com/yakyouoranami723-cmd/light-only/pull/4

### Gateway
- Firebase ID token検証。
- CORS allowlist、payload/ID検査。
- Firestore上でclub memberのactive状態、本人所有conversation、active状態、最新user messageを検証。
- UID由来の本人会話履歴をサーバー側から取得。クライアントが任意のsystem promptや履歴を差し替えない。
- Gemma 4のmodel IDをサーバー固定。
- Light/Otoのpersona promptをサーバー側で組み立てる。PA/音響/機材キーワードでOtoへ自動振り分け、Oto固定も可能。
- Workers AIへ `store:false`、非ストリーミング、最大600 completion tokensで初期要求。
- 返信IDを決定的にし、リトライによる重複保存・重複推論を抑止。
- Firebase Rulesでクライアント書き込み不可のassistant返信を、Workerのサーバー資格情報で保存するコードを実装。
- 推論前後のmember/conversation状態再検証。
- UID単位のRate Limiting bindingが無い/障害の場合はfail-closed。通常のCloudflare Rate Limitingは厳密な全世界共通費用上限として扱わない。
- `AI_ENABLED` は明示的な `"true"` が無い限り無効。

### Frontend
- Firebase ID tokenでGatewayへ接続するclient moduleを追加。
- クライアントからはconversation ID、message ID、personaだけを送り、ユーザー本文はFirestoreからGatewayが本人認証付きで読む。
- 送信本文はまず本人の会話履歴へ保存。Gateway失敗時には再試行できるようにし、ページ再読み込み後も最後のuser messageから再開できる。
- アカウント切替/ログアウト時に未完了AI返信状態を破棄。
- Gateway URLは空のplaceholderのまま。実Gateway URLはまだ設定していない。
- PWA shell cacheへ追加モジュールを登録。

## 自動検証結果（2026-12-22）

- App: **93/93 tests pass**、syntax check pass（GitHub Actions run 50990978238、code commit `f160c90e5230519babd49f3f237a5c77dc308181`）。旧admin grant compatibility、PWA cache module、legacy login境界を含む。
- Gateway: **28/28 tests pass**（run 50990978208、同じcode commit）。
- Firestore Rules Emulator: **53/53 tests pass**（GitHub Actions run 51043803471、commit `03a8839`）。CIは簡略化したsynthetic legacy fixtureを使用し、ユーザー提供の実Rules全文ではない。
- Firestoreの互換テストは合成fixtureで実施した。ユーザーから受け取った現行Rules全文はrepoへcommitしておらず、その全文を使ったローカルEmulatorテストは未実施。
- これらは静的テスト/Firestore Emulatorでの検証。実Cloudflare AI推論・実Firebase project接続・iPhone実機end-to-endを証明するものではない。
- PR #4はDraftのまま、未マージ。Firebase Rulesは未公開・未変更。

## 現在の未解決点
1. **P0 正本repo/branchは確定済み。** 正本は `yakyouoranami723-cmd/light-only`、Draft PR #4、branch `raimei/app-rebuild-2026-12-14`。ユーザーは実機未テストで、別の公開済みURLは作業前提に存在しないと明言。URLを要求しない。
2. **新branchの実行環境は未検証。** iPhone実機のend-to-end試験は未実施。GitHub Pages workflowは `main` に対して存在し、2026-12-21に `main` のrevert後のtreeをdeploymentした(run 50804654455)が、これは旧main側でありDraft PR #4のbranchを配信したものではない。ユーザーはこのURLを普段使い/実機試験していない。開発ブランチが当面の実装正本。
3. `firebase-config.js` は空のまま。ただし、既存 `light-65413` を正しく設定できるよう「旧Project ID除外」ガードを削除済み。設定値はまだ入れていない。
4. main `index.html` の静的監査で既存 `light-65413` と旧 `light_users` / `light_bands` / `light_memory_files` 等の構造を確認。詳細は `RAIMEI_EXISTING_MAIN_STATIC_AUDIT_20261221.md`。これはコード上の静的確認で、実Firestore/現行Security Rulesの確認ではない。
5. `fresh-firebase/` のRulesは `clubs/{clubId}/members/{uid}` と `users/{uid}/conversations/{conversationId}` を前提とし、旧mainの `light_*` collectionsとは別構造。現行Rules全文は受領済みだが、全文を使ったローカルEmulator検証は未実施。新しい `existing-project-rules/firestore.rules.overlay` だけを差分として扱い、既存Rulesとfresh Rulesの置換を禁止する。
6. Cloudflare Workerは未デプロイ。AI binding、Firebase project/club variables、rate limiter、最小権限サービス資格情報も未設定。
7. 実モデル接続、実ユーザーの権限境界、実機での会話、障害/費用監視は未検証。
8. プロバイダー利用条件、未成年ユーザーへの適用、データ処理/保持、学校承認の実運用確認は配布ゲートとして未完了。

## 絶対に未実施のまま保つ操作
- Draft PR #4をmainへマージしない。
- 現在のGitHub Pages公開先を変更しない。
- 既存 `light-65413` のRules/データを上書き・削除・移行しない。
- `AI_ENABLED=true` にしない。
- 実部員のメッセージ/個人情報を外部AIへ送らない。
- サービスアカウント秘密鍵をGitHub、フロントエンド、Firestoreに置かない。

## 2026-12-22 追加再構築・現行状態

現行Rules全文をFirebase Consoleから受領済み。内容は公開repoへ複製せずに照合した。旧 `light_*` の既存match/helper/catch-allを維持するため、追加Rulesを `existing-project-rules/firestore.rules.overlay` に分離し、`existing-project-rules/compose.mjs` でローカル合成できるようにした。

- 既存のenabled `light_admins/{uid}` を新Rulesの管理者判定へ橋渡し。Frontendの `admin-compat.js` も同じdocumentのenabled状態だけをreadし、`auth.js` / `club-admin.js` / `bands.js` の管理者判定に反映。
- 旧 `light_band_members` は新club membershipに自動昇格させない。新 `clubs/{clubId}/members/{uid}` は明示的な承認記録が必要。
- `raimei-app/sw.js` はcache version v9へ更新。時間割書き込みモジュールをshell cacheから外した。
- 時間割は先生管理Google Sheetsを正本とし、アプリの登録/編集UIと書き込みAPIを削除。Firestore側もread-only mirrorに固定。
- Club membershipの承認は `runTransaction` へ変更。既存member docがあれば上書きせず停止し、join request approvalとmembership作成を同一transactionで確定する。
- バンド結成は承認済み `band_requests` とバンド本体・初期メンバーを同じtransactionで紐付ける。バンド加入も申請とmember作成を同じtransactionにし、既存membershipの上書きを禁止。
- 初代バンマスの決め方は未決定。以前の「メンバー投票→先生が最多得票者を確定」は未承認の仮案で、投票UI/関数/Rulesの昇格許可は無効。新バンドは `masterUid: null` / `masterElectionStatus: "pending_policy"` で作成する。決定方法が確定するまでは新規加入申請と残存pending申請の承認を停止し、却下のみ可能にする。投票・自動選出・自動任命は実装しない。
- バンド結成申請を誰が起案できるかも未確定。現行の「active club memberが起案し、managerが承認」は暫定扱い。役割や募集窓口の決定と混同しない。
- 2026-12-22に受領した現行Rules原文はrepo外のprivate inputとして扱う。原文の記録済みパスは /mnt/data/RAIMEI_CURRENT_FIRESTORE_RULES_2026-12-22.rules、1,122行 / 60,907 bytes。
- 2026-12-23に最新overlayを反映して再生成した合成候補は /mnt/data/RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-23_LATEST.rules、1,170行 / 68,463 bytes。既存Rules本文はoverlay挿入部を除いてbyte-for-byte一致し、旧 light_* match 26個、helper群、末尾catch-all denyを維持。新Rulesはcatch-allの直前へ挿入。
- 以前の記録にある RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-22_LATEST.rules / 1,122行 / 60,907 bytesという合成版表記は誤記として扱い、現行正本として使用しない。
- 静的検査: delimiter balance、単一wrapper/documents match/catch-all、既存Rules exact preservation、時間割read-only、初代master promotion/vote禁止をPASS。実Rules全文をFirebase Emulatorへ渡すテストは未実施。
- CI（commit `03a8839`）: App **93/93 pass**、Gateway **28/28 pass**、Firestore Emulator **53/53 pass**。Rules suiteはsynthetic legacy fixtureを使用し、実Rules全文 + overlayの結果ではない。
- Firebase CLI / Emulatorの追加取得はこの実行環境でタイムアウトしたため、無理に続行せず停止。実RulesのEmulator検証を未実施として明示する。
- 詳細: `RAIMEI_FIRESTORE_RULES_REVIEW_20261222.md`、`RAIMEI_FIREBASE_RULES_HANDOFF_20261221.md`、`existing-project-rules/README.md`。

Firebase Web configは空のまま、Worker未デプロイ、AI disabled、PR #4 Draft/未マージを維持する。Firebase ConsoleでのRules公開・実データ接続・iPhone実機試験は未実施。次にユーザーの操作が必要なのは、未決定のバンドマスター制度を決める時点、または実Rules検証後のConsoleレビュー/公開判断。Chromebookでcomposerを実行させる工程は不要。

## 2026-12-21 GitHub mainへの誤コミットと復旧記録
- `raimei-app/tests/firebase-config.test.mjs` を追加した1回だけ、GitHub Contents APIのbranch指定を漏らし、誤って `main` にcommit `a2b2fa7d5e32af900ba92e0c89977872126e6bc1` として追加した。
- 誤コミット直後に `main` 上の同ファイルを削除し、revert commit `3deb06807225f950e2e037c6e981ba94ee8d9193` を作成。`main` の現在tree SHAは誤コミット前の `2a3d49ad1cb59ec6c18224100c19702cc7aea1ee` と完全一致（`a120652f940839ff9c3a3846632ee659de234a11`）。旧 `index.html` その他は変更していない。
- 誤コミットに対するPages run `50804502647` はbuild成功後、deploy stageがcancelled。revert後の `main` に対するPages run `50804654455` はbuild/deploy successで、元のtreeを配信した。これはmain/旧コードでありDraft PR #4のbranchとは無関係。今後の書き込みは必ずbranch引数を明示する。


## 2026-12-21 追加修正・回帰検証
- 参加承認済みユーザーの初回表示フローで、個人記憶一覧の再読込が抜けていたため修正。未承認ユーザーだけでなく、active club memberでも個人記憶一覧を読み込む。
- Firebase未設定時の起動メッセージから「新規Projectが必要」という誤案内を削除し、既存FirebaseプロジェクトのWebアプリ設定を確認する文言へ修正。
- membership-compatibility.test.mjs を追加。旧アカウントログインが旧 light_users / light_band_members / light_bands や新club membershipを読み書きしないこと、旧アカウントでも独立したpending参加申請を必要とすること、pending申請をactive membershipへ変えるのはclub managerによる明示的approved処理だけであることを静的回帰テストで確認。
- 上記追加後のApp CIは88/88 pass、syntax check pass。これはコード上の境界テストであり、実Firestore Rulesとの互換性を証明しない。

## 旧アカウントの非破壊ログイン対応（今回追加）
- 旧mainのpassphrase-derived Auth email方式を再現する `raimei-app/src/legacy-auth.js` を追加。合言葉の正規化、旧SHA-256 email導出、新プロフィール最小mappingを分離。
- 認証画面に「旧版アカウント」タブを追加。旧合言葉から旧版と同じAuth emailを導出してFirebase Authへログインし、同じAuth UIDを維持する。
- **旧合言葉はFirestoreの文書ID/pathとして一切使用しない。** 旧mainは合言葉を `light_users/{userKey}` の文書IDとして使っていたが、新branchは `light_users` を読まない。本人がログイン画面で入力した新しい表示名だけで `users/{uid}` を新規作成する。
- 旧 `light_users`、誕生日、userKey、バンド所属、個人記憶、共有知識は読み出し/更新/削除/移行しない。旧合言葉は新Firestore path/fieldへ送らない。既存新プロフィールがある場合はUID一致だけを確認し、上書きしない。
- ログイン後の部活参加状態は新しいclub membership側で別確認・再申請となる。旧band membershipをclub membershipに読み替えない。
- これはコード/合成テスト段階。既存 `light-65413` の現行Rulesが新しい `users/{uid}` のcreate/readと新 `clubs/{clubId}` の読み書きを許可するか未確認なので、実アカウント接続は未実施。Rules統合まではログイン成功を保証しない。


## 2026-12-23 continuation — current verified state

- PR #4 remains Draft/open/unmerged. Development branch: `raimei/app-rebuild-2026-12-14`. Latest code/test commit at this checkpoint: `a8fd0690dde8895d107ef8732be6b27f690e107a`.
- Added three Firestore Rules regression tests for equipment correction proposals in `fresh-firebase/tests/existing-project-compatibility.test.mjs`:
  1. outsiders cannot read proposals; ordinary members cannot update or delete them;
  2. approval without a matching equipment write, or with a mismatched value, is denied; rejection requires no equipment mutation;
  3. a club teacher can approve a multi-field correction atomically.
- GitHub Actions Firestore Rules workflow run `51216158044`: **60/60 passed, 0 failed**. This run uses the repository's synthetic legacy fixture plus the current additive overlay. It is not a test against the user's exact published Rules source.
- App CI and Gateway CI last passed at prior code HEAD `23aa31bd18ad3ac2a1130320518dea7f27e2bc30`: App **95/95**, Gateway **28/28**. No app or gateway code was changed in the latest test-only commit, so those suites were not re-run by that push.
- The private Rules output was regenerated from the exact user-provided base file and the current overlay as `/mnt/data/RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-23_LATEST.rules` (1,170 lines; 68,463 bytes). Static checks passed: original Rules body is preserved byte-for-byte outside the insertion point; legacy `light_*` match count remains 26; one Rules wrapper/documents match/catch-all; delimiters balanced; overlay precedes catch-all; timetable writes and band-vote paths remain disabled. The private source and combined output are not committed to this public repository.
- The exact private base + current overlay have **not** been run through Firestore Emulator. This execution environment has Node.js 22.16 while the repo requires Node >=24.12, has no Firebase CLI installed, and npm package retrieval failed with DNS `EAI_AGAIN`. Do not describe the exact private Rules as Emulator-verified or publish this output.
- No Firebase Console Rules/data/config changes, no Worker deploy, no AI activation, no Pages deploy, no PR merge, and no real member data transmission occurred.
- Remaining gates: exact-source Emulator verification; trusted initial admin/teacher provisioning; final first-bandmaster selection policy (still undecided); provider/minor/privacy/school requirements; then user-led Console review and iPhone acceptance testing.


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


## 2026-12-23 follow-up — membership-gated AI chat and dashboard accuracy

- User confirmed policy B: Light/Oto chat requires active club membership approval. Before approval, personal PDFs, memories, backups, and existing conversation-history viewing remain available; creating a new AI conversation, sending, and retrying replies are locked.
- The App UI and event handlers enforce this. The Gateway's active-club-member authorization remains in place as the server-side check. Pending reply recovery also requires active membership.
- Service Worker shell cache is v11. The later dashboard status correction changed `index.html` and tests only, so it did not require another cache version.
- Reviewed current feature modules against `LEGACY_FEATURE_INVENTORY.md`. Corrected stale dashboard labels for chat, knowledge, equipment, trouble, band operations, and band event records. Removed the superseded founding-member vote claim. No new feature was introduced by this correction.
- Accurate remaining gaps: AI Gateway not deployed/enabled; automatic memory-candidate extraction/search/suppression/restore incomplete; no photo/camera storage; no club-wide timeline; no automatic Google Sheets sync; voice I/O and 3D avatar not implemented. First-bandmaster policy remains undecided, and new joins to bands without a master remain paused.
- App CI run `51223696919`, code/test commit `b18004135156c30cd206153f34e9d0e26af9bd4d`: **99/99 passed**, `npm run check` passed. Initial run `51223586498` failed due to a syntax error in a newly added regression-test regex; fixed in the next commit without relaxing its assertions.
- Gateway remains at its prior **28/28** result; no Gateway source was changed in this pass. Firestore Rules remain **62/62** against the synthetic legacy fixture + overlay, not the exact private Rules source.
- PR #4 remains Draft/open/unmerged. No Firebase, Worker, Pages, or production changes occurred.


## 2026-12-23 follow-up — existing-project provisioning plan (not executed)

- A dedicated non-destructive Admin SDK procedure was added for existing project `light-65413`. It is separate from the historical fresh-project bootstrap scripts, which continue to reject `light-65413`.
- Initial System Admin can only be provisioned if their UID is an enabled Email/Password Auth user and an existing `light_admins/{uid}` grant has `enabled: true` (or a matching valid `system_admins/{uid}` already exists).
- Teacher Auth user / profile / membership are not prerequisites and are not created by this script.
- The optional normalizer is dry-run by default and only creates missing Raimei System Admin / club-root documents for the existing authorized System Admin identity. It is not required for using the existing admin site and never updates/deletes existing docs or touches legacy `light_*` records.
- Added 10 pure planner policy tests. Rules workflow run `51227539766`: **72/72 combined tests passed** (62 Emulator Rules assertions using the synthetic fixture + 10 pure provisioning policy tests). Local Node 22.16 run also passed 10/10 policy tests; syntax checks for both scripts passed.
- A separate `test:existing-project:emulator` command now accepts `RAIMEI_LEGACY_RULES_PATH` to test the exact private Rules source + current overlay with synthetic data. It does not contact or deploy to production. The command is documented but has not been executed against the private source in this runtime.
- No real UIDs were looked up or changed and no Auth/Firestore data or settings were modified. A future optional dry-run requires only the existing authorized System Admin UID; no teacher UID/profile is needed or assumed.


## 2026-12-23 user correction — no operation or pilot has ever occurred; no teacher account prerequisite

This section supersedes the earlier provisioning notes in this file where they required an already-existing Teacher Auth user, `users/{uid}` profile, or teacher membership.

- User explicitly corrected that Raimei has **never been operated and has never had a school/club pilot or trial**. CI, unit tests, Emulator fixture tests, static checks, and code inspection are development verification only. No iPhone acceptance test has happened.
- Do not assume the teacher has a Firebase Auth account. The teacher has not used Raimei, and an account must not be invented or treated as existing.
- Initial administrative work is handled through the existing administrator website / authorized system-admin identity. Do not create a separate teacher account or teacher membership just to bootstrap management.
- The existing-project Admin SDK provision policy has now been corrected. It only considers the existing authorized Admin Auth identity, its enabled legacy `light_admins/{uid}` grant, the normalized `system_admins/{uid}` document, and the `clubs/light-music-club` root. It no longer asks for or creates a teacher Auth user, profile, or membership.
- The Admin SDK script remains dry-run by default and create-only. It has not been run against Firebase. No UID has been supplied or looked up; no Auth/Firestore write or deployment has occurred.
- This describes an earlier checkpoint only and is superseded by the 2026-12-23 integration: repository-root `admin.html` now includes the new Raimei `clubs/*` management workflows in addition to legacy `light_*` controls. The existing administrator login is used; no teacher Auth account is required to bootstrap or use the developer/System Admin view.
- Current PR remains Draft/open/unmerged. Firebase Rules/data/config, Worker, AI, Pages and production services remain untouched.


## 2026-12-23 follow-up — new Raimei membership approvals are now available from the existing admin site

- The legacy root `admin.html` remains the existing management entrypoint. A new, clearly separated card now connects it to the UID-first `clubs/light-music-club/join_requests` queue.
- The new card reuses the existing Email/Password administrator session and does not require a teacher Auth user, a new `users/{uid}` profile, or teacher membership.
- Added `raimei-app/src/admin-site.js` as a dependency-injected manager adapter. It accepts only a matching enabled `system_admins/{uid}` record or an active `teacher/club_admin` membership. The sign-in session for the current root admin site is separately gated by its existing legacy `light_admins` check.
- Approval reuses the same server-side-validated atomic transaction pattern: pending request is read with the target membership; a pre-existing membership stops processing; request review metadata and member creation are written together. Rejection only updates the request. No membership is overwritten or deleted.
- Added seven unit tests for role gating, pending-only listing, atomic approve, existing-membership conflict, rejection, and stale/invalid request rejection; two more markup/syntax tests cover the root admin page wiring.
- The new module is in the app syntax-check list and PWA shell. The latest shell cache is v20; the root admin HTML module script has dedicated syntax tests.
- This does not imply production deployment or trial operation. No real Firebase data is read/written by the new card in this development run, no teacher account was created, and no actual pilot or iPhone acceptance test has occurred.
- The later root `admin.html` integration adds the new Raimei management workflows listed in the final correction. This historical join-queue-only status is no longer current.


## 2026-12-23 latest correction — use the existing administrator site; no teacher account, no prior pilot

This section is the current authority over older notes in this file that described a teacher Auth UID/profile/membership requirement or stated that the admin site only handled join approvals.

- The user explicitly reconfirmed that Raimei has never been operated or trialed in the school/club. No iPhone acceptance test has occurred. Treat all CI/unit/emulator fixture checks only as development verification.
- Do not assume or create a teacher Firebase Auth account for initial setup. The teacher has not used Raimei. The user says the existing administrator site is sufficient for administrative tasks.
- The existing repository-root `admin.html` is now the single standalone administrator entrypoint for the new Raimei `clubs/*` management workflows, while retaining its prior legacy `light_*` management features. It uses the existing enabled legacy `light_admins/{uid}` administrator login. No separate teacher profile or club membership is required.
- The new standalone Admin site exposes these already-existing Raimei flows (not new product capabilities): club membership application review and active member list; band formation application review; band join review; equipment register/status and correction-proposal review; trouble reports, status/history; band knowledge and activity history; club knowledge and announcements; read-only timetable mirror. It uses existing schema validators, current transaction rules, and append-only audit/provenance behavior.
- First bandmaster policy remains undecided: new band creation leaves `masterUid: null` and `masterElectionStatus: "pending_policy"`; no vote, automatic selection, or role promotion was introduced. Band join remains blocked by the current Rules until that policy is resolved.
- Timetable remains read-only; the teacher-managed Google Sheet remains source of truth and there is no automatic sync. Shared PDF remains unavailable because text-only extraction would discard visual information.
- `raimei-app/src/admin-site.js` is dependency-injected and has no browser CDN import, so its manager logic can be unit-tested in Node. The standalone `admin.html` module and key controls are syntax/markup tested. The PWA shell is v16 and includes the module.
- Latest verification for branch HEAD `7543b22cef7211305bce21ccd1dddc0b36c04ce4`: App **123/123 pass** and `npm run check` pass; AI Gateway **28/28 pass**; Firestore Rules **73/73 pass** against the synthetic legacy fixture + overlay. These are CI checks only; the user's exact actual Rules file has not yet been run in Emulator.
- No live Rules deployment, Firebase document/Auth write, Worker deployment, AI enablement, Pages deployment, PR merge, or real-member operation occurred. The admin workflows will only access new Raimei data after the reviewed Rules are published and the branch is released; do not treat the UI code as already operational.
- The existing-project Admin SDK script is now optional normalization only. An enabled legacy `light_admins/{uid}` account is accepted directly by both the new Rules helper and the management adapter; creating `system_admins/{uid}` is not mandatory for existing admin-site use. The script has not been run.
- PR #4 remains Draft/open/unmerged. Use the branch head/CI status as live truth, not older historical counts or previous work-log notes.


## 2026-12-23 final correction — administrator site, role split, and actual pilot status

This entry supersedes earlier statements in this file that treated every enabled legacy administrator as System Admin, assumed a teacher account/profile/membership already existed, or described the admin-site integration as join-approval-only.

- User reconfirmed: Raimei has **never been used in real operation and has never been piloted/trialed** in the school or light-music club. iPhone physical-device acceptance testing has also never been performed. CI/unit/emulator checks are development verification only.
- No teacher Firebase Auth account exists by assumption and none was created. Do not ask for a teacher UID or create an account merely for initial setup. Use the existing root `admin.html` management site.
- Legacy `light_admins/{uid}` roles are distinct: role missing (legacy developer) / `developer` / `system_admin` = System Admin; enabled `teacher` = club-operations manager only; disabled or unrecognized role = denied. An explicit teacher role overrides any conflicting stale `system_admins/{uid}` grant.
- Teacher access is limited to club operations. The existing admin site has 16 developer/System Admin panels hidden from teachers and 2 club-manager panels visible to teachers. Teacher login skips all old private-data, personal-memory, AI/provider, and technical-settings loads. The two new panels connect already-approved product flows: club applications/roster; band formation and join applications; equipment register/status/correction review; trouble records/status/history; band knowledge and activity log; club knowledge and announcements; read-only timetable mirror.
- The existing data validators, append-only provenance, audit updates, and atomic approval transactions are reused; no new voting or automatic first-bandmaster selection was introduced. New bands keep `masterUid: null` and `masterElectionStatus: "pending_policy"`. Band join stays subject to the existing unresolved bandmaster policy.
- Teacher is not a System Admin. The Rules overlay, synthetic legacy fixture, admin-site adapter and optional provisioning script now preserve that separation. The optional Admin SDK normalizer rejects teacher grants and is not required for using the existing admin website.
- Historical checkpoint `3fe683...` passed App 127/127, Gateway 28/28, Rules 80/80. Later results are recorded in this document's opening snapshot and `RAIMEI_WORK_LOG_CURRENT.md`; do not treat this historical test count as current.
- The 80 Rules tests run against the synthetic legacy fixture plus the new overlay. They are **not** a test of the user's exact private, currently deployed Firestore Rules source. The exact latest Rules file is still required for a source-preserving composition, legacy privacy review, and Emulator validation before release. This is a blocker for release, not a request for any account detail.
- No Firestore Rules deployment, Firebase Auth or document write, Cloudflare Worker deployment, AI activation, Pages deployment, PR merge, live operation or club trial occurred. PR #4 remains Draft/open/unmerged. No changes have been made to live Firebase data/configuration.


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


## 2026-12-23 follow-up — preserve club-history validity in both views

### Audit finding and change
- The club-history schema already stored a `validity` field (`current`, `historical`, `both`), but neither the student PWA timeline nor the manager archive list displayed it.
- Added shared `describeClubHistoryRecord()` label mapping in `raimei-app/src/club-history-schema.js`.
- Both student and manager views now display the category, certainty, and validity label; the manager view continues to show the source.
- Added schema-level mapping/fallback tests and a markup regression test covering both views.

### Verification on latest code HEAD `ee4b57238e29f824235554680642c0dd5eb8f647`
- App PR run `51247714429`: **140 passed, 0 failed**; `npm run check` succeeded. Matching push run `51247707150` also succeeded.
- AI Gateway PR run `51247714416`: **28 passed, 0 failed**; `npm run check` succeeded.
- Firestore Rules Emulator PR run `51247714395`: **86 passed, 0 failed**. This remains fresh Rules + synthetic existing-project fixture/overlay coverage, not the exact private December 22 production Rules source.
- The first UI-test run on `a0f85e6` exposed a mismatch in the new admin-page test's regular expression; the actual rendering code already contained the validity label. The assertion was corrected in `ee4b572`; all three PR workflows then passed.

### Boundaries
- No Firebase Rules publish or Firestore/Auth/config write; no Cloudflare Worker deployment, AI activation, GitHub Pages deployment, merge, pilot, real operation, or iPhone acceptance test.
- PR #4 remains Draft/open/unmerged. Legacy `light_history` records remain untouched.

## 2026-12-24 memory traceability correction

The current app has manual personal-memory storage and separate club/band knowledge forms, but the AI Gateway only loads the active conversation's latest 12 messages. It does not yet retrieve those stores. The 2026-11-22 audit explicitly leaves external-AI data scope (P08) unresolved. Do not add personal-memory or shared-knowledge data to model context until that decision is recorded. See RAIMEI_MEMORY_TRACEABILITY_20261224.md for M01-M10 mapping and schema gaps.


## 2026-12-25 continuation — current Gateway retrieval and prompt boundary

This section supersedes the 2026-12-24 statement that the Gateway did not retrieve any saved knowledge stores:
- The Gateway now has an opt-in connector for **club-common knowledge only** at `clubs/{clubId}/knowledge`; it queries this path only when `RAIMEI_CLUB_KNOWLEDGE_RETRIEVAL` is exactly `true`. Default remains OFF and search errors fail closed.
- Personal memories and band-only knowledge are still not connected to model context. The external-AI data-scope decision (P08), personal-memory lifecycle and band-authority boundaries remain unresolved; do not enable those scopes by inference or assumption.
- Prompt version is `raimei-light-oto-v1.2`. Retrieved source text is request-scoped pseudonymized, JSON-encoded and attached to the latest user message as untrusted reference data. The system-role message contains only fixed server-owned rules and does not contain retrieved record text.
- Evidence attachment fails closed if the final selected history message is not a user turn. Source IDs, provenance, certainty and validity still accompany the retrieved content and references.
- Code-bearing commit: `2b6c05647bcfc55372cff628f019cc94378dc2d5`; latest Gateway integration-test and common CI HEAD: `d22f2039a2c2dc71383b75c31174f802bb2f01e1`.
- All three workflows validate the exact same HEAD `d22f2039a2c2dc71383b75c31174f802bb2f01e1`: App **183/183** (#1317), Gateway **120/120** (#914), and Firestore Rules **106/106** (#956). App/Gateway `npm run check` passed.
- The mocked end-to-end Gateway test exercises the actual request handler and prompt builder with synthetic Firestore evidence and a mocked AI binding. It verifies retrieved content is absent from the system-role message, appears in a JSON envelope on the latest user message, and the original question is preserved verbatim. This is not a live Gemma inference test.
- The Rules suite uses the public synthetic compatibility fixture/additive overlay, not the exact private 2026-12-22 production Rules source.
- No live Firebase, Worker, Gemma inference, production write, deployment, AI activation or iPhone acceptance test has occurred.


## 2026-12-26 continuation — PWA retry recovery and club-only reference rendering

- The PWA chat retry path previously cleared the pending conversation/message IDs before saved-message readback and conversation-list refresh. If Gateway persistence succeeded but UI refresh failed, the retry UI could be left without the deterministic ID needed to retrieve the saved answer.
- Updated `retryPendingChatReply()` to clear only the still-matching pending identity after the saved reply has been read back and the conversation list refresh completes. UI refresh errors leave the same ID available for idempotent retry.
- Added the App regression assertion for clear-after-refresh ordering; service-worker cache now uses `raimei-shell-v31`.
- The client parser and UI source renderer now accept only club-common `scope` references. Band/personal reference payloads are discarded; P08 external-AI data-scope approval is not inferred from Firestore read access.
- Gateway retrieval tests also pin the real request URL to `clubs/{clubId}/knowledge`, rejecting accidental `users/` or `bands/` reads.
- Evaluation CLI integrity was extended: the committed 16-case JSON template is compared to current CLI output; blank templates fail closed; complete synthetic reports can be scored without printing response text.
- Latest verified common CI HEAD `ab2e385a8678a51b41f4391bc2639ec972877b0f`: App **184/184** (#1330), Gateway **123/123** (#930), Rules **106/106** (#966). App/Gateway `npm run check` passed.
- Rules CI remains fresh Rules + public synthetic existing-project compatibility overlay, not the exact private 2026-12-22 production Rules source.
- No real Gemma inference, live Firebase operation, production write, Rules publication, Worker deployment, AI activation, PR merge or iPhone acceptance occurred.


## 2026-12-26 follow-up — retrieval order and authorization boundary

- Added a Gateway handler regression for the order of operations: even when `RAIMEI_CLUB_KNOWLEDGE_RETRIEVAL=true`, inactive membership, unavailable/archived conversations, and non-latest message IDs must be rejected before the knowledge collection is queried.
- The test asserts three outcomes for each unauthorized/stale condition: correct public error/status, zero Firestore `:runQuery` requests, and zero AI calls.
- Latest common CI HEAD `237e28e0bc572f3e05f5d0570397aee944271f31`: App **184/184** (#1333), Gateway **124/124** (#936), Rules **106/106** (#969). App/Gateway `npm run check` passed.
- Rules suite remains a fresh Rules + public synthetic existing-project compatibility overlay, not the exact private 2026-12-22 production Rules source.
- No live Firebase, Worker, Gemma inference, production write, deployment, AI activation, PR merge, or iPhone acceptance occurred.


## 2026-12-26 continuation — two-phase personal backup restore

- Personal backup restore now prepares three plans before writing: memory restore, suppression event/state restore, and read-only conversation archive restore.
- Memory plan resolves identity/signature deduplication, active suppression identity preservation and the 500-memory limit.
- Suppression plan resolves source target IDs through the memory plan and prevalidates event collisions, active target uniqueness, current pointer integrity, and Firestore Rules-aware pair partitions.
- Archive plan checks existing source IDs and the final 500-archive limit before any write; it prepares the archive parent and child message references/data.
- Only after all three plans complete are bounded commits started. Event+pointer suppression pairs remain in the same atomic batch.
- This prevents known validation errors from being discovered after an earlier collection has already been written. It does not make the entire restore a global Firestore transaction; a network/runtime interruption during bounded commits can still leave partial progress.
- The app labels the stage: preflight failures mean no writes were started; commit-stage failures warn that partial progress may exist. A list-refresh failure after successful commits is reported separately. PDF originals remain excluded. Service Worker cache is v34.
- Latest common CI HEAD `5b35bfcffd2dc0cfd87d8ec98f15288e0228f015`: App **188/188** (#1356), Gateway **124/124** (#949), Rules **106/106** (#981). App/Gateway `npm run check` passed.
- Rules CI remains the public synthetic existing-project compatibility fixture/additive overlay, not the exact private 2026-12-22 production Rules source.
- No live Firebase, Worker, Gemma inference, production write, Rules publication, deployment, AI activation, PR merge, or iPhone acceptance occurred.


## 2026-12-26 follow-up — archive-capacity planning guard

- Extended the backup restore preflight regression test to pin the conversation-archive 500-item ceiling within `planConversationArchives`, before any Firestore writes. The plan checks its bounded `limit(501)` snapshot, ensures `existingSnapshot.size + added` never exceeds 500, and adds each source ID to the planning set so duplicates in the same backup are skipped.
- Full three-domain ordering test verifies that memory, suppression and archive plans all complete before `commitMemoryRestore`, `commitMemorySuppressions` or `commitConversationArchives` run.
- Latest common CI HEAD `5be3daf52dd73d6296a457ca8845f7010e12291a`: App **188/188** (#1360), Gateway **124/124** (#951), Rules **106/106** (#983); App/Gateway `npm run check` passed.
- Rules CI remains the public synthetic existing-project compatibility fixture/additive overlay, not the exact private 2026-12-22 production Rules source.


## 2026-12-26 continuation — Light/Oto routing, restore lock, and evaluation checklist integrity

- `choosePersona()` now recognizes contextual duty roster / shift / rotation planning as Light operational work before generic PA/lighting vocabulary. Regression cases include lighting duty roster, PA shift plan, technical DMX explanation, and explicit Oto mode overriding operational wording. The router remains deterministic and heuristic.
- The shared personal-backup module now has a tab-local in-flight lock. File and encrypted-Vault restore cannot run concurrently through the same module instance; the rejected request reports a distinct blocked state, and `finally` releases the lock after success/failure. This is not a distributed lock across tabs/devices.
- Evaluation scoring no longer defaults missing `criticalFailures` to `[]`. Every reviewed answer must explicitly include an array; an empty array is a conscious “reviewed, no critical failure” declaration. Missing/null fails closed. Unit, report and CLI tests cover the behavior.
- Latest common CI HEAD `d683d5be84b50c02c83976229736d2e928508494`: App **189/189** (#1371), Gateway **128/128** (#965), Rules **106/106** (#992); App/Gateway `npm run check` passed.
- Rules CI remains the fresh Rules plus public synthetic existing-project compatibility fixture/additive overlay, not the exact private 2026-12-22 production Rules source.
- A Library re-check found only historical November snapshots, not the exact private 2026-12-22 file or the previously logged 2026-12-23 composite Rules artifact. No replacement with older rules was made.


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


## 2026-12-27 morning — isolated real-Gemma smoke harness prepared

- Added `raimei-gateway/smoke/gemma-smoke-worker.js`, a separate model-only Worker entrypoint. It has no Firebase integration, does not accept caller-provided prompts, accepts only POST to the exact smoke path from loopback hostnames, and requires an explicit confirmation header.
- The handler sends exactly one fixed synthetic Japanese prompt to the existing fixed `RAIMEI_MODEL`, caps output at 128 tokens, passes `{ rejectIfBusy: true }`, and returns only model metadata, answer, and elapsed time. It does not log prompt/answer content. Empty output, mismatched reported model, and provider-capacity rejection fail distinctly.
- Added `raimei-gateway/wrangler.gemma-smoke.toml` with an explicit remote AI binding and `workers_dev = false`. It is for local development only; do not deploy this config. A real inference from local dev reaches Cloudflare and consumes Neurons.
- Added `raimei-gateway/tests/gemma-smoke-worker.test.mjs` covering loopback-only access, method/header gates, one fixed model call, token cap, `rejectIfBusy`, empty output and model mismatch. Included the smoke worker in `npm run check`.
- Added the opt-in command and safety boundaries to `raimei-gateway/README.md`. This test is intentionally excluded from CI; no remote inference is triggered automatically.
- GitHub commits created on the existing Draft PR branch only: `dd6af53` (worker), `4ee94cf` (tests), `6e77ee5` (local-only Wrangler config), `7ab1b69` (syntax-check integration), `797c139` (operator instructions). No main merge, deployment, Firebase write, or Cloudflare AI request occurred.
- Next verification: GitHub Actions must run against the new branch HEAD. If it passes, the only remaining user-side action for the model-only smoke test is an explicitly approved single request from an authenticated local Cloudflare development session after checking account quota/plan. Never ask for or accept API keys, service-account private keys, or Firebase ID tokens in chat.
- Scope: this validates only the Workers AI binding/model availability. Firebase Auth + Firestore + production Gateway integration, real student membership, app chat, and iPhone acceptance remain unverified.


### 2026-12-27 smoke harness verification checkpoint

- Gateway CI on code-bearing commit `7ab1b6910b753160a197cf8f2a65443bfd382c25`: **151/151 tests passed**, `npm run check` passed, Wrangler 4.177.0 Worker bundle `deploy --dry-run` passed, and local `workerd` /health smoke passed with AI disabled. Run: https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52025969973
- The successful run proves the new isolated smoke handler's mocked guard/response tests and that the production Worker bundle can be built. It does not prove a live Workers AI inference.
- On the latest documentation HEAD before this note (`ff9096660462433d3c1405f17e53f65d3cf85a04`), App CI passed and Gateway CI passed. Firestore Rules CI was still running at checkpoint; do not report its result until the run completes.
- The user-side live test remains intentionally unexecuted. It requires an authenticated local Cloudflare session and consumes one real Workers AI request. No secrets are requested in chat.
