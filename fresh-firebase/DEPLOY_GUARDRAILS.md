> **2026-12-21 現行方針による注意（最優先）**  
> この文書は過去に検討した「新規Firebaseプロジェクト」案の履歴・参考資料であり、現行のデプロイ手順として実行しない。現在は既存 Firebase `light-65413` を維持する方針。新規Projectの作成、旧ProjectのRules変更、データ移行は行わない。実際の公開URL・配信元・Firebase構造をread-onlyで照合し、互換性を確認してから必要な作業を再設計する。既存のデータを破壊する可能性があるコマンドや設定変更は禁止。  
> 現行の実装/ブロッカーは `RAIMEI_CURRENT_IMPLEMENTATION_20261221.md` を参照。

# Deployment guardrails

1. Never select `light-65413`.
2. New Firebase project only.
3. Deploy Firestore rules/indexes only. This package has no Firebase Hosting, Functions, Storage, or Auth deployment configuration.
4. Run Emulator tests before deploy.
5. Verify the active Project ID immediately before `firebase deploy`.
6. The bootstrap script writes only four initial documents and refuses any non-empty database.
7. The initial club script creates a new club only when its target ID does not exist.
8. Client-side writes can never create or modify `system_admins`.
9. No legacy import, migration, purge, or delete scripts are included.
