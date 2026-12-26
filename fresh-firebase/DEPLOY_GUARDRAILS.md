> **2026-12-21 現行方針による注意（最優先）**  
> この文書は過去の「新規Firebaseプロジェクト」案の履歴・参考資料であり、現在の手順として実行しない。既存Firebase `light-65413` を維持する。ライメイに別の公開済みURLや実機環境がある前提はなく、開発対象は `yakyouoranami723-cmd/light-only` のDraft PR #4 / branch `raimei/app-rebuild-2026-12-14`。URLをユーザーに要求しない。旧mainと新branchのFirestore構造は異なるため、既存データ/Rulesを変更せず互換性を確認する。  
> 詳細は `RAIMEI_CURRENT_IMPLEMENTATION_20261221.md` と `RAIMEI_EXISTING_MAIN_STATIC_AUDIT_20261221.md` を参照。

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
