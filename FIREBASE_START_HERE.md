> **運用手順書 — 製品仕様の正本ではありません**
> 製品目的・人格・機能要件・未決事項は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` の順で確認してください。この文書は導入手順だけを扱い、製品仕様を変更するものではありません。

---

# ライメイ Firebase — 現行手順

更新日: 2027-01-01  
Project: `light-65413` / Spark  
正本: `firebase/`  
Branch: `raimei/app-rebuild-2026-12-14` / PR #4 Draft

## 決定

既存の `light-65413` を維持し、Firestore Rules本文とDBスキーマはライメイ用にゼロから再設計する。旧Rules本文を保持する必要はない。**既存データ/Auth UIDは削除・移行・上書きしない。**

公開するRulesは `firebase/firestore.rules` 全文。この1ファイルだけが正本で、overlayや新規DB専用Rulesは使わない。Rules置換後、旧 `light_*` データは残るが、ライメイClientからは本人UIDの `light_admins/{uid}` getを除きアクセス不可となる。

## 手順

1. Firebase ConsoleでProject ID `light-65413` とSparkを確認。
2. 現在公開中のRules全文を復旧用にバックアップ。
3. `firebase/README_SETUP_JA.md` を読む。
4. `firebase/firestore.rules` とEmulator testsを確認。
5. 全体差分をレビューしてから必要なタイミングでConsoleのRules全文を置換する。

## 境界

新規Firebase作成、旧データ移行/削除、実データテスト書込、Worker/Pages deploy、AI有効化、PR #4 mergeは行わない。Rules CIはEmulatorのみ。本番接続・Gemma実推論・iPhone実機受入とは別のゲート。
