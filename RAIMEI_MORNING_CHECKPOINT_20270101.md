> **歴史的な作業記録・製品仕様の正本ではない**
> 進捗・判断時点・テスト証拠を残す履歴資料です。現行の製品要件は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` のみを参照してください。記載された当時の仕様・実装状態を現在の事実として扱わないでください。

---

# ライメイ再開チェックポイント — 2027-01-01 最終監査

## 現在地

- Repository: `yakyouoranami723-cmd/light-only`
- Branch: `raimei/app-rebuild-2026-12-14`
- Verified HEAD: `d8fb20f1773a81daf14d6c2ac515f97ca73f6c21`
- PR #4: Draft / open / unmerged。マージ・本番デプロイは行っていない。
- Firebase Project: 既存 `light-65413` / Spark。新Projectは作らない。
- Firebase Rules source: `firebase/firestore.rules` のみ。Rules本文・フォルダ分類はゼロから再設計済み。
- 旧 `fresh-firebase/` と `existing-project-rules/` は廃止。Rules/Schema/Emulator/Setup/Admin SDK scriptsは `firebase/` に統合。

## 最終コード監査で追加した修正

- Club membershipとband membershipのパスUID・文書内UID一致を必須化。
- mismatchしたmembership文書を本人が読む経路を閉じた。
- System Adminの新grantは `system_admins/{uid}` 文書内uidもAuth UIDに一致することを必須化。旧legacy roleは明示roleのみ。role欠落/不明はfail-closed。
- Club rootはクライアントから新規作成不可。信頼されたcreate-only bootstrapスクリプトだけが作成できる。
- 既存club rootにformation window fieldがない場合、初回状態を `closed` として監査付き初期化できるようにした。
- 旧合言葉ログインはFirebase Authのみ。Firestoreに合言葉/ハッシュ/旧userKeyを保存せず、旧プロフィール・旧会話・旧記憶・旧バンド所属は移行しない。
- `raimei-app/firebase-config.js` に既存production `index.html` から確認できる公開Web App設定を入力。App Check Site Keyは既存の登録/強制状況が不明なので空欄。
- `raimei-app/gateway-config.js` のWorker URLは未デプロイのため空欄維持。Cloudflare SecretsはGitHubに保存していない。

## 最新CI（同一HEAD）

| Workflow | Run | 結果 |
|---|---:|---:|
| App PR | 53121319408 | 182/182 PASS |
| App push | 53121314932 | PASS |
| Gateway PR | 53121319434 | 167/167 PASS |
| Firestore Rules PR | 53121319409 | 69/69 PASS |

GatewayはWrangler bundle dry-run、AI無効local workerd `/health` smokeもPASS。Rulesテストは `firebase/firestore.rules` 自体をFirestore Emulatorに読み込む。旧Rules overlayやsynthetic fixtureは使わない。

## 既存Firebaseへ適用する場合

1. 現行Rulesをrollback用にFirebase Consoleから別途バックアップする。新Rulesへ合成しない。
2. `firebase/firestore.rules` 全文をConsoleのRules欄に置き換える。保存データ/Authアカウントは削除されないが、旧 `light_*` はライメイClientから原則アクセスできなくなる。例外は本人UIDの `light_admins/{uid}` getのみ。
3. bootstrapはdry-run既定。既存の有効なSystem Adminが必要。旧teacherやroleless文書を自動昇格しない。
4. Cloudflare SecretsをWorker Secretsとして登録。Rate Limiting namespace ID `20270101` のアカウント内未使用を確認。Workerを `AI_ENABLED=false` のままデプロイし、URLを `raimei-app/gateway-config.js` に設定。
5. AIを有効にする前にiPhone Safariとホーム画面PWAでログイン、club join、personal memory/PDF local storage、backup vault、admin/teacher role boundary、通知一覧、band formation windowを確認。
6. 条件が整った別段階でAIを有効化し、Gemma 4日本語会話、履歴保存、Light/Oto切替、retry、二重送信、権限外の拒否を確認する。

## 未完了・意図的に停止中

- Firebase ConsoleへのRules公開、実Firestore接続/書込み、Cloudflare Worker deploy、実Gemma推論、GitHub Pages公開、iPhone実機テストは未実施。
- Cloudflare SecretsとWorker URLは利用者側操作が必要。
- 初代バンマスの選出/任命方法が未決定。`masterUid=null` / `pending_policy` のまま。新規バンド加入はその決定まで停止。
- Google Sheets timetable自動同期、通知/Push自動生成、会話からの自動記憶統合、voice/camera、avatar upload/3D renderingは別マイルストーン。現在の第1段階をそれらが完了したと偽らない。
- 先生/学校との利用確認はユーザー本人側。

## 安全境界

Firebase本番書込、Rules公開、Cloudflare deploy、AI_ENABLED=true、Pages deploy、PR mergeは行っていない。既存Rulesはrollback用に保存するが新Rulesへ合成せず、旧データ移行・削除は行わない。