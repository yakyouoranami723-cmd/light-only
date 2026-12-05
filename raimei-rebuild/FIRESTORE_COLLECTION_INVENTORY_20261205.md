# 現行main Firestore静的コレクション一覧

対象：`yakyouoranami723-cmd/light-only` の `main`、2026-12-05取得。

これは `index.html` / `admin.html` の `collection(db, '...')` / `doc(db, '...')` 静的文字列を抽出した一覧であり、現行Rulesの許可内容や実DBの存在を保証しない。

| Collection | 主な用途・注意 |
|---|---|
| `light_admins` | 管理者UID。mainのクライアント確認はenabledのみで、明示role確認が不足 |
| `light_ai_providers` | 旧AIプロバイダー設定、鍵メタデータ |
| `light_avatar_config` | Light/Otoアバター設定 |
| `light_avatar_files` | アバター本体・chunks |
| `light_band_members` | UID / userKey / bandIdの所属関係 |
| `light_bands` | バンド情報・作成者 |
| `light_brains` | userKey別の長期記憶・直近履歴 |
| `light_change_requests` | プロフィール等の変更申請 |
| `light_documents` | PDF等の資料メタデータ、nested chunks |
| `light_error_logs` | エラー記録 |
| `light_history` | 部史・イベントタイムライン |
| `light_history_edits` | 部史・記憶変更監査 |
| `light_images` | 写真記録・chunks |
| `light_memories` | 旧userKey別の記憶 |
| `light_memory_candidates` | 会話由来の記憶候補 |
| `light_memory_files` | 構造化記憶。personal/band/club/related scope |
| `light_memory_suppressions` | 記憶抑制・復元状態 |
| `light_people_index` | 人物検索補助。authUid / userKeyを含む |
| `light_public_settings` | 登録・AI等の設定 |
| `light_relations` | 関係性の記録。機微情報に注意 |
| `light_timetable` | 時間割等 |
| `light_timetable_changes` | 時間割変更 |
| `light_users` | 旧プロフィール。doc IDはuserKey、authUidを保持 |

## Nested / dynamic paths

- `light_documents/{documentId}/chunks/{chunkId}`
- `light_images/{imageId}/chunks/{chunkId}`
- `light_avatar_files/{role}/chunks/{chunkId}`
- 動的な親collection/subcollection削除ヘルパーあり。許可するパスを明示allow-list化すること。

## UID移行上の意味

現行mainでは `light_users/{userKey}` がauthUidを持ち、`light_brains/{userKey}` / `light_memories/{userKey}` は旧IDを参照する。personal scopeの `light_memory_files` / `light_images` はUIDとuserKeyの両方を扱う互換コードがある。旧document IDを一括変更してはいけない。

## 必須注意

保存版v0.1.2 Rulesは未指定pathをDefault Denyする。現行mainで使う旧collectionへのアクセスが拒否される可能性があるため、実Rules全文と全クライアントのアクセス要件を確認し、Emulatorでテストするまで本番適用禁止。Firebase公式：
https://firebase.google.com/docs/firestore/security/test-rules-emulator

本リストは静的コード調査で、現行Firestore Rules全文、実データ、外部クライアント、動的パスの完全性を証明するものではない。
