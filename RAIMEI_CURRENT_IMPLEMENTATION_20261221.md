# ライメイ現行実装ステータス（2026-12-21）

> この文書を、過去の作業メモより優先する現行方針・実装状況として扱う。これは開発ブランチ上の状態であり、本番デプロイ済みを意味しない。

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
- Firestore Rules Emulator: **50/50 tests pass**（run 50990967983、同じcode commit）。内訳は既存fresh Rules suite 39件 + 旧Rules代表fixtureと追加overlayの互換テスト11件。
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

## 次の再開点（2026-12-22）

現行Rules全文をFirebase Consoleから受領済み。内容は公開repoへ複製せずに照合した。旧 `light_*` の既存match/helper/catch-allを維持するため、追加Rulesを `existing-project-rules/firestore.rules.overlay` に分離し、`existing-project-rules/compose.mjs` でローカル合成できるようにした。

- 既存のenabled `light_admins/{uid}` を新Rulesの管理者判定へ橋渡し。Frontendの `admin-compat.js` も同じdocumentのenabled状態だけをreadし、`auth.js` / `club-admin.js` / `bands.js` の管理者判定に反映。
- 旧 `light_band_members` は新club membershipに自動昇格させない。新 `clubs/{clubId}/members/{uid}` は明示的な承認記録が必要。
- `raimei-app/sw.js` はcache version v8へ上げ、追加モジュールをshell cacheへ登録。
- `fresh-firebase/tests/existing-project-compatibility.test.mjs` にpositive/negative互換テスト11件を追加。CI上ではfresh Rules suite 39件と合わせて50/50成功（ただしCIは合成legacy fixture）。
- 詳細: `RAIMEI_FIRESTORE_RULES_REVIEW_20261222.md`、`RAIMEI_FIREBASE_RULES_HANDOFF_20261221.md`、`existing-project-rules/README.md`。

**次に必要なユーザー側作業は1つだけ**：貼ってくれた現行Rules全文をChromebook上でrepo外のローカルファイル `$HOME/light-65413-current.rules` として保存し、`existing-project-rules/README.md` の手順どおりに `RAIMEI_LEGACY_RULES_PATH="$HOME/light-65413-current.rules" npm run test:emulator` を実行する。結果を受け取ったら差分を調整する。これはlocal Emulatorのみで、Firebase Consoleには接続しない。

Rules全文を使ったテストが成功するまで、Firebase Web configは空のまま、Worker未デプロイ、AI disabledを維持する。PR #4をmergeしない。初期管理者/teacherのprovisionとGatewayのactive membership gateも、本番接続前の別レビュー項目として残す。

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
