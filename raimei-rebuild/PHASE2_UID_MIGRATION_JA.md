# Phase 2：既存UIDと旧userKeyの安全な移行設計

作成日：2026-12-05  
状態：設計・ローカル単体テスト済み。Firebase実接続・Rules Emulator・本番移行は未実施。

## 今回見つかった現行mainの認証構造

現行 `main` はFirebase Authenticationをすでに使用している。学生画面は合言葉をSHA-256で変換した擬似メールアドレス（`student-{hash}@light-65413.firebaseapp.com`）と同じ合言葉をpasswordとしてAuthへログインする。旧プロフィールは `light_users/{userKey}` にあり、`authUid` を保持する。旧記憶の一部は `light_brains/{userKey}` / `light_memories/{userKey}` を使う。

したがって、UIDを新規作成して既存ユーザーと結び直すより、既存UIDを維持しながらログイン方式とプロフィールschemaを段階移行する方が、データを失わない設計になる。

**重要：新ログインUIとRulesを準備・検証する前に、既存Authのメールアドレスやpasswordを変更してはいけない。** 現行mainは擬似メールアドレスでログインするため、Auth更新だけを先行すると旧ログインが使えなくなる。新旧ログインの同時運用が先。

## 既存Firestore参照先

現行mainの `index.html` / `admin.html` から静的抽出できたトップレベルcollectionは23件：

`light_admins`, `light_ai_providers`, `light_avatar_config`, `light_avatar_files`, `light_band_members`, `light_bands`, `light_brains`, `light_change_requests`, `light_documents`, `light_error_logs`, `light_history`, `light_history_edits`, `light_images`, `light_memories`, `light_memory_candidates`, `light_memory_files`, `light_memory_suppressions`, `light_people_index`, `light_public_settings`, `light_relations`, `light_timetable`, `light_timetable_changes`, `light_users`.

加えて `light_documents/{id}/chunks`、`light_images/{id}/chunks`、`light_avatar_files/{role}/chunks` のnested pathと、親collectionが変数で渡される削除ヘルパーがある。これはコード上の参照先であり、Rulesで許可される権限を示すものではない。

保存版v0.1.2のRulesは未指定パスをDefault Denyにする。現行mainは上記の旧collectionを使うため、このRulesをそのまま本番適用すると既存機能が壊れる可能性がある。実Rules全文が未取得なので、互換Rulesはまだ作成しない。

## 安全な移行ゲート

1. **証拠保全：** 権限を持つ管理者がFirebase Console上の現行Rules全文、Auth UID一覧、必要なschema情報、バックアップ・復旧方法を保全する。個人会話・写真本文は棚卸しに含めない。
2. **UID照合：** サインイン済みのUIDと完全一致する `light_users` の `authUid` を照合する。0件なら未一致、2件以上なら競合として停止。名前・誕生日・メール・似たuserKeyから推測しない。
3. **新旧ログイン両立：** 既存Auth UIDを保ち、本人が所有するメールと新passwordへの移行を新フロント上で実証する。メールが別UIDで使われている場合は自動統合しない。
4. **UIDプロファイル追加：** `light_user_profiles/{uid}` は新しい個人領域として追加する。旧profile・旧記憶・写真・部史のIDを一括変更しない。
5. **所属確認：** 既存membershipの証拠があっても自動で新 `light_club_members/{uid}` を作らない。権限を持つ先生/システム管理者が確認し、通常の承認フローを通す。
6. **互換検証：** personal/band/club/relatedのscope、記憶・写真、ログアウト、別端末、localStorageがない状態、他ユーザー拒否をEmulatorでテストする。

## 読み取り専用bridge

ZIP内の `phase2/src/legacy-identity-bridge.mjs` はFirestoreのquery結果を分類する純粋関数で、ネットワーク・Firestore書込・承認・削除を行わない。

- `authUid === current UID` の完全一致のみ利用。
- userKey / credentialKey とprofile document IDの不整合を拒否。
- 1人に複数profile、複数membershipのケースを検出。
- membershipのUID・userKey・bandId不一致を拒否。
- 照合結果は常に `writeAllowed:false`。一致しても人による承認が必要。
- migration proposalは新profileとpending requestの案のみを返し、membership documentは生成しない。

単体テスト17/17合格。

## 未完了

- Firebase Console上の現行Rules全文とAuth/Firestore実データの照合
- Firestore Rules Emulatorによる許可/拒否統合テスト
- 新旧ログインUIの実装とUID維持確認
- 既存管理者の明示role移行
- 学校・権限者による承認
- 実機での認証・記憶・scopeテスト

Firebase CLI/Firestore Emulatorはこの作業環境で導入がタイムアウトし、Rules実行テストは未実施。Firebase公式はLocal Emulator SuiteとRules Unit Testingを使った自動テストを推奨している：
https://firebase.google.com/docs/firestore/security/test-rules-emulator

Firebaseの既存ユーザー情報更新：
https://firebase.google.com/docs/auth/web/manage-users

