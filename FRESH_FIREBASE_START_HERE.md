> **2026-12-21 現行方針による注意（最優先）**  
> この文書は過去の「新規Firebaseプロジェクト」案の履歴・参考資料であり、現在の手順として実行しない。既存Firebase `light-65413` を維持する。ライメイに別の公開済みURLや実機環境がある前提はなく、開発対象は `yakyouoranami723-cmd/light-only` のDraft PR #4 / branch `raimei/app-rebuild-2026-12-14`。URLをユーザーに要求しない。旧mainと新branchのFirestore構造は異なるため、既存データ/Rulesを変更せず互換性を確認する。  
> 詳細は `RAIMEI_CURRENT_IMPLEMENTATION_20261221.md` と `RAIMEI_EXISTING_MAIN_STATIC_AUDIT_20261221.md` を参照。

# 新しいFirebase環境を使う場合の開始点

今回の決定に合わせ、旧 `light-65413` を継続利用せず、新規Firebaseプロジェクトを作成するための基盤を `fresh-firebase/` に用意しました。

- 旧ユーザー・旧ログイン・旧記憶・旧写真・旧部史は移行しません。
- 旧Firebaseプロジェクトのデータ削除や設定変更は行いません。
- `fresh-firebase/` は新規プロジェクト用のRules、Indexes、初期化コード、Emulatorテストを含みます。
- GitHub ActionsのRules検証workflowは `.github/workflows/verify-fresh-firestore-rules.yml` にあります。
- FirebaseプロジェクトIDはまだ割り当てていません。新規Project IDを設定してから初期化します。
- プロジェクト作成・Auth有効化・最初の管理者作成・Firestore作成はFirebase Console側の操作が必要です。

最初に `fresh-firebase/README_SETUP_JA.md` を読み、Node.js 24.12以降のGoogle Cloud Shell等で手順を進めます。Sparkのまま、Firestore Rules/Indexesだけをデプロイします。
