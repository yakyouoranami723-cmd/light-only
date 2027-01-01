# ライメイ Firebase 現在地 — 既存Projectを維持したRules再構築

更新日: 2027-01-01  
対象: 既存Firebase `light-65413` / Spark  
作業PR: [#10 — Firestore Rules再構築](https://github.com/yakyouoranami723-cmd/light-only/pull/10)

## 有効な前提

- Firebase Project `light-65413` とSparkを維持。新規Projectは作成しない。
- Firestore Rules本文とFirebaseフォルダ構成はゼロから再設計・置換してよい。
- ただし既存Authアカウント/UID、Firestoreデータ、Storageデータは削除・上書き・一括移行しない。
- 旧版Authは既存Auth UIDへログインするためだけに使い、旧プロフィール・旧記憶・旧バンド所属は新Raimeiデータへ移さない。
- 旧Teacherは部活管理ロールのみ。System Adminへ昇格させない。
- 新membershipは明示的な申請と承認。旧バンド所属は新membershipにしない。
- 承認前の会話作成・送信・再試行は不可。本人の個人記憶・暗号化バックアップ・既存履歴は本人の範囲で使える。
- Gemma推論はCloudflare Worker側で停止したまま。実AIや本番公開は別ゲート。

## Rules再構築の進捗

1. App/Gatewayが使用するFirestoreパスをソースから棚卸し。
2. Rulesに不足していた旧 `light_admins/{uid}` 本人読取とLegacy role判定を追加。
3. Legacy System AdminとLegacy Teacherを分離。Teacherにはclub manager権限だけを与える。
4. Rules側にもactive membership gateを追加し、承認前のconversation create / user-message createを拒否。
5. 個人memory / backupと会話履歴読み取りの承認前利用をテスト。
6. 旧 `light_*` データは残るが新Rulesからは参照させない。
7. Firebaseフォルダは `firebase/` に単一化し、overlay/composer方式を現行経路から外す作業中。

## 検証

- Commit `6aa2e819cdc088581dc88441c52bbedb2be9d3e3` のRules Emulator CI: **106/106 pass**。
- Commit `e9290aa597d54a4700b7cb80f23235b3e79dff81` でdisabled/unknown role拒否、legacy role list拒否、承認前backup createを追加。新CIは要確認。
- Emulator結果はsynthetic test dataであり、本番Firebase接続・Rules公開・iPhone実機受入の証拠ではない。

## 本番操作の状態

Firestore Rules公開、Firebase実データ書込み、Cloudflare Worker deploy、AI有効化、Pages公開、PR #4 mergeはいずれも未実施。
