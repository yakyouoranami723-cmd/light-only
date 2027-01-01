# ライメイ履歴資料・証拠マニフェスト
## 現行仕様ではない資料と、回収・監査範囲

- 作成日: 2027-01-01 JST
- 現行仕様: RAIMEI_MASTER_SPEC.md のみ
- 入口: RAIMEI_SPEC_INDEX.md
- 対象ブランチ: raimei/app-rebuild-2026-12-14
- 対象Library目録: 2027-01-01時点
- 注意: 原資料は歴史的証拠として保存する。過去資料を現行仕様として引用しない。


**履歴資料のLibrary配置:** 主要な旧仕様・Q&A・統合監査・研究手順等28ファイルは、`/PROJECT RAI-MEI/00_正本・引継ぎ/99_履歴資料（現行仕様ではない）/`へ移動済み。元内容は削除しておらず、移動後の正確なパスを上のLibrary目録CSVへ反映する。これは履歴保全のための非破壊移動であり、ライメイの現行仕様を決める資料ではない。

## 1. 監査件数

| 項目 | 件数 | 意味 |
|---|---:|---|
| Library全体 | 864 | Files listで全ページ取得した目録 |
| ライメイ/LightOS/mightyX/Light Drive等の候補 | 391 | path/name patternで候補抽出。製品と別プロジェクトを含む |
| 候補のうち文書・コード・画像/PDF等の資料 | 238 | 拡張子ベースの目録分類 |
| テキスト文書 | 142 | 全文読了を意味しない |
| GitHub branch tree | 193 | 現行branchのtree endpointで取得。内容読了は主要領域に限定 |

件数は取得時点の目録。後日追加された資料は含まない。Libraryの全内容を全文監査したとの意味ではない。

## 2. 主要な読み込み済みソース群

### 原点・旧実装・LightOS時代
- 2026-09-25 Light OS記憶AI設計図、index_v8_9.html、index_v9_0.html等（発掘台帳が主要内容を要約。今回原本全画像・全HTMLをすべて再取得したわけではない）。
- 2026-10-04 README_SETUP_JA.txt、index_fixed3.html等：旧Light/Otoの人格・音声・記憶候補のコード断片。
- 2026-10-05〜10-11 mightyX複数HTML/JS/Rulesの履歴。反復修正の証拠であって現行コードではない。
- 2026-10-16 fast-chat candidateとREADME。
- 2026-11-01 LightOS mightyX再構築計画。
- 2026-11-02 PWA roadmap/master notes。
- 2026-11-03 Phase1 feature disposition / Firestore inventory。
- 2026-11-08 history ledger Round 1/2/3, chronological synthesis v0.1, handoff v1–v2.3, Firestore schema v2/review v2.1/triple review v2.2/static audit v2.3, Trouble Ledger, schema v0.6, Rules draft v0.2/review。
- 2026-11-11 Project Raimei Integrated Spec v3.0。

### ライメイとゼロちの境界・11/22統合
- 2026-11-18 ライメイとゼロち統合開発説明書。2製品を同冊で記録した歴史正本。ライメイ現行仕様とゼロち個人AIを分離して読む。
- 2026-11-20 ライメイ AI選定と部活での使い方。モデル比較研究。Gemma/GLMは当時候補であり、後の採用決定を上書きしない。
- 2026-11-22 ライメイ仕様決定第1ラウンド Q01–Q36。
- 2026-11-22 ライメイ仕様履歴監査と未決事項（全75件）。
- 2026-11-22 ライメイ仕様決定検査台帳全件CSV（全75 IDの詳細）。
- 2026-11-22 統合研究開発白書と統合状況・引継ぎ。
- 2026-11-22 消失会話からの制作進捗復元。成果物から復元した履歴であり、失われた全会話の逐語再現ではない。

### 11/22横断研究・12月の制作／運用ルール
- `00_統合状況と引継ぎ.md`: 2026-11-22時点のプロジェクト別現在地・証拠境界の履歴。
- `00_統合研究開発白書_20261122.md/.pdf`: 五つの定期研究タスクの直近結果・鮮度警告・ZerochiとRaimeiの境界・Light/Oto試作が未採用であることを収録。
- `Raimei_Document_Sync_Rule_v1_20261203.md` と `Raimei_Document_Sync_Rule_v1.1.6_20261211.md`: ユーザー承認済みの同一作業内資料同期、確定/候補/試作/未確認の区別、ソース・構文・単体・統合/E2E・実機・Deployの検査段階を定める。
- `Oto_Lynx_Prototype_Research_Review_Protocol_v1.0_20261204.md`: 四足山猫Otoの試作工程。完成モデル採用とは別。
- `Raimei_Research_Before_Prototype_Procedure_v1.0_20261205.md`: 調査先行・最小試作・独立検査・反復失敗時の根本原因分析。

### 12月以降の正誤・実装記録
- 2026-12-10〜11 RAIMEI_WORLD仕様書v0.5〜v0.9、統合仕様v1.0〜v1.1.0、UI仕様、開発引継ぎ、Document Sync Rule群: 別プロジェクトとして分離。
- 2026-12-22 decision ledger。
- 2026-12-24 memory traceability。
- 2026-12-25 AI completion planとquality evaluation rubric。
- 2026-12-26〜27 worklog performance/cancellation/queue changes。
- 2026-12-31 / 2027-01-01 correction sequence in current worklog: Clean Start superseded, existing Firebase restored, Rules allowed full rewrite.
- Current GitHub branch tree and current app/Gateway/Rules source.

## 3. 2027-01-01 source precedence corrections

- Dec31 Clean Start/new Firebase instructions are superseded by Jan1: preserve existing Firebase light-65413, existing Auth and stored documents.
- User explicitly allowed Firestore Rules and folder structure to be rebuilt from scratch. The only current Rules source is firebase/firestore.rules. Do not demand overlay/compose.
- Preserve old light_* records; do not migrate or bulk-delete.
- Model is fixed at Cloudflare Workers AI @cf/google/gemma-4-26b-a4b-it; previous GLM etc. are not competing current choices without measured blocker and new user decision.
- Light=Ruri, Oto=Rui is user-confirmed role mapping.
- First bandmaster policy remains unresolved; no vote/auto-appointment.
- No teacher Auth account is assumed or needed; use existing admin site/auth route. Teacher != System Admin.
- The app has never had an actual club/school pilot or iPhone acceptance test. Do not describe CI as trial operation.
- PR #4 remains Draft/open/unmerged at the time of this inventory.

## 4. Materials preserved but not integrated as core features

### Zerochi / Trial Zero / Light Drive
Keep its model tests, CPU/WASM/WebGPU, encryption, memory, 2D/3D, personal-device, NFC, EEPROM and standalone personal-AI artifacts separate. Only generic methods may be adopted when explicitly mapped and re-tested.

### RAIMEI WORLD
Keep its versioned world/UI/spec docs separate. No automatic feature merge into the shared Light/Ruri & Oto/Rui club assistant.

### 3D and avatar artifacts
Original designs, GLBs, UV, rigging, Meshy experiments, production scripts and screenshots remain evidence for the visual-development track. They do not define current chat code or release readiness.

## 5. Recovery gaps

- No API provided access to all conversation rooms verbatim. Some lost/deleted conversation payloads are unrecoverable. Notes reconstructed from files are artifact-based reconstruction only.
- Periodic task results and full transcript history were not available in all cases; the 2026-11-22 whitepaper expressly noted not collecting every task's all-round verbatim content.
- All project candidate Library items were not inspected page-by-page/content-wise. The accompanying CSV is a metadata inventory, not a content-review certification.
- Binary ZIP/PNG/GLB/video artifacts were not all opened and visually re-evaluated in this spec consolidation. Their names, types and dates are inventoried where available.
- Exact currently deployed Firestore Rules, production Firebase runtime, real Worker, real Gemma output and iPhone installed-PWA acceptance have not been verified.
- The exact historical voice requirements were recovered from old docs/HTML and audit notes, but their complete original chat discussions are not available.

- 2026-11-22白書にある定期タスク5件の最終結果は同日スナップショットであり、2027-01-01に継続中であることや全回の本文を証明しない。
- 2026-12-04 Oto Lynxプロトコルは試作方法の履歴。正式採用された最終アバターを証明しない。

## 6. How to use historical sources
All content outside RAIMEI_MASTER_SPEC.md is not an independent current product spec. It is chronological log, implementation evidence, test report, external technical proposal, historical specification or separate-project material. Check RAIMEI_SPEC_INDEX.md before relying on one. Never copy a historical “current state” or proposed schema into current code without checking Master and the actual branch.
