> **運用ガードレール — 製品仕様の正本ではありません**
> 製品要件は `../RAIMEI_SPEC_INDEX.md` → `../RAIMEI_MASTER_SPEC.md` が唯一の正本です。この文書はFirebaseの運用・公開時の安全確認だけを定めます。ユーザーによる別途の許可なくRules公開・本番書込・Deployを行う根拠にはなりません。

---

# ライメイ Firebase 安全ガード

1. Project IDは既存の `light-65413`。新しいProjectを作らない。
2. Rules正本は `firebase/firestore.rules` のみ。overlayや現行Rulesへの合成は行わない。
3. Rules置換前に公開中Rules全文をバックアップする。既存文書は削除されないが、旧アプリのClientアクセスは新Rulesで定義した範囲に制限される。
4. 旧データを移行・復元・上書き・一括削除しない。`light_admins/{uid}`の本人get以外は旧 `light_*` を開かない。
5. ClientからSystem Admin grant、teacher/club_admin membershipの付与・変更、assistant message作成を許可しない。
6. Join approvalはpending requestとrole=member作成をatomicにする。単独承認・role escalationは拒否。
7. Bootstrapはdry-run既定。明示tokenがなければ書き込まず、適用時もcreate-only。既存文書は上書きしない。
8. Manager grantは既存System Adminのみ実行可能。legacy teacherをSystem Adminとして扱わない。Auth userは既存のものだけ使う。
9. Node.js 24.12+ / Firestore Emulatorですべてのテストが成功するまで本番Rules公開しない。
10. CIはEmulator検証のみ。本番Firebase書込・Rules公開・Worker/Pages deploy・AI有効化・PR mergeをしない。
11. AIはfail-closedで `AI_ENABLED=false` のまま。実機試験と学校側確認の完了前に有効化しない。
