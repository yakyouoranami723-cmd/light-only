# ライメイ再開チェックポイント — 2027-01-01（Rules全面再構築後）

## 現在の確定方針

- Firebaseは既存 `light-65413` を継続し、Spark無料枠を維持する。新規Projectは作成しない。
- **Firestore Rules本文はライメイ用にゼロから再構築してよい。** 旧Rules本文を残す/合成する必要はない。唯一の正本は `firebase/firestore.rules`。
- 既存Firestore文書・Authアカウントは削除・上書き・一括移行しない。Rules置換は保存データの削除ではなく、Client SDKからのアクセス許可を変更する。
- 旧 `light_*` データはライメイClientから原則アクセス不可。例外は本人UIDの `light_admins/{uid}` getのみ。旧プロフィール・会話・記憶・旧バンド・旧アバターの移行は行わない。
- 旧teacherは `light-music-club` のclub managerに限定。明示的な旧 `system_admin` / `developer`、または有効な新 `system_admins` grantだけがSystem Admin。role不明/欠落は拒否。
- Clientは任意のteacher/club_admin membershipを作れない。一般memberの作成はpending join requestの承認と同一atomic writeのみ。teacher/club_admin/system_admin grantはAdmin SDK経路。
- AIモデルはCloudflare Workers AI `@cf/google/gemma-4-26b-a4b-it` 固定。AIは `AI_ENABLED=false` のまま。部活承認前のAI会話ロックも維持。

## GitHubの現在地

- Repository: `yakyouoranami723-cmd/light-only`
- Branch: `raimei/app-rebuild-2026-12-14`
- 検証対象のコードHEAD: `ad3433e6d7654d4655ccf9c799a9d7c3a8213f3f`
- PR #4: Draft / open / unmerged。merge禁止。
- Firebaseの正本: `firebase/` のみ。旧 `fresh-firebase/` と `existing-project-rules/` は削除済み。
- App: `raimei-app/`、Gateway: `raimei-gateway/`。Root `index.html` はPWAへ案内、`admin.html` は管理サイト。

## 今回の変更

1. 旧overlay前提を廃止し、完全なRules全文 `firebase/firestore.rules` を唯一の正本にした。
2. `fresh-firebase/` と `existing-project-rules/` を `firebase/` に統合。Rules、schema manifest、Emulator tests、セットアップ説明、非破壊セットアップスクリプトを一か所に整理。
3. `light_admins/{uid}` は本人のgetのみ。その他旧 `light_*` はdefault deny。
4. 旧teacherの範囲を `light-music-club` のみへ限定。role欠落をSystem Admin扱いするテスト期待を修正し、fail-closedに統一。
5. Club membershipは承認申請と同時のrole=member作成に限定し、Client update/deleteを拒否。単独承認、管理者roleの自己付与、任意member作成を拒否。
6. Band formation/join request、band作成・member作成のtimestampを `request.time` に結び、承認＋結果作成をatomicに限定。初代バンマス未決定中のband joinを拒否。
7. `firebase/schema/manifest.json` を現行実装の実パスに合わせ、`band_requests`・`equipment_proposals` 等を明記。
8. Setup scriptは既存Project IDを二重確認し、dry-run既定・create-onlyで不足文書だけ扱う。Auth作成や旧データ移行は行わない。

## CI / Emulator確認

同一コードHEAD `ad3433e6d7654d4655ccf9c799a9d7c3a8213f3f` で全て成功。ログの件数を確認済み。

| Workflow | Run | 結果 |
|---|---:|---:|
| App | 53110672968 | 182/182 PASS |
| Gateway | 53110672949 | 167/167 PASS |
| Firestore Rules | 53110672997 | 65/65 PASS |

Gatewayはテスト・構文検査・Wrangler bundle dry-run・AI無効のlocal workerd `/health` smokeまで成功。RulesはFirestore Emulatorを使った65件で、失敗0。

このPASSはソース/テスト/Emulator/ローカルWorkerの検証。**本番Firebaseでの公開・実データ疎通・公開Worker・実Gemma推論・iPhone実機受入を意味しない。**

## 重要な公開前注意

Rulesを置き換えると旧アプリや旧画面から `light_*` へのClientアクセスも原則拒否される。データ自体を削除しないが、旧データを使うアプリが同じProjectで今後も必要かはConsole公開前に判断が必要。rollback用に現在公開中Rules全文を保存するが、それを新Rulesへ合成する必要はない。貼り付ける場合は `firebase/firestore.rules` 全文で置き換える。

## 未完了・実環境ゲート

- Firebase Web App config `raimei-app/firebase-config.js` とGateway URL `raimei-app/gateway-config.js` の実値入力。
- 既存Projectのbootstrap/初期System Adminが成立するAuth UID・権限経路の確認。現行スクリプトは既存System Adminが前提。role不明/legacy teacherを自動昇格しない。
- Cloudflare Secrets設定、Rate Limiting namespace IDの未使用確認、WorkerのAI無効状態での実公開・health確認。
- AI有効化、実Gemma日本語会話、PWA表示、リロード後履歴、iPhone Safari/ホーム画面PWA実機受入。
- 初代バンマス方針の決定。決定までバンド加入承認は停止。
- Google Sheets時間割自動同期、通知の自動生成/Push、会話連動の自動記憶統合、3Dアバター表示/アップロード。

学校・先生との確認はユーザー本人側。Production Rules公開、Firestore実データ書込、Worker/Pages deploy、AI有効化、PR mergeは未実施。
