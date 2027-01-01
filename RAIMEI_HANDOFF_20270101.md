> **運用・進捗記録／製品仕様の正本ではない**
> この文書は作業経緯・テスト・担当・次の手順を記録する補助資料です。製品仕様の判断権限はありません。作業開始時は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` を読み、機能の採否・人格・教育方針・保存範囲はMasterに従ってください。ここに古い方針や当時の状態が残っていても、現行判断へ持ち込まないでください。

---

# ライメイ — コード完成後のユーザー作業一覧

現行ブランチのコード・Rules・セットアップコードはGitHub CI/Emulatorで検証済み。これは実サービスが稼働中という意味ではない。

## 検証済みコード

- Branch HEAD: `095b462b79ac5c08dd071f9bc149690c40b40cb7` (final documentation-only follow-up).
- Latest fully verified source-and-documentation HEAD: `6120e5852595a79135ca34741fe14bf399ed8c80`.
- Runtime source HEAD: `d8fb20f1773a81daf14d6c2ac515f97ca73f6c21` (config + security code; all three CI workflows passed on the verified follow-up HEAD).
- App: 182/182 test PASS
- Gateway: 167/167 test PASS、Wrangler bundle dry-run PASS、AI無効local workerd health PASS
- Firestore Rules: 69/69 Emulator test PASS
- PR #4はDraft/open/unmerged。mainへマージしていない。
- Firebase Rules単一正本: `firebase/firestore.rules`
- Firebase public Web App config: `raimei-app/firebase-config.js` に入力済み
- Worker URL: `raimei-app/gateway-config.js` は未入力（Worker未公開のため）

## ユーザーが操作する順番

1. **Firebase Console**: 現行Rulesをrollback用にバックアップ。`firebase/firestore.rules` を全文置換して公開する。保存データ/Authアカウントは削除しないが、旧 `light_*` のクライアントアクセスは本人 `light_admins/{uid}` get以外閉じる。
2. **Firebase初期化**: 既存の有効なSystem Admin Auth UIDがあることを確認。`firebase/README_SETUP_JA.md` のdry-runを先に実施し、想定パスだけ不足分を作る。旧teacher/roleless管理者をSystem Adminへ昇格しない。
3. **Cloudflare Secrets**: `raimei-gateway/README_DEPLOY_JA.md` の3 SecretsをCloudflareへ登録。値はGitHub/チャットに貼らない。Rate Limit namespace ID `20270101` の未使用を確認。
4. **Worker**: `AI_ENABLED=false` のままdeployして `/health` がok / aiEnabled falseを返すことを確認。実URLを `raimei-app/gateway-config.js` に設定。
5. **iPhone**: Safariとホーム画面PWAでログイン、参加申請、承認前AIロック、個人記憶/PDF、バックアップ、通知一覧、先生管理、バンド期間表示を確認。
6. **AI有効化**: 先生/学校側の確認完了後にだけ `AI_ENABLED=true`。Gemma 4日本語応答、Light/Oto切替、履歴保存、retry、二重送信、未承認ユーザー拒否を確認。

## まだ完成扱いにしない機能

初代バンマス制度は決定待ちのため、初代master選出と新規band加入は停止中。Google Sheetsの自動同期、Push通知生成、会話からの自動記憶統合、音声/カメラ、3Dアバター表示は別マイルストーン。現在のコードにある表示・基盤を、未実装部分まで完了と見なさない。

実環境へのRules公開、Bootstrap適用、Cloudflare deploy、AI enable、Pages deploy、PR mergeは実施していない。