> **歴史的な設計・進捗・評価資料 — 現行仕様はMasterが唯一の正本**
> 本文は当時の作業、旧機能、評価方法の証拠として保持します。採用済みの現行製品要件は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` を参照してください。古い画面案・旧人格・旧音声実装・未確認の評価基準を現行実装と取り違えないでください。

---

# ライメイ開発ログ（2026-12-15）

## 作業対象
- Repository: `yakyouoranami723-cmd/light-only`
- Branch: `raimei/app-rebuild-2026-12-14`
- PR: #4（Draft / open / 未マージ）
- 確認開始時 HEAD: `78c4150ae3a6f87bd13a4a4d9ee5bd84f5cf9b0b`
- Base: `main`
- 方針: `main`、旧Firebase `light-65413`、GitHub Pages本番、Firebase本番は変更しない。PR #4はDraftのまま維持する。

## 1. 今回実施した確認

### GitHub状態
- PR #4が存在し、head branchは `raimei/app-rebuild-2026-12-14`。
- PRはopenかつDraft、merged=false。
- PRの変更ファイル一覧にローカルAI、ローカル視覚モデル、PDF原本管理、関連テスト、Service Workerが存在する。
- 既存のPR本文に記載された一部CI件数は現行HEADより古い。下記の実ログを正とする。

### 現行HEADのCI実ログ
Commit: `78c4150ae3a6f87bd13a4a4d9ee5bd84f5cf9b0b`

| Workflow | Run ID | 実行結果 |
|---|---:|---|
| App foundation | 49281734667 | SUCCESS / Node tests 70 passed, 0 failed / syntax check success |
| Firestore Rules | 49281734747 | SUCCESS / Emulator tests 39 passed, 0 failed |
| AI Gateway | 49281734637 | SUCCESS / Node tests 8 passed, 0 failed / syntax check success |

確認根拠: GitHub Actions job logs。Firestore Rulesはdemo project `demo-raimei-fresh-rules` のEmulatorで実行。本番Firebaseへの接続テストではない。

## 2. ローカルテキストAIの現在実装

対象:
- `src/local-ai-runtime.js`
- `src/local-ai-schema.js`
- `tests/local-ai-runtime.test.mjs`

実装:
- WebLLM 0.2.89を使用。
- モデル候補は `Qwen2.5-1.5B-Instruct-q4f16_1-MLC`（shader-f16対応時）または `Qwen2.5-1.5B-Instruct-q4f32_1-MLC`。
- コード内の概算VRAMは1.6GB / 1.8GB。これは実機の必要メモリ保証ではない。
- WebGPU adapter、GPU features、buffer limits、HTTPS安全コンテキストを確認してからロードを試行。
- WebLLMのmodel listにモデルがあるか、required GPU featuresとGPU buffer limitを確認。
- WebLLM cacheBackendはIndexedDB。
- モデルロード進捗コールバックをUIへ表示。
- 試験生成は固定の診断文のみ。通常会話・Firebase・外部AIへ送らず、履歴にも保存しない。
- ロード中/生成中の重複実行とアンロードを制御。

現在の限界:
- 実iPhoneでのモデルダウンロード、初期化、推論成功は未確認。
- App CIの70件は自動テストであり、実WebGPUのモデルロードを実行していない。
- 現行のruntimeテストは、外部入力プロンプト拒否や未ロード状態の安全性が中心。GPU実機ベンチマークではない。
- shader-f16がない場合に1.5B f32候補を選ぶが、1.8GB概算はより軽い代替モデルを意味しない。実測前に成功を断定しない。

## 3. PDF原本・ページ視覚処理

対象:
- `src/local-pdf-library.js`
- `src/pdf-visual.js`
- `src/pdf-visual-schema.js`
- `src/local-vision-runtime.js`
- `src/local-vision-schema.js`
- `tests/pdf-visual.test.mjs`
- `tests/local-vision-runtime.test.mjs`

実装:
- 旧方式の「PDF本文を文字だけ抽出して資料保存」は採用しない。
- PDF.js 3.4.120で原本を開き、必要なページだけCanvasへ画像描画。
- 原本Blobはブラウザ内IndexedDBに保存。Firebaseや外部AIへアップロードしない。
- 上限は1ファイル20MB、1資料100ページ、端末内100資料。描画ページは約4.2M pixels上限。
- PDF一覧はmetadata storeから取得し、一覧表示のために全原本Blobを読み出さない。
- PDF視覚モデルが読み込まれた場合は、表示中のCanvasをRawImageへ渡して端末内で解析する想定。結果は保存しない。
- プロンプトは図・表・矢印・配置の説明を促し、読めない細字や数値を推測せず「読み取れない」とする。危険な機材・配線・修理の作業手順は生成させず、図の外観説明に限定。
- 視覚モデル候補は `LiquidAI/LFM2.5-VL-450M-ONNX`、Transformers.js 4.3.2、FP16 vision encoder + Q4 decoder。モデルカード上の推奨サイズ目安は約770MB。
- 視覚モデルはHTTPS / WebGPU / adapter / shader-f16を要求。

制約:
- PDFページ描画とIndexedDB保存はコード・モックテストで検証。実際のiPhone PDFの表示・保存・容量・永続化は未確認。
- AIによる図表解釈はモデルロードとページ解析の実機成功が未確認。
- PDF原本は現行暗号化バックアップに含まれない。端末/ブラウザのサイトデータ削除やストレージ整理で消える可能性がある。
- バンドPDF共有と別端末同期は停止/未実装。
- 4.2M pixel上限は細部の読みやすさとのトレードオフ。縮小したCanvasで判読できない情報を正確に読むとは保証できない。

## 4. 端末診断プロジェクトとの関係

別Repository: `yakyouoranami723-cmd/trial0-device-probe`
- Phase 0ページはモデルをダウンロードせず、HTTPS、standalone、WebGPUの小さな整数計算、IndexedDB、OPFS、保存容量/永続化、AES-GCM、Service Workerを検査する設計。
- 同リポジトリの `model-test.html` はQwen2.5-0.5B-Instruct（ONNX / Transformers.js 4.3.2 / WebGPU / q4f16）の手動ロード・生成試験ページ。
- モデル重み約483MBというページ記載はモデル本体の目安で、Tokenizer・設定・ランタイム等を含む全通信量は超える。
- この0.5B試験は、ライメイ本体のWebLLM 1.5Bとは別ランタイム・別モデル。成功してもWebLLM 1.5Bや視覚モデルの成功を証明しない。
- 自動ダウンロード/自動推論はしない設計。試験時はWi-Fi、充電余裕、端末温度とメモリ状況に注意。端末が高温、応答停止、アプリ終了した場合は中断し、無理に繰り返さない。

## 5. ライセンス・ブラウザ調査（2026-12-15）

- Qwen2.5-1.5BのHugging Face公式モデルページはApache-2.0と表示。
  https://huggingface.co/Qwen/Qwen2.5-1.5B
- LiquidAI LFM2.5-VL-450M-ONNXのモデルカードはLFM 1.0 Licenseと表示し、Apache-2.0とは異なる。
  https://huggingface.co/LiquidAI/LFM2.5-VL-450M-ONNX
- 同モデルカードではWebGPU向けにFP16 encoder + Q4 decoder、約770MBを推奨。
- WebLLM公式Built-in Models一覧の推定VRAMはQwen2.5-0.5B q4f16が945MB、Qwen2.5-1.5B q4f16が1.6GB。これは推定値で、実機での起動可能性を保証しない。
  https://webllm.mlc.ai/models/
- WebGPU APIが存在することと、大きなモデルが実際にダウンロード・初期化・推論できることは別々の条件として扱う。
- LFM 1.0 License本文の利用条件は、採用前に別途一次資料でレビューする。モデル名や日本語対応だけで採用確定にしない。

## 6. Service Worker / オフライン条件

- Raimei Service Workerは同一オリジンのアプリシェルをキャッシュし、CDNの許可ホストからJavaScriptモジュールをキャッシュする。
- esm.runはWebLLM 0.2.89のパスに制限。cdn.jsdelivr.netは許可ホスト。
- WebLLMのIndexedDBモデルキャッシュ、Transformers.jsのBrowser Cache、Service WorkerのJSキャッシュは別管理。
- したがって、Service Workerが登録されたことだけでオフライン推論が成立したとは扱わない。モデル重み、tokenizer/config、ランタイム、ページの再起動、実推論をすべて個別確認する。

## 7. 次の作業順（未実施）

1. **0.5B実機スモークテスト**: 端末診断結果とQwen2.5-0.5Bのロード/生成を別々に記録。試験結果JSONまたはスクリーンショットを保存。失敗時はエラー全文・進捗の最後の表示・空き容量を記録し、同じ条件で連続再試行しない。
2. **1.5B WebLLM実機試験**: 0.5Bとは独立に、WebLLM 0.2.89、Qwen2.5-1.5Bのファイル取得・GPU初期化・最初の生成・連続生成・アンロードを確認。
3. **PDF描画試験**: 文字PDFだけでなく図・表・写真を含むユーザー提供PDFで、原本保持・ページCanvas表示・ページ送り・再起動後のIndexedDB保持を確認。PDF本文抽出に戻さない。
4. **視覚モデル試験**: LFM 1.0条件レビュー後、約770MBモデルの取得・初期化・図表ページ1枚の解析を別工程で評価。テキストAIと同時にGPUメモリへ載せない。
5. **オフライン受入**: 全必要ファイルがキャッシュされた状態で、アプリ再起動→ページ表示→推論を試す。キャッシュ名やファイル数だけでは成功扱いにしない。
6. **結果反映**: 実機の実測値・端末条件・エラー全文を本ログへ追記。結果が揃うまでAIを通常チャットへ接続せず、PR #4はDraftのまま。

## 8. 今回の変更範囲と再開位置

- 今回は既存コードを読み、GitHub状態・CIログ・モデル仕様・PDF処理・キャッシュ経路を確認した。
- このログ追加以外のアプリ実装、Firebase設定、main、Pages本番、旧Firebaseへの変更は行わない。
- 次の再開地点は「iPhone実機でPhase 0診断と0.5Bモデル試験を行い、結果を採取する」工程。
- 進捗を残す際は、実行した操作、対象ファイル、最後に成功した工程、エラー全文、保存/コミット状態を事実ベースで記録し、実行していない処理を「進行中」と書かない。
