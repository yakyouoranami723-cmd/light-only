> **歴史資料・現行仕様ではない — 参照順の固定**
> この文書は当時の判断・実装・進捗の証拠として保存しています。現行製品仕様の決定権はありません。読む前に `RAIMEI_SPEC_INDEX.md` と `RAIMEI_MASTER_SPEC.md` を参照してください。内容に相違がある場合はMasterを優先し、新しい本人決定があればMasterを先に更新してください。削除せず、履歴・証拠として保持します。

---

# 既存main / light-65413 静的コード監査（2026-12-21）

## 監査範囲
- Git repository: `yakyouoranami723-cmd/light-only`
- 既存main: `index.html` commit `66089556d2ec3a575dc93f466ab0c522599b2e15`
- 新開発branch: `raimei/app-rebuild-2026-12-14`
- 新branchのFirestore schema: `fresh-firebase/schema/manifest.json` / Rules: `fresh-firebase/firestore.rules`
- 方法: GitHub上のコードをread-onlyで取得・比較。Firebase Console、実Firestore、実Auth、公開サイト、iPhone実機にはアクセスしていない。

## 確認できた既存mainの接続情報
- mainの `index.html` はFirebase Web SDK 12.19.0を使用する。
- ソース内のFirebase projectIdは `light-65413`、authDomainも同Projectを示している。
- 認証方式はFirebase AuthenticationのEmail/Password。旧版では入力合言葉のSHA-256を仮メールアドレスに変換し、パスワードと組み合わせる方式。
- mainのコードは旧コレクション `light_users/{userKey}` をプロフィールの主な保存先にし、Auth UIDを `authUid` として記録する設計。
- 旧mainはFirebase AI Logic / Gemini Developer APIへクライアントから直接接続するコードを含む。App CheckのreCAPTCHA Enterprise site keyはソース上空欄。現行の利用可否やConsole enforcementは未確認。
- この監査では公開URLやPages deployment、実サービス接続の実在は確認していない。mainのコードにFirebase project設定があることだけを確認した。

## 旧版でコード上確認できた主要コレクション
| Collection / path | コード上の役割・確認できたデータ |
|---|---|
| `light_users/{userKey}` | 旧プロフィール。credentialKey/userKey、authUid、username、name/displayName、birthday、bandId/bandName、role、loginCount等 |
| `light_bands/{bandId}` | バンド名、normalizedName、createdByUid、作成/更新時刻 |
| `light_band_members/{bandId}_{uid}` | uid、userKey、bandId、bandName、作成/更新時刻 |
| `light_people_index/{sanitizedUserKey}` | userKey、authUid、name、normalizedName、band、role、visibility |
| `light_public_settings/{documentId}` | `registration`、`ai` 等の公開設定ドキュメント参照を確認 |
| `light_brains/{userKey}` | authUid、userKey、summary、recentHistory、band情報 |
| `light_memories/{userKey}` | reflections、facts |
| `light_memory_files/{memoryId}` | title/details、source、scopeType/scopeId、band、privacy/adminVisible、certainty/validity、tags/keywords、owner/authUid、suppression/reference状態等 |
| `light_images/{imageId}` | 写真記憶。scope・privacy・relatedUids等を使った参照制御を確認 |
| `light_documents/{documentId}` + `chunks/{chunkId}` | PDFメタデータとテキストチャンク。旧方式はテキスト抽出 |
| `light_history/{eventId}` | club/bandのタイムライン・部史 |
| `light_history_edits/{editId}` | 記憶/履歴の変更監査 |
| `light_memory_suppressions/{id}` | 忘却・保存停止の抑制記録 |
| `light_relations/{id}` | 人物/バンド/記憶間の関係 |
| `light_timetable/{id}`、`light_timetable_changes/{id}` | 部活/バンド予定と変更 |
| `light_change_requests/{id}` | プロフィール等の変更申請 |
| `light_error_logs/{id}` | エラー記録 |
| `light_avatar_files`、`light_avatar_config` | 旧アバター素材/設定の参照を確認 |

上記はコードでの参照確認であり、現行Firestore内に全てのコレクション/ドキュメントが存在するという証明ではない。Security Rules、indexes、個々の文書の実データは未確認。

## 新branch側のデータ構造との不一致
新branchの `fresh-firebase/schema/manifest.json` と `fresh-firebase/firestore.rules` は以下を前提に設計されている。
- `users/{uid}` と配下の `conversations` / `memories` / `notifications` / backups等
- `system_admins/{uid}`
- `clubs/{clubId}/members/{uid}`、`join_requests`、`knowledge`、`announcements`、`timetables`、`bands`
- `clubs/{clubId}/bands/{bandId}/members`、`knowledge`、`equipment`、`troubles`、events等

これらは旧mainの `light_users` / `light_bands` / `light_band_members` / `light_memory_files` 等とはpath・document ID・認証ID・scopeの持ち方が異なる。従って新branchのRulesをそのまま既存Projectへデプロイするのは不可。旧データ/Rulesを上書きする手順も作らない。

## 現時点の判断
- プロジェクト/開発対象の正本: `yakyouoranami723-cmd/light-only` のDraft PR #4と `raimei/app-rebuild-2026-12-14` branch。ユーザーはこのrepo/branchを現時点の作業範囲として指定済み。
- **実機公開URLを探すタスクは存在しない。** ユーザーはライメイをまだ実機テストしておらず、実公開済みの現行ライメイURLも作業前提ではないと明言した。以後URLを要求しない。
- P0は「正本repo/branch/PRの確定」についてPASS。実機公開/Pages配信先は未作成・未検証の段階として別管理。
- Firebase targetは既存 `light-65413` を維持する方針。新branchの `firebase-config.js` はまだ空で、旧project IDを禁止するガードが以前入っていたため、2026-12-21に既存project IDも受け入れ可能なロジックへ修正。ただし実Web App config値はまだ設定していない。
- 既存mainと新branchのschema差は実在するコード差分として確認済み。安全な実装には、旧collectionを壊さず新機能を追加する設計、または読み取り互換レイヤーが必要。
- mainに `firestore.rules`、`firebase.json`、`.firebaserc` は見当たらず、Console上の現行Rulesはここから復元できない。

## 次の技術作業
1. 旧mainのcollection/document fieldsと、新branchのrepository/schemaを機能ごとに対応付けた「互換性マトリクス」を作る。
2. Auth identity: 旧版の `student-{SHA256(passphrase)}@light-65413.firebaseapp.com` + passphraseと、新branchの通常Email/Passwordをどう共存させるかをコード上で設計し、既存UID/アカウントを削除・強制移行しない。
3. Firestore Rulesは実Consoleの現行内容がないため推測して置き換えない。追加パスの最小Rulesを作っても、既存Rulesと統合しない限りdeploy不可と明記する。
4. Gatewayのmembership checkは現在 `clubs/{clubId}/members/{uid}` を要求する。現行旧データの `light_band_members` はclub membershipそのものではないため、承認済みclub membershipの対応づけを実装・テストしてから接続する。
5. 個人の会話/記憶、部活共有知識、バンド固有情報を別々に対応付け、旧データを自動的に全員共有化しない。

## 禁止事項
- `light-65413` のデータ削除/移行/上書き。
- 現在のFirebase Security Rulesの推測再構成・丸ごと置換。
- 新branchの `fresh-firebase/firestore.rules` の無確認デプロイ。
- main、GitHub Pages、実Firebaseへの書き込み。
- 実部員の個人データを外部AIへ送信。
