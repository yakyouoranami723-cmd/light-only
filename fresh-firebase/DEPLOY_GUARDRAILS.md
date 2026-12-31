# ライメイ Firebase — 安全ガード

この構成は新しい空のFirebaseプロジェクト専用。旧 `light-65413` は使用しない。

1. **Project IDを2回照合**する。設定値が一致しない場合は停止。
2. `light-65413` をBootstrap/初期部活スクリプトで明示拒否する。
3. BootstrapはAuth UIDを検証し、Firestoreにルートコレクションが存在したら停止。
4. Bootstrapが作成するのは4文書のみ：`system/config`、`system/schema`、`system/bootstrap`、`system_admins/{uid}`。
5. 初期部活スクリプトは新規の `clubs/{clubId}` だけ作成し、既存文書を上書きしない。
6. 初代System Adminをteacherへ自動変更しない。先生Authやteacher membershipは勝手に作らない。
7. Client SDKから `system_admins` を作成・変更できない。
8. 旧アカウント・旧文書・旧Rules・旧バックアップの移行、復元、削除はしない。
9. Firestore Rulesの本番公開は、対象Project IDとEmulator結果を確認してから別途実施する。
10. Cloudflare Workerの公開・AI有効化はFirebase初期化とは分離し、AIはfail-closedのまま維持する。

## Emulator

```bash
cd fresh-firebase
npm install --no-audit --no-fund
npm run test:emulator
```

`--project demo-raimei-fresh-rules` を利用するため、実Firebaseへ書き込まない。
