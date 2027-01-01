# ライメイ Firebase — 安全ガード

対象は既存Project `light-65413` / Firebase Spark。新規ProjectやBlaze移行を前提としない。

1. Rulesは `firebase/firestore.rules` の単一正本。overlayや新規Project用Rulesとの合成はしない。
2. 公開前に現在のRulesをローカルバックアップする。新RulesはConsoleで全文置換する。コードやCIから自動公開しない。
3. Rules置換はFirestore文書・Authアカウント・Storageデータを削除しない。ただし旧 `light_*` collectionへのクライアントアクセスは原則denyになり、旧アプリが使えなくなる可能性がある。
4. `light_admins/{uid}` は本人のgetのみ。旧System Adminのrole判定と旧Teacherの部活管理権限は明確に分離し、TeacherをSystem Adminへ昇格させない。
5. 新membershipは明示申請と承認で付与。旧band membershipから新membershipを推定しない。
6. 新規AI会話作成とuser message作成はactive club membership必須。個人記憶と暗号化backupはowner-onlyで承認前も利用可能。
7. `prepare-existing-project.mjs` はdry-runが既定。Apply tokenがある場合でも不足する `system/config` / `system/schema` / `clubs/light-music-club` だけをcreate-onlyで作り、既存文書に触れない。
8. SetupはAuth account、personal profile、teacher account、membership、legacy dataを作成・更新しない。
9. `grant-club-manager.mjs` は既存System Adminと対象Auth UIDが確認できた場合だけ、新membershipをcreate-onlyで追加する。既存文書は上書きしない。
10. Worker公開、Gemma有効化、Pages公開、PR merge、本番Rules公開は別々の明示ゲート。

## Emulator

```bash
cd firebase
npm install --no-audit --no-fund
npm run check
npm run test:emulator
```

Emulatorは `demo-raimei-firestore-rules` を使う。live Firebaseには接続しない。
