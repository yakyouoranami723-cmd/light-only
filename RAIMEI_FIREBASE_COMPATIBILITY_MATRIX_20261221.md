> **歴史資料・現行仕様ではない — 参照順の固定**
> この文書は当時の判断・実装・進捗の証拠として保存しています。現行製品仕様の決定権はありません。読む前に `RAIMEI_SPEC_INDEX.md` と `RAIMEI_MASTER_SPEC.md` を参照してください。内容に相違がある場合はMasterを優先し、新しい本人決定があればMasterを先に更新してください。削除せず、履歴・証拠として保持します。

---

# 既存main ⇄ ライメイ再構築 branch 互換性マトリクス（2026-12-22）

## 対象と前提
- 旧mainの静的コード: `index.html` commit `66089556d2ec3a575dc93f466ab0c522599b2e15`
- 新branch: `raimei/app-rebuild-2026-12-14`、Draft PR #4
- 既存Firebase project: mainのWeb configで `light-65413` と確認
- 現行Firestore Security Rules全文は2026-12-22にユーザーから受領。Rules内容は会話内で照合し、公開repoへ全文を複製していない。Indexes、Console設定、Firestore実データは未取得。
- ユーザー方針: 既存 `light-65413` を維持。既存データを破壊・削除・一括移行しない。新しい公開URLや実機テスト済みサイトがある前提にしない。

## 互換性マトリクス

| 領域 | 旧mainで確認した構造 | 新branchの構造 | 互換性 | 実装上の扱い |
|---|---|---|---|---|
| Firebase Project | `light-65413` | blank config、Project IDを入力して初期化 | 接続先は一致可能 | configは空を維持。Project ID拒否ガードは撤去済み。値の設定はRules確認後 |
| Authentication | Email/Password Auth。入力passphraseから `student-{SHA256(passphrase)}@light-65413.firebaseapp.com` を生成し、passphraseをpasswordに使用 | 通常Email/Password + 旧SHA-256 email導出adapter | **互換adapterを実装済み**。旧Auth UIDを維持しつつ、Firestore旧プロフィールpathは読まない | 旧Auth accountを削除・再作成しない。新 `users/{uid}` profileは本人が入力した新displayNameで必要時のみ作成。Rules未検証のため実ログインは未確認 |
| User profile | `light_users/{userKey}`。userKey/credentialKey、authUid、username/name/displayName、birthday、bandId/bandName、loginCount等 | `users/{uid}`。UID doc ID、displayName、schemaVersion等 | **Path/ID/fields非互換** | profileを別々に保持するか、本人認証を維持した明示的link adapterを作る。自動削除/renameしない |
| Club membership | `light_band_members/{bandId}_{uid}` はバンド所属を表す。mainコードに独立したclub-level member pathは確認できない | `clubs/{clubId}/members/{uid}` にstatus active、roleを保持 | **意味上も非互換**。band memberをclub active memberと同一視できない | Gatewayのmembership checkを既存の正規承認データへ対応させる。確認できない場合はfail-closed |
| Band membership | `light_bands/{bandId}` / `light_band_members/{bandId}_{uid}` | `clubs/{clubId}/bands/{bandId}` / subcollection `members/{uid}` | **Pathとmember schemaが非互換** | 旧IDと新IDのmappingを作る場合も一意性/承認状態を検証。slug/IDの推測変換禁止 |
| Conversation | `light_brains/{userKey}` のsummary/recentHistory。旧mainは会話履歴も個体単位の配列として保持 | `users/{uid}/conversations/{conversationId}/messages/{messageId}` | **1 document history ⇄ conversation/message subcollections** | 既存brainを上書きせず、新会話は別保存。必要なら読み取り専用import/archive converterを後段実装 |
| Personal memory | `light_memories/{userKey}` のreflections/facts、`light_memory_files` のpersonal scope | `users/{uid}/memories/{memoryId}` | **Path/fields非互換** | scopeIdがuidかuserKeyか確認し本人所有を再検証。本人に紐づけ不能なら取込まない |
| Shared memory | `light_memory_files` に `scopeType=club/band/related`, `scopeId`, relatedUids, privacy, certainty, validity, tags, source等 | `clubs/{clubId}/knowledge` / `clubs/{clubId}/bands/{bandId}/knowledge` | **Scopeモデル非互換**。旧related scopeは新設計で無効 | club/bandごとに閲覧資格とprivacyを再判定。related scopeを自動共有化しない |
| Documents/PDF | `light_documents/{id}/chunks/{id}` にPDF抽出テキスト。旧mainはテキスト抽出が中心 | PDF原本は端末IndexedDB。ページをCanvas描画。branchの共有PDFは無効 | **保存方式・可視情報が非互換** | 既存text chunksを原本画像とみなさない。移行する場合は既存テキストの由来/制限を明示した別資料として扱う |
| Photos | `light_images/{imageId}`。scope/privacy/referenceAllowed/relatedUids等を使う | branchで一般画像共有/アップロードは無効 | **未対応** | 画像原本や権利/ownerを確認せず新共有空間へ複製しない |
| Timeline | `light_history/{eventId}`、`light_history_edits/{id}` | band events / club audit関連のappend-only data | **Schema差異** | 過去履歴を現在イベントや運用状態としてそのまま利用しない |
| Timetable | `light_timetable` / `light_timetable_changes` と、既存の先生管理Google Sheetsが正本 | `clubs/{clubId}/timetables` はread-only mirror候補 | **新branchの書き込みは停止** | Google Sheetsを正本として保持。read-only同期はまだ未接続。アプリから追加/編集せず、Rulesもcreate/update/deleteを拒否 |
| Equipment/Troubles | 旧main機能棚卸しでは既存の共有knowledge/記憶と異なる箇所あり。branchでは新構造 | `clubs/{clubId}/bands/{bandId}/equipment` / `troubles` | **新規領域** | 既存旧collectionがあるとは推定せず、新規データとして権限設計後に追加 |
| AI connection | Firebase AI Logic / Gemini Developer APIを旧main clientから呼ぶコード。App Check keyはソース上空欄 | Cloudflare Worker / Workers AI Gemma 4固定。Gateway/実接続未設定 | **接続方式非互換** | Gemini direct-callを再利用しない。Firebase ID token→Worker→authorization gate→Gemmaの経路を使う |

## 互換性対応の優先順位
1. **Auth identity**: 既存passphrase-derived emailと新email loginを、同じUID維持・併存・移行のどれで扱うかを明示する。既存Auth accountを上書き/削除しない。
2. **Membership authorization**: club-level approved membershipの根拠を決める。旧band membershipをclub membershipへ読み替えない。承認できないUIDはGateway拒否。
3. **User profile**: 旧userKeyをAuth UIDと混同しない。既存 `light_users` は正本として保全し、新 `users/{uid}` は同じownerの追加profileとしてのみ検討。
4. **Personal data**: `light_brains` と `light_memories` / `light_memory_files` のscopeを分け、本人owner proofとprivacyを検証。共有対象は自動コピーしない。旧 `light_users/{passphrase}` は秘密の合言葉をdoc IDとして使うため、新branchからreadしない。
5. **Club/band knowledge**: clubIdとbandIdの対応を別途定義し、legacy `light_people_index` などの検索用indexを権限データとして扱わない。
6. **Firestore Rules**: 現行Rules全文を受領済み。旧Rules本文を保持した追加overlayと完全版候補を生成済み。合成fixtureではpositive/negative testが通過。受領した実Rules全文とoverlayのEmulatorテストは未実施なので公開禁止。

## 実装判断（今回確定したこと）
- 旧mainの既存コレクションを新branchのpathへrename/migrateしない。
- 新branchの `fresh-firebase/firestore.rules` を `light-65413` にそのままdeployしない。
- `firebase-config.js` は空のまま維持し、既存Project IDを受け入れる関数に修正済み。実Web configはまだ接続しない。
- Gatewayの `clubs/{clubId}/members/{uid}` active checkは新しい承認済みmembershipを前提にfail-closed。旧mainの `light_band_members` から自動変換しない。
- 旧Authの非破壊ログインadapterを追加済み。旧合言葉→旧SHA-256 email→同じAuth UIDで認証する。**新branchは旧 `light_users/{passphrase}` を読み出さない**（旧版では合言葉がFirestore document IDとして使われるため）。本人が新しい表示名を入力し、新 `users/{uid}` を必要時のみ作成する。旧プロフィール・記憶・バンド所属は変更/移行しない。実Auth/Rules接続は未検証。
- `raimei-app/tests/membership-compatibility.test.mjs` で、旧Auth loginが旧プロフィール/旧band membershipを読まず、別途pendingのclub参加申請が必要で、club managerの承認処理だけがactive membershipを作ることを静的テスト化した。
- 現行Rulesを受領したので、旧Rulesの代表fixtureと新Rules overlayを合成するEmulatorテスト11件を追加。既存のfresh Rules test39件と合わせて50/50成功。App 93/93、Gateway 28/28も成功。いずれもCI/Emulatorであり、実Firebase接続ではない。

## 2026-12-22 現行Rules受領後の実装・検証（最新）

- 現行Rules全文はユーザーから受領。旧 `light_*` match/helper/permissionはこの作業では変更しない。
- `existing-project-rules/compose.mjs` は新overlayを既存documents block内の**catch-all deny直前**へ挿入する。catch-allの後ろではない。
- 合成版候補は `/mnt/data/RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-22_LATEST.rules`。1,122行 / 60,907 bytes。旧Rulesの挿入前prefixとcatch-all suffixを維持し、追加部分を除くと原文へbyte-for-byte復元できる。旧 `light_*` match 26件は保持。
- 旧 `light_admins/{uid}` のenabled grantを `raimeiSystemAdmin()` とfrontend admin stateへ橋渡し。disabled adminは拒否。
- 旧 `light_band_members` は旧バンドの所属記録のみ。新しいclub membershipの承認証明に使わない。
- Club join approval/member creation、band founding approval/band creation、band join approval/member creationはtransaction + Rulesのpost-commit validationで紐付け、既存membershipの自動上書きを禁止。
- 初代バンマス制度は未決定。以前の「メンバー投票→先生が最多得票者を確定」は未承認の実装案だったため、投票UI・投票path・role promotionを停止。新バンドは `masterElectionStatus: pending_policy`。決定まで新規バンド加入は停止。現行のband request initiator/approval authorityも暫定。
- Timetableは先生管理Google Sheetsを正本とし、アプリ側の書き込みUI/API、Rulesのwriteを停止。
- Emulator CI: **53/53 pass**（commit `03a8839`）。ただし旧Rules互換テストはsynthetic fixture。App **93/93**、Gateway **28/28**も同commitでpass。実Rules全文をEmulatorで実行した結果ではない。
- 実Rules全文 + 最新overlayは静的検査済み（原文一致、balanced delimiters、single wrapper/documents match/catch-all、read-only timetable、bandmaster vote/promotion disabled）。Firestore Emulatorによるexact source testは未実施。
- Firebase ConsoleにRules publishしていない。Firebase Web configは空、Worker未deploy、AI disabled、PR #4 Draft/未merge。


## 未取得情報
- Firestore indexes、Console設定、実データのcollection/document分布とアクセス分布（個人情報・実データはこのrepoに取得しない）
- Firebase Authentication Users一覧とUID mapping（個人情報なのでこのファイルに取得・記録しない）
- App Check enforcement、Authorized domains、Auth provider settings
- mainのGitHub Pages配信URLと実機実行結果（ユーザーは未テストと説明済み。現状は必須ブロッカーではない）
