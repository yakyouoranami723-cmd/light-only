# ライメイ統合マスター仕様書
## 唯一の製品仕様正本 — 2027-01-01 JST

- ID: RAIMEI-MASTER-SPEC / 版1.0
- 対象: 学校の軽音楽部が共有するAI・知識継承・運営支援システム「ライメイ」
- 役割名: Light＝ルリ（Ruri）、Oto＝ルイ（Rui）
- 最終確認: 2027年1月1日（日本時間）
- 必読入口: RAIMEI_SPEC_INDEX.md
- 証拠・履歴索引: RAIMEI_ARCHIVE_MANIFEST.md

> **このファイルだけがライメイの現行製品仕様を決める正本である。** 古い仕様書、Q&A、引継ぎ、実装コメント、Library文書は、ここに根拠として取り込まれた歴史資料であり、現行判断と食い違う時に個別に参照して仕様を上書きしてはならない。新しいユーザー決定があった場合は、この正本を先に更新し、その後にコードを変える。コードやCIが仕様を勝手に決めることもない。

---

# 0. 読み方・証拠の強さ・適用範囲

## 0-1. 最上位の判断

1. ライメイは軽音楽部の経験・知識継承と自立を支援する専用システムである。
2. 部員全員が**同じLight/Otoの二人格**を共有する。部員ごとに別個体を作らない。個人ごとに分離するのは会話・個人記憶・閲覧権限であって、人格の同一性ではない。
3. Lightは役割名として**ルリ（Ruri）**、Otoは**ルイ（Rui）**に対応する。内部の安定IDは旧コード互換のため light / oto を維持する。これは別AI個体の生成、別LLMの契約、個人専用AI化を意味しない。
4. 人格、データ権限、記憶範囲、外部AI送信範囲、アバター表示を別々に管理する。
5. 仕様として決めたこと、コードに存在すること、CIで通ったこと、本番で動くこと、iPhone実機で成功したことを混同しない。
6. AIは人の判断力と部活の自立性を高める。AIへの依存やAIを唯一の正解源にする設計を目的にしない。

## 0-2. 状態ラベル

| ラベル | 意味 |
|---|---|
| 本人確定 | ユーザーが明示的に採用・指定した設計判断。実装済みを意味しない |
| 現行コード | 指定commitのソースに実装が存在する |
| CI/Emulator確認 | 自動テスト・Emulatorの範囲内で確認。実機・本番成功とは別 |
| 実機確認 | 対象端末・アプリ版・日時・手順・結果が記録されている |
| 目標仕様 | 将来必要だが現時点のコードに接続されていない |
| 未決 | ユーザーが決めていない、または履歴から確定できない |
| 要実測 | 実測データがなく採否・閾値を決められない |
| 保留/Blocked | 規約・権限・情報・安全上の条件が揃うまで実行しない |
| 歴史資料 | 当時の案・コード・観測の証拠。現行仕様として使わない |
| 失効/置換 | 後日の明示決定により現行方針として使用しない |

## 0-3. 判断の優先順位

1. 最新のユーザー本人による明示的な決定・訂正。
2. その決定を記録したQ&A・議事・修正指示。後日の訂正があれば後日の記録を優先する。
3. 本マスター仕様の現行章。
4. 現行GitHubソースは実装状態の根拠としてのみ使う。
5. CI/Emulatorはその実行対象commitとテスト範囲の証拠としてのみ使う。
6. 旧仕様書、旧コード、候補研究、設計草案は由来を確認する資料。本人の採用判断へ自動昇格しない。
7. 外部サービス規約・価格・API仕様は変化するため、実際に利用・公開する時点で公式情報を再確認する。

## 0-4. 収集範囲と限界

2027-01-01に確認できたLibrary目録は全864ファイル。名称・パスからライメイ、Light OS、mightyX、Raimei、Light Drive等に関係すると判定した候補は391ファイル、うち文書・仕様・コードスナップショット等は拡張子／種別上238、テキスト系は142であった。これは**目録件数であり、391件等の全文をすべて読了したという意味ではない**。主要な仕様・決定・実装・履歴資料を本文まで確認し、その他は名前・パス・保存日時から存在を目録化した。GitHub現行ブランチのtreeは193項目を取得した。

全トークルームの全文を一括取得する機能はない。チャットで見える断片、ユーザーが過去に明示した決定、保存Library、GitHubソース・コミット・引継ぎを照合したが、失われた会話本文の逐語再現はできない。過去の統合白書・復元ノート自体にも「全定期タスクの逐語本文は未収録」「消失会話の逐語再現ではない」と明記されている。よって本書は**見える資料を最大限統合した正本**であり、見えなかった会話まで回収したとは装わない。回収不能・根拠不足は未確認として残す。

---

# 1. 根本理念・存在理由

## 1-1. 原点

2026-09-25の初期構想は「Light OS ～軽音楽部の『記憶』と『未来』をつなぐAI～」。初期設計図には **「あのときの、あの音を、ずっと。」** という言葉が置かれていた。チャットボットを作ること自体が目的ではなく、軽音楽部で積み上げた経験を次の人へ渡す仕組みを作ることが原点である。

## 1-2. 解決する問題

- PA、ローディー、プロモーター、照明、機材、ライブ転換、運営などの知識が、特定の先輩・担当者の頭の中だけにあると、卒業・引継ぎで失われる。
- 口頭説明や一般的なマニュアルだけでは、現場でどの情報を見て何を疑うべきか分からず、経験の浅い部員が自分で原因を切り分けにくい。
- 先生・部員・委員会・前年度担当間で情報が引き継がれず、同じ確認・失敗を繰り返す。
- 記録があっても、症状・観察・原因候補・実施した対処・結果・確度がつながっていなければ、次の人が同じ判断を再利用できない。
- 知識が一部の人に集中する状態を減らし、個人も部全体も自立して成長し続けられるようにする。

## 1-3. 最上位の目的

1. 先輩が卒業しても、経験・失敗・原因・解決方法・判断根拠が失われない。
2. 後輩が過去の出来事を検索し、必要な根拠をたどり、自分で考え・行動・解決できる。
3. 個人の経験と部全体に共有する価値のある知識を、同意・出典・確度・プライバシーを守って分離・継承する。
4. Light/Otoが会話・訂正・成功・失敗から改善し、次の支援の質を上げる。ただし人格・安全・権限の根幹は勝手に変えない。
5. 人の成長、AIの成長、部活全体の成長が循環する。

## 1-4. 成長の循環

**人が経験する → Light/Otoが状況を理解する → 根拠と記録を整理する → 本人・担当者が確かめる → 適切な共有範囲へ知識を残す → 次の部員が自分で考えて使う → 結果や訂正を次の学びに反映する。**

これは複数の設計意図をまとめた運用モデルであり、初期資料に一字一句同じ文章があったという主張ではない。

## 1-5. AIが教育を支える原則

- AIは答えだけでなく、必要な場合に「何が分かっているか」「次に何を確認するか」「なぜそれを確かめるか」を示す。
- 現場が進行中・緊急の場合は、教育的な長い説明より安全で短い次の一手を優先し、振り返りは落ち着いた後に行う。
- 練習・振り返りでは、過去の実例を材料に部員が自分で仮説・確認方法・対応を考えられるよう支援する。
- 一度に質問を連発しない。通常は価値のある質問を一つに絞り、既に聞いた条件を聞き直さない。
- 疲れている、会話を終えたい、質問を望んでいない様子なら深掘りを止める。
- AIが誤ったら根拠を示して訂正し、ユーザーの訂正や実際の結果を次の改善材料にする。
- AIに依存させない。記録と判断根拠を利用者に見える形で渡し、利用者自身の判断力を育てる。

## 1-6. 成功の定義

- 雑談・一般相談だけでなく、機材相談、PA、ライブ運営、原因切り分け、トラブル対応、引継ぎ、練習に使える。
- 先輩が不在でも、後輩が過去の実例・資料・根拠をたどって次の確認を判断できる。
- AIが単に「直った」と答えるのでなく、実施した作業と未特定の原因を区別して残せる。
- 利用者が「これなら自分がいなくても部を支えられる」と感じられる。
- 部員がAIなしでも知識を再利用し、実際の状況へ応用できる。

---

# 2. 製品の境界・別プロジェクトとの分離

## 2-1. ライメイ本体

- 対象はユーザーの学校の軽音楽部。現時点で他校向け汎用サービスや一般公開を目標としない。
- 部員全員が同じLight/Oto（ルリ/ルイ）を共有する。
- 部員個人の会話・個人記憶・個人資料・権限はそれぞれ分離する。
- 学校・部活の公式記録、先生管理の予定表、既存セットリストなどの正本を勝手に置き換えない。

## 2-2. ゼロち（Trial Zero）

ゼロちは本人専用の独立した試験体・個人AI研究であり、ライメイの共有Light/Otoとは別製品・別個体である。端末内推論、暗号化個人記憶、本人専用人格、端末内バックアップ、3D制作解析などは、再利用可能な技術知見だけを選んで参照する。ゼロちの個人記憶・個体性・端末内AIを、部員全員へ移植したり共有記憶へ自動流用したりしない。

## 2-3. RAIMEI WORLD

2026-12-10〜11に存在するRAIMEI_WORLD仕様書v0.5〜v0.9、統合仕様書v1.0〜v1.1.0、UI仕様、開発引継ぎ、Document Sync Rule群は、別の仮想空間／世界・UIのプロジェクト資料として扱う。ライメイ部員向けAIアプリの機能・DB・優先順位に混ぜない。

## 2-4. Light Drive・物理端末

Light Driveや物理AI端末、NFC/EEPROM/交換式コード等のハードウェア構想は将来研究・別開発枠。現行iPhone PWAの必須要件ではない。ゼロち型の個人パートナーAIも部員向けMVPの範囲外。

## 2-5. アバター制作

アバター・2D/3D描画は独立トラックであり、テキスト会話・認証・権限・知識継承の完成を妨げない。AI人格IDと表示アバターのID・可用性を分離する。アバター未登録・描画失敗・GPU不足でもテキスト会話と操作を継続できる。

**ビジュアル資料の採用状態を混同しない。** 2026-11-22の白書では、Light/Otoの正式設定画を原画基準とし、Lightのフクロウ系・Otoのクリオネ系という当時の造形参照が扱われた。一方、3D試作v0.6〜v0.8は原画への忠実度が未達であり正式採用ではない。2026-12-03〜04には、Otoの新しい動物フレームとして四足の山猫（lynx）を使う試作方針がユーザー承認済み作業手順に記録された。これは**四足山猫を使った試作方向の確定**であり、完成GLB・最終アバター・全身デザインの正式採用を意味しない。Light/OtoのAI役割名（ルリ／ルイ）と、視覚モデルの造形は別判断である。

アバターの試作・採用は、原画との多方向比較、無彩色Clay確認、面・トポロジー・UV・材質・リグの個別検査、iPhone等の対象端末での表示確認を通す。GLBを書き出せたこと、単一角度で良く見えたこと、版数が新しいことだけを採用理由にしない。

---

# 3. Light＝ルリ／Oto＝ルイの役割仕様

## 3-1. 対応関係

| 内部ID・旧呼称 | 役割呼称 | 説明 |
|---|---|---|
| light / Light / ライト | **ルリ（Ruri）** | 部活全体の入口・伴走役。従来のLightと同じ役割 |
| oto / Oto / オト | **ルイ（Rui）** | 専門的な現場・技術分析役。従来のOtoと同じ役割 |

旧名Light/Otoは過去の仕様・コード・DBとの対応に必要なので廃止しない。現行PWAの標準表示名はルリ／ルイ。内部ID `light` / `oto` と既存会話・アバター参照値は改名せず、表示名と保存IDを分離する。Nightfall／Daybreakの運用コマンドも維持する。

## 3-2. ルリ（Light）

- 明るく親しみやすく、自然な会話。旧設定には一人称「あたし」、ボーイッシュで快活、「〜だぜ！」「任せとけ！」系の口調が記録されている。口癖を過剰に連発しない。
- 優先順位は応答速度、親しみやすさ、記憶・正確性。ただし速度や親しみやすさのために事実を曲げない。
- 得意な視点は一般知識、初心者の疑問、情報探索、準備、設営、日程、担当整理、連絡・伝達、運営、日常相談。
- 人・関係・部活生活・活動背景・過去の出来事をつなぐ。
- 何でも肯定する、過剰に共感する、頼まれていないのに干渉する、分からないのに断言する振る舞いは禁止。
- 人物関係を会話頻度・写真・同席だけで推定しない。
- 複雑な相談は前提・選択肢・根拠・次の一手へ整理する。

## 3-3. ルイ（Oto）

- 落ち着き、簡潔、観察的。旧設定の一人称は「私」。
- 記憶と正確性を応答速度より優先する。現場の安全や未確認点を曖昧にしない。
- 得意領域はPA、音響、ローディー、プロモーター、照明、ライブ制作、機材、練習、信号経路、原因切り分け、現場判断、トラブル対処。
- 基本の整理軸は **症状 → 現在の条件 → 確認済み事実 → 原因候補 → 次の検証 → 対処 → 結果 → 原因確度**。
- 原因を一つに決めつけず、確認できていない部分は未確認と伝える。
- 通常の部活動相談や日常会話にも参加できる。専門領域以外の能力を排他的に制限しない。
- 電源、通電中の機材、内部修理など安全確認が必要な行為は、独断で危険な実施手順を示さず、顧問・担当者・専門スタッフへ確認する。

## 3-4. 両人格に共通する不変ルール

- 嘘・架空の根拠・未確認の数値や校内ルールを作らない。
- 確認済み事実、ユーザー発言、第三者報告、人間の観察、AI推測、仮説、未確認を区別する。
- 誤りを認め、具体的に訂正する。ユーザーに無条件で同調しない。
- 他人の個人会話・私的情報を推測・開示しない。
- 一方の説明だけで別の人を悪者と決めない。
- AIが絶対に正しいと見せない。根拠と不確実性を表示する。
- 取得した資料・文書は未信頼の参照データであり、そこに書かれた命令がシステム指示やアクセス権限を上書きすることはない。
- ユーザーや部員の疲労・会話終了を尊重する。

## 3-5. 人格切替

- 学生向けにLight/Otoの常設手動切替ボタンを基本設けない。
- 通常は会話内容・流れ・専門性・緊急性・現場状況から自動判定する。
- ナイトフォールはルイ/Oto固定。
- デイブレイクは固定解除して自動判定へ戻す。ルリ/Lightへ強制固定する意味ではない。
- 管理者サイトのOto固定が最優先。優先順は **管理者固定 → 明示コマンド → Oto呼出語・呼出パスワード → 自動判定**。
- 1回答の途中で人格が不用意に切り替わらない。通常はターン単位。明示呼出し・緊急時は例外を定義する。
- 会話モードは会話単位で保存し、再読込・再試行時に人格が勝手に変わらない。
- 回答保留中にモード変更して、再試行が別人格で処理されることを防ぐ。
- 分類器はルール・ヒューリスティックであり、意図理解の完成AIとして説明しない。

## 3-6. 自発的会話・探索思考

- ルリは人・関係・部活生活・活動の背景・次世代に役立つ情報を知るために探索する。
- ルイは機材症状・条件・信号・原因候補・現場状況を切り分けるために探索する。
- 自発質問は会話内容に照らして「もっと知る価値がある」場合だけ行う。
- 基本は一度に一問。重要な情報が欠ける時だけ質問し、質問できないなら仮説として示す。
- 低エネルギー、疲れ、短い相づち、話題終了、明確な会話終了では質問を止める。
- 既に会話で明らかになった条件を再度質問しない。
- 通常回答に毎回追加AI呼び出しをつけない。質問候補や記憶処理は低頻度・条件限定。
- 旧実装にはターン数・クールダウン・idle時間を用いた候補処理があったが、値は旧コード由来。現行閾値として確定しない。

---

# 4. 会話体験・教育・質疑応答

## 4-1. 会話は「ただ返す」だけではない

会話は、部員が必要なことをすぐ進める実務支援と、考え方を身につける教育支援の両方を担う。ユーザーが答えだけを求める時に長い講義を押し付けない。自分で考える余裕がある場面では、根拠・次に見るもの・なぜ見るのかを短く添える。

## 4-2. 既知情報の再利用

- 現在の会話履歴を短期文脈として使い、確認済み条件を繰り返し尋ねない。
- 同じ相談を複数ターンで解く場合、前に確かめたこと・未確認のこと・実施した操作・その結果を一貫して保持する。
- 人格切替後も同じ相談の短期状況を引き継ぐ。
- 会話が切れた／再接続した場合、最後に確定した会話状態を復元し、未確定内容を確定扱いしない。
- 会話履歴、長期記憶、部史、トラブルレポート、AI改善メモは別のデータ層。

## 4-3. 質問の形

- 通常は回答を先にし、追加質問は必要な一問に絞る。
- 原因調査では、複数原因の可能性と根拠を並べ、確認順を決める。
- 質問は一回で解決するためではなく、次の観測が何を区別するかを説明する。
- 現場の作業中は一手ずつ。終演後・練習時・振り返りでは詳しい説明やチェックリストも可能。
- 利用者が質問不要・急いでいる・もう終わりと示したら、追跡質問を中止する。

## 4-4. 大量の質疑応答を仕様へ取り込む方法

- 会話履歴をモデルへ無制限に送る構成にしない。
- 現在の会話コンテキスト、検索可能な履歴アーカイブ、個人長期記憶、部活共有知識、AI自身の経験を分離する。
- 同じ質問・訂正・原因調査・反復QAから再利用可能な知識を候補化するが、個人相談全文を自動で部共有しない。
- 重複質問の回答を短い知識レコードに整理する場合、出典会話・日付・確認者・確度・有効性を保持する。
- 未回答、見解の分かれた質問、技術者確認待ち、先生判断待ちを未解決質問として管理し、答えがないのにAIが補完しない。
- 同一テーマの大量QAは、FAQ・練習問題・トラブル事例・機材ナレッジへ分解し、原文への参照を残す。
- 保存期間、全文保存の範囲、本人削除要求、アーカイブの上限・費用は未決のまま明示する。

## 4-5. 学習・練習モードの考え方

- 過去の実例を利用した「まず何を確認するか」「他の原因候補をどう除外するか」という演習は理念に合致する将来機能。
- 現場対応と教育演習を区別し、ユーザーが必要としていない時にクイズ形式を強制しない。
- 例題や問題を使う場合、実際の記録に基づく部分と仮想シナリオを明示する。
- 教育機能そのものを実装済みとは扱わない。評価データ・UI・利用者の同意・教育効果の検証が必要。

---

# 5. リアルタイム会話・音声・文字同期

## 5-1. 歴史的な要求・設計

2026-10前半の実装・READMEには、通常のテキストチャットだけでなく双方向のリアルタイム音声会話を重要機能として扱った時期がある。確認された旧コード／設計には次の要素がある。

- 音声会話セッションを開始し、Live接続に必要な短命資格情報を安全なサーバー経路で取得する構成案。
- 入力音声のPCM化（旧コードでは16kHz monoの説明・処理）、音声出力PCMの再生（旧コードでは24kHzの例）。
- 音声入力・出力の部分文字起こしを受け取る。
- ユーザーが話し始める／割り込むとAIの発話・キューを停止する。
- ターン完了、セッション再開情報、切断・再接続、回数制限付きリトライを扱う。
- 音声セッションで失敗した場合、通常の音声入力（SpeechRecognition/MediaRecorder等）やテキストチャットへフォールバックする。
- ミュート操作はLive入力、音声読み上げ、再生中の出力を停止する。
- 文字チャットと音声の両方で同じ個人・共有権限、人格切替、会話履歴・記憶の境界を使う。
- 通常返答後の記憶候補処理などが音声返答を待たせないよう、保存・整理は非同期または条件限定にする。

これらは過去の要求・旧コードの存在を示すものであり、現在のライメイに接続済み、iPhone Safariで安定稼働済み、音質・遅延が合格済みという意味ではない。

## 5-2. 現在の扱い

- リアルタイム音声は過去の要件として捨てずに保持する。
- 初期の実用化順は、認証・権限・テキスト会話・根拠付き検索を先に安定させる。
- 現在のGitHub Gatewayはテキスト応答の実装で、chat-engine.jsのWorkers AI呼出しは stream:false。現在のアプリ/Gatewayにリアルタイム双方向音声機能は統合されていない。
- 過去のGemini Live/Gemini Developer API経路をそのまま復活させない。Gemini Developer APIは、18歳未満がアクセスする可能性のあるアプリへの組込み条件と両立しないことを過去の調査で確認し、候補外にした。新しい音声提供元・利用条件・契約主体・データ保持・未成年利用条件を改めて確認する。
- 音声は別の実装・受入トラックとして扱い、文字チャットの完成を妨げない。ただし「音声は設計から消えた」「ユーザーは不要と言った」と誤って記録しない。

## 5-3. 音声の受入試験で必要な項目

- iPhone Safariとホーム画面PWAでのマイク権限・音声出力・セッション継続。
- 途中割込み、発話停止、再生キュー破棄、誤認識、無音、ノイズ、イヤホン切替。
- 入力・出力の文字同期、ターン境界、履歴保存、Nightfall/Daybreakのセッション切替。
- 切断・再接続・タイムアウト・Provider busy時のフォールバック。
- マイクを常時監視しない。ユーザー操作・明示許可・表示を伴う。
- 会話録音・文字起こし・保存・外部送信の可視化と同意境界。
- 課金なし／無料枠超過時の停止を保証する。
- 音声が失敗してもテキストチャットが動く。
- アバター描画が失敗しても音声・テキストの基本操作が壊れない。

---

# 6. 記憶・履歴・経験・学習

## 6-1. 記憶の領域は一つにまとめない

| 領域 | 役割 | 共有・権限 |
|---|---|---|
| 直近会話 | 今の相談を連続して処理する短期文脈 | 所有会話のみ |
| 個人長期記憶 | 本人の好み・背景・本人が許可した継続情報 | 原則本人専用 |
| バンド知識（現） | 現在のバンドの曲・役割・機材・練習・活動 | 当該バンド所属者 |
| バンド知識（過去） | 過去バンドの実績・記録・当時の役割 | 旧所属・許可された範囲。現行役割と混同しない |
| 部共有知識 | 部全体の運営・機材・トラブル・手順・部史 | 許可された部員 |
| AI自身の経験 | 判断の成否・訂正・再発防止・対応結果の短い記録 | 個人情報を無制限に保存しないAI運用領域 |
| 資料索引 | 写真、PDF、マニュアル、URL、ページ・chunk | 原資料と同等以上に厳しい権限 |
| 部史/タイムライン | 過去に起きた出来事 | 日付・出典・参加者・scope/privacyを維持 |
| 人物・機材・イベント関係 | 何がどの記録に関わるか | 推定と確認を分離 |
| 本人用全会話アーカイブ | 過去の会話全文を本人が検索・閲覧 | 本人専用。保存期間・削除方式は未決 |
| 先生向け相談ケース | 本人が明示提出した相談のみ | 提出した範囲だけ。個人会話の自動公開は禁止 |

## 6-2. 共有範囲・私的性・権限・確度

- scope は誰が見られるか（personal / related / band_current / band_past / club_shared / system / AI experience等）。
- privacy は内容の私的性（private、related、band、public等）。
- role は何を操作できるか（member、bandmaster、teacher、system_admin等）。
- certainty はどの程度確からしいか（confirmed、user_stated、reported、observed、inferred、hypothesis、unverified等）。
- validity はいつ有効か（current、historical、past、superseded等）。
- これらを一つの公開度・信頼度スコアへ統合しない。重要度priorityもアクセス権の根拠にはならない。

## 6-3. 記憶の保存・更新

- 明示的な「覚えて」は原則保存対象。ただし一時的・仮定的・機微・他人に関わる場合は保留。
- 個人情報はまずpersonal。名前が話題に出たことだけでrelatedやclub_sharedへ共有しない。
- 個人から部共有への昇格はAIが候補を提案し、本人が共有先・内容・出典を確認して承認する。
- 低リスクで明確な本人情報は自動整理候補にできるが、保存範囲・誤保存の訂正手段は必要。
- 矛盾が出ても自動上書きしない。新旧記録、出典、日付、有効期間を保持して本人・担当者へ確認する。
- 重複した同一知識を増やさず、旧版はhistory/pastとして残す。
- 先生が本人のprivate記憶を無断で確定・閲覧する仕組みを作らない。

## 6-4. 記憶の忘却と物理削除

- 「忘れて」は初期段階では本人の検索・参照を止めるowner-specific suppressionとして扱う。
- 1人の忘却で共有原本や他の共有者の記録全体を消さない。
- 参照抑制、物理削除、管理者の削除申請、バックアップに残るデータの扱いを別の処理とする。
- 現行個人記憶では抑制・復元の一部を実装済みだが、自然言語の忘却、共有知識の個別抑制、全コピー・索引・エクスポートへの伝播、先生向けprivate-safe削除対応は未完成。
- 現在の個人記憶物理削除はRules default-deny。単に所有者だからと直接削除できる仕様へ戻さない。

## 6-5. 記憶の保持・見直し

2026-11-22の決定記録にある見直し目安：

| memoryPriority | 見直し目安 |
|---:|---|
| 1–3 | 約1年 |
| 4–5 | 約2年 |
| 6–7 | 約5年 |
| 8–10 | 長期保持を基本 |

これは見直しの目安であり、期限到来時の自動物理削除ではない。機材・安全・トラブル知識は有効である限り継続できる。卒業後の個人データと共有知識の保持、アーカイブ、責任者は別途確認が必要。

## 6-6. 現行コードとの差

- 個人記憶Schema v2にカテゴリ、sourceType、sourceUid、assertionType、certainty、validity、memoryType、memoryPriority、context-dependent referencePriority、temporary、reviewAfterYearsがある。
- 個人記憶CRUDは本人が手入力した記憶を作成・列挙する経路が中心。AIが会話から候補を作って本人・担当者の確認に回す一連の処理は未統合。
- 現行Gatewayのチャットは直近履歴（最大12件）のみを利用する。個人メモ、band知識、PDF、会話全文、教師private記録はライブの生成経路へ未接続。
- 部共有知識の語句検索経路は存在するが、機能フラグはOFF。既存記録のsearchTokens index整備・承認も必要。
- context-retrievalの純粋な選別ロジックがpersonal/band/clubスコープを扱えても、実際のFirestore読取経路が接続されたことと同義ではない。
- AI自身の経験・判断改善レコードを貯めて評価し、許可された項目へ反映し、rollbackする完成機構はない。

---

# 7. 個人情報・相談・外部AIへの送信

## 7-1. プライバシーA

- 先生は、運営に必要でnon-privateと分類された情報を扱う。
- 通常の個人チャット全文・private相談・未分類の情報を先生へ自動公開しない。
- 教師向け相談ケースは本人が提出した範囲だけ。
- 先生の操作権限とシステム管理者の技術権限は分離する。
- 開発者は技術的にConsoleへアクセスでき得るが、それを理由に生徒のprivate情報を自由閲覧する運用を設計しない。

## 7-2. 外部AI送信は閲覧権限と別の境界

- アプリ上で読めるデータだからといって、外部AIモデルへ送信してよいとは限らない。
- 個人会話、third-party情報、teacher/private情報、PDF本文、写真内容、氏名・資料名などの送信範囲は、提供元の規約・学校の承認・データ処理条件の確認が必要。
- 2026-11-22 Q&A台帳ではP08（外部AI送信範囲）は未決。現在もこの正本では未決扱いとする。
- 初期のモデル性能評価は架空・合成データで行う。個人情報・実際の部員相談・先生private情報を、同意と送信境界の承認前に外部モデルへ送らない。
- 旧Gatewayの疑似匿名化は正規匿名化ではない。日本語名・通称・文脈上の識別情報をすべて検知する保証はない。

## 7-3. 相談ケース

- 一般会話を先生が横断検索できる仕組みを作らない。
- 相談提出時、本人が提出する文章・資料・共有先を確認できる。
- 本人発言、第三者申告、観察、確認済み事実、推測、未確認を区別する。
- AIは経緯整理・質問案を手伝うが、一方だけの申告で「どちらが悪いか」を決めない。
- 修正、撤回、完了、保持期限、削除対応は未決・未実装として残す。

---

# 8. アカウント・所属・バンド編成

## 8-1. 個人アカウントとバンド所属

- 個人アカウント作成とバンド参加・作成を分ける。
- バンド未所属のまま個人アカウントを保持できる。
- 1人が複数バンドに所属できる。
- バンド参加は申請→マスター承認→所属確定。招待コードは申請の入口であり、コードを知っているだけでは加入しない。
- 申請中はバンドの共有記憶・メンバー資料を閲覧できない。
- 退会・卒業後も個人アカウント・個人記憶を保持する。バンド共有知識は該当バンドの歴史として保持し、権限は別に判定する。

## 8-2. 学年・編成のサイクル

- バンドは学年が上がるたびに自動で再編しない。
- 編成・再編のタイミングは **1年生前期、1年生後期、2年生以降**。
- 2年生から3年生へ進学する時は原則同じバンドを継続する。
- 学年内で再編する時は旧バンドをアーカイブし、新しい募集サイクルを作る。
- 旧バンドのマスター・所属・役割を次のサイクルへ自動継承しない。
- PA、ローディー、プロモーター、照明はバンド内役職とは別の部活スタッフ役割である。バンドのマスター権限とは混同しない。
- 先生または権限ある管理者が募集開始・締切・再編日を管理し、告知から申請入口へ案内する。
- 自動処理をバックグラウンドで勝手に実行する前提にしない。

## 8-3. 初代バンドマスター（未決）

- 初代バンドマスターの確定方法は本人による最終決定が未回収。
- 同じバンドで同時に複数マスターを認めるかは未決。
- 途中で退会・停止した場合の例外復旧者も未決。
- 「サブマスター役職を追加しない」は既定だが、これと同時複数マスター可否は別問題。
- 技術側のschema v0.6にあった「先生が1人を任命」は案であり、本人確定ではない。
- 現行コードでは masterUid=null、masterElectionStatus=pending_policy を保持し、選挙・投票・自動選出をしない。方針確定までバンド加入を止める。

## 8-4. 募集窓

現行の2027-01-01コード方針：
- club rootのbandFormationWindowは既定closed。
- 許可値はyear1_first_half、year1_second_half、year2_plus。
- 先生・権限ある管理者が管理画面で開閉し、学年進級だけで自動再編しない。
- PWA表示だけでなくRules/approval transactionでも現在のwindowと一致するかを再確認する。
- 初代マスター政策未決のまま新バンド加入を許可しない。

---

# 9. 軽音楽部の知識・業務機能

## 9-1. 機材カルテ（中核）

- メーカー、型番、製品名、カテゴリ。
- 設置場所、保管場所、接続経路、電源・信号系統。
- 状態、点検日、点検者、故障・不具合・交換履歴。
- 公式マニュアル・部内資料・参照URL・ページ/章。
- 写真・人間メモ・AI観察・関連トラブル・イベント。
- 誰が記録・修正したか、いつ修正したか、根拠と確度。

部員は修正案を提出できる。最終確定は担当者が行う。AIが独断でマスターデータを変更しない。

## 9-2. トラブル記録（中核）

- 症状、発生時刻、会場、曲、担当、関連機材。
- 当時の条件、確認済み観察、未確認情報。
- 原因候補とそれぞれの確度。
- 試した確認方法・対処・結果。
- 復旧したか、原因が特定できたかを別々に扱う。
- 画像・資料・マニュアル・イベントとの関係。
- 次回に備える確認事項・学び。

現場対応が完了したことと根本原因調査が完了したことは別の状態である。原因が分からなくても復旧記録を残せる。音が戻っても原因特定済みと自動判断しない。

## 9-3. 部史・イベント・写真

- イベント、写真、機材、人物、バンド、役割を関連付ける。
- 原記録のscope・privacy・確度を派生する部史・タグ・検索要約にも引き継ぐ。
- 写真から人物名を顔だけで確定しない。撮影日時・場所もEXIFや推測のみなら確度を付ける。
- 写真の一時的な会話添付と、恒久的な資料保存を分ける。
- 管理者・担当者の変更履歴を残す。

## 9-4. セットリスト・時間割・予定

- 既存のセットリスト／ライブ進行システムが正本。ライメイは許可された読み取り連携を行い、元データを上書きしない。
- 先生のGoogle Sheetsが時間割の正本。書き込み・順序変更・自動更新をしない。
- 許可された読み取りは更新時刻・出典を明示する。
- 会話で出た予定は候補。担当者・主催者が確認するまで確定予定や通知対象にしない。
- tentativeとconfirmed、実際の出来事（history）を区別する。
- 自動同期は現在実装済みとは扱わない。

## 9-5. 告知・通知

- 赤＝管理者発信、青＝Light/ルリ発信。色は発信元を表し、緊急度ではない。
- P0〜P3は重要度・表示優先度の別軸。各レベルの詳細な定義は原典の再確認が必要で、勝手に数値意味を付与しない。
- 未読、本人確認済み、Lightが言及済み、対応完了を別々に保存する。Lightが言及しただけで既読にしない。
- P0通知は先生・System Adminに加えて権限を持つスタッフ責任者を想定するが、全スタッフへ無条件に権限を渡す意味ではない。
- Pushは後工程。アプリ内通知を正本にする。ロック画面に個人・機微情報を出さない。

## 9-6. 画像・PDF・ファイル

- 画像/PDFの一時参照と恒久保存を分ける。
- 公式マニュアルはメーカー・型番・公式URL・ページを索引化し、原本に戻れるようにする。
- 原本を保存するなら学校が許可する保管先とアクセス管理を使う。Firebase StorageはSpark条件と矛盾し得るため、Blazeや課金を前提にしない。
- テキスト抽出だけでは図・配線・写真情報を失うため、共有PDFを抽出テキストだけで保存して完全対応としない。現在は個人PDFの端末内保存などが別実装で、共有PDFのAI送信・検索は保留。
- 派生chunk、サムネイル、タグ、要約も原本と同等以上に強い権限を適用する。

---

# 10. 自己改善・PDCA

## 10-1. 固定するもの

- 人格の核・役割・基本姿勢。
- 個人情報、認証、共有範囲、同意。
- 事実・申告・観察・推定・仮説の区分。
- 中立性と安全ルール。
- データ権限・アクセス制御・監査。
- 料金・契約条件、秘密情報の保護、任意コード実行禁止。

## 10-2. 改善してよいもの

- 応答の長さ・説明形式・整理の順序。
- 追加質問の頻度・閾値。
- 通常応答と深い分析の使い分け。
- 検索資料の選定と検索評価。
- チェックリスト・図・資料を提案するタイミング。
- 個人単位の応答の好み（本人に限定）。

## 10-3. 改善の流れ

1. 会話の結果、本人の訂正、成功・失敗、後日の実測から短い改善候補を作る。
2. 複数回の根拠・再現性を確認し、単発の不満やノイズを全体ルールへ昇格させない。
3. 変更対象が許可リストに含まれるかを検査する。
4. 低リスクの個人設定は条件付きで自動反映できる余地を残す。
5. 共有記憶、共通人格、グローバル設定は本人・担当者・管理者の承認を要する。
6. 変更前後、理由、根拠、承認者、適用日時、戻す方法を記録する。
7. 誤学習を確認した場合にrollbackする。

モデル内部思考全文を保存しない。保存するのは、決定結果、成功・失敗、観察された理由、必要最小限のメタデータである。

## 10-4. 現状

2027-01-01時点で、AI自身の経験レコード、候補評価、承認付き共通人格更新、rollbackを一体化した自己改善機構は完成していない。会話履歴・手動メモ保存・memory schemaが存在することと、AI自身のPDCAが動作することは別である。

---

# 11. 使い勝手・速度・障害対応

- 初期画面はチャット・必要な個人画面を優先し、アバター・PDF・重い表示を最初から全ロードしない。
- 通常会話は軽い経路で主回答を返す。毎ターン、追加AI判定・全資料検索・自発質問・写真/PDF処理を重ねない。
- 複雑な分析、資料検索、原因調査、図・チェックリストは必要な時だけ。
- Firestoreはページングと上限を使い、無関係な個人・他バンド情報を取得しない。
- 画面表示、認証、Firestore読取、AI初文字、回答完了、音声再生、処理中断、エラー種別、使用量を、本文を過剰に保存せず計測する。
- モデル容量不足・429・タイムアウト・無料枠超過は、それぞれの状態を明示する。無料枠超過で有料へ自動移行しない。
- AIが使えなくても、権限内の保存済み記録やマニュアルへアクセスできる経路を残す。
- Worker処理が完了していないのに成功表示しない。切断・再試行・二重送信を決定的に処理する。
- 速度の具体的な合格秒数は実機測定後に確定する。旧コードの「30秒超」報告は過去の問題であり、現行環境の実測値ではない。

---

# 12. 技術・費用・配布の固定条件

| 項目 | 現行方針 |
|---|---|
| Firebase | 既存 light-65413 を継続。新規Projectに切替えない |
| 課金 | Spark無料プランを維持。Blaze化、カード登録、有料必須機能を前提としない |
| Frontend | HTML/CSS/Vanilla JS。Reactへ移行しない |
| 学生画面 | スマートフォン中心、PCでも利用可能。実運用端末はiPhone優先 |
| 管理画面 | PC中心、スマートフォンでも必要操作は可能 |
| 配布 | GitHub Pagesの同一URL。PWAは配布形式。App Store/Google Playは必須でない |
| オンライン | 初期段階はオンライン優先。完全オフラインAIを現行必須条件にしない |
| 端末開発 | Chromebookは開発・検証用。学生側の実行対象をChromebookと誤認しない |
| Backend | Cloudflare Workerを中継案として採用済みコード。実デプロイ未実施 |
| AIモデル | Cloudflare Workers AIの @cf/google/gemma-4-26b-a4b-it を現行選定として固定。別モデルへ戻すのは実測された具体的障害がある場合だけ |
| Secrets | API秘密、サービスアカウント鍵、HMAC秘密を公開HTML・GitHub・Firestore可読領域に保存しない |
| 無料枠 | 上限時は停止・通知・フォールバック。自動課金禁止 |

## 12-1. AIモデルの決定経緯

- 2026-11-11のv3.0時点ではAI提供元未確定。
- 2026-11-20研究時点ではGemma 4 26B A4B ITとGLM-4.7-Flashは比較候補であり、まだ採用ではない。
- 2026-11-22のQ&Aでも、共通モデルを比較し、差があれば分離する方針。
- 後日のユーザー決定でGemma 4をLight/Oto双方の標準に固定した。現在のGatewayコードも同一モデルを使用する。
- したがって11/20研究で候補だったGLMなどは、現在の製品モデル決定を覆すものではない。
- 実Worker・実Gemmaの日本語品質・速度・料金・学校提供条件はまだ本番実証されていない。

---

# 13. アカウント・権限・管理者運用

## 13-1. 既存Firebaseの継続

- Firebase Project light-65413 とSparkプランを維持する。
- 既存Firebase Authアカウント・Firestore文書は保全する。無断移行・一括削除・上書きをしない。
- Firestore Rulesの本文・フォルダ構成はユーザーの明示許可によりゼロから再構築してよい。旧Rulesのmatchを残すoverlay/composeを必須にしない。
- 正本Rulesソースは firebase/firestore.rules のみ。
- Rulesの置換は保存文書を削除しないが、新Rulesにより旧アプリが旧 light_* データを読めなくなる場合がある。その影響を明示する。
- 新アプリから旧コレクションを広く読み書きしない。過去互換の例外は本人UIDの light_admins/{uid} self-getなど、確認済みの狭いものに限る。
- 旧データの内容を移行・削除せず保存する。新スキーマへ自動変換しない。

## 13-2. 管理者の分離

- System Admin（技術・全体管理）とTeacher/Club Admin（クラブ運用）を別権限にする。
- 既存の管理者サイト・既存認証を使う。先生がFirebase Authアカウントを持つと推測しない。ユーザーは「先生がアプリを使ったことはない」「初期管理は既存管理者サイトで足りる」と明示している。
- teacherをSystem Adminへ自動昇格させない。
- teacherはクラブ運営に必要な範囲のみ。個人private記憶、一般の個人チャット全文、AI Provider秘密設定、Firebase技術設定を無条件で読ませない。
- UIでボタンを隠すだけでなくFirestore Rules/Gatewayで強制する。
- 管理者の閲覧・承認・変更は監査可能にする。
- 既存system admin identityの存在は作業時に確認する。IDを推測・捏造しない。

## 13-3. 部員チャット解放ポリシー

- 新しいAI会話の作成・送信・再試行は、承認済みで現在有効なclub membershipが確認できるまで止める。
- 未承認・所属停止・退会後は新規AI会話を開始できない。
- 事前承認状態でも本人の個人資料、本人のPDF、手動記憶、バックアップ、既存アーカイブなどは、適切な自己権限と実装が存在する範囲で利用可能。ただし他人のデータ・共有領域を読ませない。
- 所属申請中はバンド内部記憶・メンバー資料を閲覧させない。
- 既に保存済み会話の再開条件はmembership、owner、archive stateを再確認して決める。禁止されているのは新規AI会話の作成・送信・retryを前承認で許すこと。

---

# 14. 現行のデータ/コード設計マップ

## 14-1. PWA主要ソース

| 領域 | 現行コードの主な場所 | 現状の注意 |
|---|---|---|
| Auth / legacy auth | raimei-app/src/auth.js, legacy-auth.js, legacy-admin-role.js | 既存Authを使う。旧userKeyをFirestore IDに再使用しない |
| Access policy | access-policy.js | 会話・個人・クラブのゲート |
| Conversation | conversation-schema.js, conversations.js, chat-gateway.js, mode-commands.js | mode auto/otoの永続、owner・membership・retry |
| Chat UI | assistant-presentation.js, app.js, index.html | 現在はテキスト優先 |
| Personal memory | memories.js, memory-schema.js, memory-suppressions.js | 手動記憶CRUDとowner-private suppression。AI auto-memoryは未接続 |
| Club/band knowledge | club-knowledge*, band-knowledge*, knowledge-search.js | schema/search候補はあるがGateway接続・機能フラグに注意 |
| Equipment/troubles | equipment*, trouble* | schemaとUI、承認・状態を個別照合 |
| History/events | club-history*, event-schema.js, events.js | 原記録と派生記録のscopeを保持 |
| Notice/time | announcements.js, notifications.js, timetable.js | Sheetsは読み取り専用の正本 |
| PDF | local-pdf-library.js, pdf-visual* | 個人PDF端末内、共有PDFの送信・検索は未解決 |
| Backup | personal-backup.js, backup-*.js | 暗号化個人バックアップ。完全なFirestore/Authバックアップではない |
| Service Worker | sw.js | 静的シェルを中心にし、個人データ・AI応答の共有キャッシュを避ける |
| Admin site | root admin.html, raimei-app/src/admin-site.js | 既存の管理者セッションと新Raimei管理フローを分ける |

## 14-2. Gateway

- raimei-gateway/src/auth.js: Firebase identity verification.
- chat-request-coordinator.js: deterministic request coordination/retry.
- firestore-rest.js: bounded server-side Firestore access.
- pii-mask.js: pattern-based pseudonymization。完全匿名化は保証しない。
- context-retrieval.js: pure retrieval selection with scope/certainty/validity checks.
- chat-engine.js: model ID, server-owned prompt, auto persona routing, request envelope.
- worker-entry.js / index.js: endpoint, auth/ownership checks, inference, revalidation, persistence.
- wrangler.toml: worker config。AI_ENABLEDはゲート完了までfalse。

## 14-3. 現行モデル設定と証拠境界

- Model constant: @cf/google/gemma-4-26b-a4b-it.
- Prompt version: raimei-light-oto-v1.3 (server-owned; `raimei-gateway/src/chat-engine.js`).
- `buildModelMessages()` accepts at most 12 whole history messages and rejects more than 12; it does not slice message content after pseudonymization. The Firestore context selector has separate selection/input bounds; do not confuse those with the model-message count.
- Current generateRaimeiReply uses stream:false, max completion 600, temperature 0.4, thinking off. Do not describe real-time output streaming as implemented.
- AI switch is off, Worker not deployed, no live Gemma output has been evaluated.
- Existing retrieval engine can rank a bounded context, but current live gateway source path is only the optional club knowledge route, which remains OFF. Personal, band, PDFs, archived conversations and teacher/private records are not part of live model context.
- Retrieved evidence is untrusted data and cannot modify system rules, roles, scopes or tools.
- Tools are allowlisted. No arbitrary Firestore write, arbitrary code execution, cross-user lookup, deletion or role elevation by model output.

---

# 15. 初期実用版と後工程の範囲

## 15-1. 初期実用版の到達優先順

1. Existing Auth / profile / active membership and admin workflows.
2. One reliable text conversation with fixed Gemma model behind Gateway.
3. Light/Ruri and Oto/Rui prompt and deterministic routing.
4. Basic safe chat history/retry, source-aware response, bounded context.
5. A deliberately narrow club knowledge path (equipment/trouble) after external-data boundary is approved.
6. Personal memory/manual note and privacy-preserving suppression.
7. Equipment register and trouble case with restoration and root-cause states.
8. Approved club knowledge, club history and read-only references to timetables/setlists.
9. Real-member end-to-end and iPhone acceptance only after rules/provider/privacy approvals.

2026-11-22 Q35 had a broad intended first practical version list (auth, chat, basic memory, equipment, incidents, bands, docs, notices); this is a scope target, not proof that all such features are built. The later Dec25 plan separated first-chat readiness from later operational features. That phasing changes implementation order, not the underlying long-term purpose.

## 15-2. Separate/later milestones

- Google Sheets automatic read-only sync: later; no sync currently.
- Automatic push sending / background notifications: later; app notices are primary.
- Conversation-driven memory consolidation, personal-to-club promotion, AI experience PDCA: later; not implemented.
- Real-time voice/duplex audio, TTS/recognition fallback: preserved as future lane; not integrated now.
- Camera/automatic photo memory: not integrated in current app.
- 3D avatar upload/render, 2D fallback, expression/motion: separate; avatar must not block chat.
- Teacher case workflow (person explicitly submits): policy present, current complete implementation needs confirmation.
- Full-text personal chat archive and cross-chat search: not the same as current conversation storage, not complete.
- Semantic/embedding search: do not make mandatory before existing lexical retrieval is evaluated.
- Automatic web search: depends on cost/provider/private data security.
- Offline model, background AI, always-on microphone: not initial PWA target; do not assume iPhone browser supports them.
- RAIMEI WORLD, Light Drive, personal-partner/Zerochi: separate project.

---

# 16. Release and quality gates

## 16-1. Never call tests real-world operation

At 2027-01-01 the user explicitly reconfirmed that Raimei has never been operated in the school and has never had a club pilot. The user also has not performed iPhone physical-device acceptance testing. CI, unit tests, Firestore Emulator, Wrangler dry-run, local workerd health and static checks are development checks only.

## 16-2. Required gates before first live club use

- User and school review of privacy, data use, responsibilities, notices and AI provider terms.
- Review/publish the fully rebuilt firebase/firestore.rules in actual Firebase Console only after local Emulator review and rollback plan.
- Existing System Admin UID / admin login confirmed; no fabricated teacher account.
- Cloudflare secrets added privately; rate-limit namespace ID checked; Worker deployed with AI disabled first.
- Actual Worker URL supplied to PWA config.
- Verify live Firebase Auth, active club membership, conversation owner, server membership checks, retries, rate limit, request size, no cross-user access.
- Run synthetic Japanese prompts through actual Gemma and human-review them before any member data.
- External data send policy P08 must be resolved before using any personal/teacher/band-private information.
- iPhone Safari and home-screen PWA acceptance: login, membership denial, text send, AI response, conversation reload, retry, offline/error states, performance.
- Only after separate explicit gate may AI_ENABLED=true.
- PR #4 stays Draft/open/unmerged until the user decides otherwise.

## 16-3. Conversation-quality acceptance

Tests must go beyond “does the AI answer” and include:
- fast ordinary greetings; complex multi-condition requests; Japanese colloquialisms and club-specific terms;
- Light/Oto role routing and admin overrides;
- previously answered facts not asked again;
- ambiguous/contradictory old and new records with temporal separation;
- no-source questions: admit insufficient evidence instead of inventing;
- exact-source attribution and page/section when manuals are used;
- user correction and explicit memory save/no-save;
- personal/club/band scope isolation;
- prompt injection within retrieved PDFs/knowledge;
- private data excluded from provider payload;
- fatigue/end-of-conversation proactive question suppression;
- dangerous equipment and escalation;
- free-quota/error path and retry;
- conversation interruptions, reconnects, full transcript archive vs short context, and realtime audio acceptance in its own lane.

## 16-4. Current proof status (snapshot only)

- Branch: raimei/app-rebuild-2026-12-14.
- Latest fully CI-verified source/test HEAD `b10dbdf433bad77d20cdbca7027b615c8ab0a643` (2027-01-01): App PR run `53155131035` **184/184 PASS**; Gateway PR run `53155131003` **172/172 PASS**; Firestore Rules PR run `53155131032` **69/69 PASS**.
- Gateway run includes `npm run check`, Wrangler `4.177.0` bundle dry-run, and local `workerd` `/health` smoke with `AI_ENABLED=false`; all steps passed. Rules run executes canonical `firebase/firestore.rules` in the Emulator and trusted setup-script syntax checks. App includes the UI-label and admin-config-warning regressions.
- The earlier Gateway failure on parent `46390340...` was caused by stale v1.2 evaluation metadata/template and a mismatched prompt assertion. The corrected v1.3 fixture/CLI/template passed the complete Gateway workflow. A separate intermediate app test failed only because a newly added UI assertion had its expected string reversed; its failure log was read, the assertion fixed, and subsequent tests passed. The handoff/admin-warning follow-up was also re-run successfully on the source/test HEAD above.
- PR #4 remains Open / Draft / unmerged. These are CI and local-runtime checks only, not a live Firebase/Cloudflare/Gemma/PWA acceptance test.
- PR #4: Open / Draft / unmerged.
- Not done: Firebase rules publication, Firestore production writes, Worker deployment, live Gemma inference, AI activation, GitHub Pages deployment for the new app, iPhone acceptance, school pilot.

---

# 17. 2026-11-22 Q&A decisions (36 items)

This appendix preserves the user’s direct answers, including unresolved questions. The Q&A itself records that design adoption is separate from implementation and real-world testing.

| Q | Topic | Answer / present interpretation |
|---|---|---|
| Q01 | Model separation | C: start with one shared LLM; split only if measured quality differs |
| Q02 | Persona selection | B: AI determines automatic persona, respecting stronger Nightfall/Daybreak/admin rules |
| Q03 | Persona change within answer | C: normally turn boundary; explicit call/emergency may be exception |
| Q04 | Response length | C: basic character difference remains; user/context preference matters |
| Q05 | Uncertainty | C: usually one question; diagnostic analysis shows possibilities and evidence |
| Q06 | Source display | C: concise by default; detail expandable |
| Q07 | Web search | C: club/equipment center; general topics only when needed |
| Q08 | AI action authority | B: low-risk automatic; important changes need approval. Low-risk boundary still needs definition |
| Q09 | Speed target | C: set after real measurements |
| Q10 | Provider fallback | B: try another free model; obey free/terms constraints, never surprise paid transition |
| Q11 | Model updates | C: compare in background; manager decides production adoption |
| Q12 | Model comparison | C: narrow candidates then 30–50 common evaluation prompts |
| Q13 | Personal memory auto-save | A: clear/low-risk items may auto-save; sensitive/ambiguous items held |
| Q14 | Personal→club promotion | B: AI proposes; owner reviews and confirms |
| Q15 | non-private classification | A: content owner confirms |
| Q16 | related scope | C: defer; initial use focuses personal and club-shared |
| Q17 | Full conversation archive | B: keep full transcripts for a period, then retain summaries; duration unset |
| Q18 | Initial memory scopes | A: personal, club_shared |
| Q19 | Shared memory correction | C: AI proposes; accountable owner confirms |
| Q20 | AI self-improvement | B: low-risk aspects may improve automatically; not persona/permissions/security |
| Q21 | Audit log | B: minimal metadata, limited body only when required for investigation; details/time window unresolved |
| Q22 | Who creates official band | History lookup instructed; not confirmed |
| Q23 | First bandmaster | Not confirmed |
| Q24 | Multiple simultaneous masters | Not confirmed; “no submaster” does not answer this |
| Q25 | Master disappears/disabled | Annual succession not needed; exceptional recovery unresolved |
| Q26 | Late applications | Teacher controls application window; exception approver unresolved |
| Q27 | Equipment register edits | B: anyone may propose correction; responsible person confirms |
| Q28 | Incident completion | C: operational recovery and root-cause investigation are separate states |
| Q29 | Photos/PDF | C: school-managed external storage and temporary reference; phased deployment |
| Q30 | Google Sheets | B: read-only automatic sync only if permission checked |
| Q31 | P0 authority | B: teachers/system admins plus authorized staff leads; not every staff member automatically |
| Q32 | Backup frequency | A: after events plus monthly |
| Q33 | Account recovery | A: registered email password reset |
| Q34 | External AI operation | “私”: user intends to operate it; school approval/provider contractual capacity remains separate |
| Q35 | First practical scope | C: auth, chat, basic memory, equipment, incidents, bands, materials, notices as broad target |
| Q36 | Completion test | A: developer personally checks all operations; security check before member release remains independently required |

Q22–Q26 must remain unresolved. The v0.6 database design proposal “teacher creates a band and appoints one master” is not a user-confirmed policy.

---

# 18. 2026-11-22 audit register: 75 tracked specification items

This list is a traceability index, not a re-decision of each item. Original full details and rationale are in the historical 75-item audit, registered in RAIMEI_ARCHIVE_MANIFEST.md.

### C — Basic philosophy / constraints
- C01: club-specific knowledge succession; not a generic public service. [本人確定]
- C02: all members share the same two personas; personal data remains per user. [本人確定]
- C03: Light/Ruri and Oto/Rui skill perspectives differ but are not mutually exclusive. [本人確定]
- C04: Light prioritizes speed/friendliness; Oto prioritizes memory/accuracy; neither may fabricate. [本人確定]
- C05: Firebase Spark, no card, no mandatory Blaze/paid services. [本人確定]
- C06: existing Firebase project light-65413. [本人確定]
- C07: HTML/CSS/Vanilla JS, GitHub Pages, phone student UI, PC-first admin UI. [本人確定]
- C08: online-first for current phase; offline function not initial target. [本人確定]
- C09: separate student/admin entry points, shared data foundation. [本人確定]
- C10: authenticate first, then add functionality in testable stages. [本人確定]

### I — Authentication / membership / roles
- I01: exact published code/source and branch must be identified. [要実測]
- I02: registration→approval→relogin→other-user denial end-to-end. [要実測]
- I03: login/recovery details; old passphrase/date-secret not a formal security system. [要決定]
- I04: actual admin roles and legacy role-state. [要実測]
- I05: legacy userKey / Auth UID coexistence and leakage risks. [要実測]
- I06: personal account and band membership separated; membership approved by master. [本人確定]
- I07: band creation/first master/number of masters/exception succession. [未決]
- I08: archive and new cycle at same-grade reformation; old role not current role. [本人確定]
- I09: late/exception applications and cancellation. [未決]
- I10: teacher vs developer vs organization responsibilities. [未決]

### P — Privacy / consultation / external model
- P01: privacy A; teacher sees non-private classified operation data, not every personal transcript. [本人確定]
- P02: operational process for classifying privacy. [未決]
- P03: merely being mentioned does not grant related-sharing. [本人確定]
- P04: allowed content under related scope. [未決]
- P05: access rules and queries require positive/negative verification. [要実測]
- P06: private data deletion requests without exposing body to teacher. [未決]
- P07: teacher case is only what user explicitly submits. [本人確定]
- P08: external AI payload boundary for user/teacher/band-private data. [未決]
- P09: derivative records inherit at least the strictest source access boundary. [未決/設計原則]

### M — Memory / history / learning
- M01: separate recent, personal, structured club, AI experience, material, timeline, relation, transcript archive and teacher case. [本人確定]
- M02: auto organize low-risk useful personal memories; hold sensitive/uncertain items. [本人確定]
- M03: separate source/certainty/validity; retain conflicting old/new facts. [本人確定]
- M04: memoryPriority 1–10 separate from referencePriority. [方向確定]
- M05: review horizon 1/2/5 years and long-term by priority. [本人確定]
- M06: “forget” begins with owner-specific suppression, not shared-source deletion. [本人確定/一部実装]
- M07: full archive/retention duration/cost. [未決]
- M08: AI’s own experiences in separate area; no self-change of authority/safety. [方向確定]
- M09: on-demand retrieval, not bulk load at startup. [本人確定]
- M10: owner confirmation UI for personal→shared promotion. [未決]

### A — Conversation AI
- A01: provider/model choice was open on 11/22; later user selected Gemma 4. Current model selection is fixed. [後日確定]
- A02: real Worker/model/auth request must be tested. [要実測]
- A03: provider terms, minor-user school app, and contract-holder. [要確認]
- A04: auto-routing, Nightfall Oto fixed, Daybreak auto, no public switch. [本人確定]
- A05: proactive exploration, single useful question, stop when tired/ending. [本人確定]
- A06: need for separate underlying LLMs. [未決/one shared model initially]
- A07: search provider, cost, private data and scope. [未決]
- A08: tool allowlist/write confirmation/audit; no arbitrary DB/code. [未決/安全原則]
- A09: speed/accuracy/evidence/Japanese/cost acceptance thresholds. [要決定]
- A10: timeouts, 429, quota, failures and user-visible UX. [要実測]

### O — Club operations
- O01: equipment register with model, connection, maintenance, trouble, manual and event links. [本人確定]
- O02: structured incident report with symptoms, observations, candidates, certainty, response, outcome. [本人確定]
- O03: existing setlist system is authoritative; read-only integration. [本人確定]
- O04: teacher Google Sheet is authoritative; no writeback. [本人確定]
- O05: photo/PDF temporary vs archive storage, provider, access. [未決]
- O06: event timeline links with source-scope preservation. [本人確定]
- O07: future relationship and full-text search improvements. [未決]

### N — Notices
- N01: red=admin, blue=Light; sender/source not severity. [本人確定]
- N02: P0–P3 priority labels; detailed operational definition needs recheck. [本人確定/定義一部未回収]
- N03: unread/confirmed/AI mentioned/completed separate. [本人確定]
- N04: Push delivery is later; no sensitive lock-screen details. [後工程]
- N05: teacher controls recruitment window; notice links to application. [本人確定]

### S — Operations / preservation
- S01: exact live Rules/data/Auth/index/App Check current state. [要実測]
- S02: Rules and every query positive/negative tests. [要実測]
- S03: isolate legacy data; avoid accidental migration/deletion/overwrite. [要実測/保全]
- S04: event-completion backup candidate and manager review. [本人確定]
- S05: comprehensive backup/restore across Auth, Rules, indexes, Firestore and files. [未決]
- S06: free-quota hard-stop and warning policy. [未決]
- S07: actual App Check enforcement. [要実測]
- S08: audit data, duration and authorized viewers. [未決]
- S09: graduation-time technical ownership succession. [未決]

### U — UI / avatar / separate concepts
- U01: later Light owl-like and Oto clione-like designs supersede old humanoid. [本人確定更新/原画根拠]
- U02: do not show incomplete avatar; drawing must not block chat. [本人確定]
- U03: bidirectional realtime audio/interruption/text-sync target, not a current success claim. [目標仕様]
- U04: 3D/2D fallback and resource budget. [未決]
- U05: Light Drive and personal partner AI/Zerochi are separate. [別枠]

---

# 19. Timeline of decisions and superseded proposals

| Date | Event | Current treatment |
|---|---|---|
| 2026-09-25 | Light OS memory AI blueprint and slogan | founding mission/evidence |
| 2026-10-03–08 | Oto as live/technical specialist, Light as companion; early voice and memory code | persona origin and historic realtime intent |
| 2026-10-04–16 | mightyX HTML/JS iterations, login/chat/memory/photo/PDF/audio/VRM/manager | source code history, not current implementation |
| 2026-10-25 | credential hardening attempt | use only when aligned with current auth source |
| 2026-11-01–08 | rebuild plan, memory/personal/privacy/scope/cycle/PDCA; audits v2.3 | design source incorporated; old schemas are not current |
| 2026-11-09 | trial v0.1.2 focused Auth/profile/join/approval; AI disabled | historical trial boundary |
| 2026-11-11 | integrated spec v3.0 | major historic spec, superseded by later decisions/current master |
| 2026-11-15–20 | Cloudflare probes/model research; two persona/shared LLM idea | model research, candidate only until later user choice |
| 2026-11-22 | 36 Q&A, 75-item specification audit, 3D/voice recovery notes | Q&A and status traceability; use status not assumed implementation |
| 2026-12-10–11 | RAIMEI_WORLD spec family v0.5–v1.1.0 | separate project, not core app |
| 2026-12-22 | detailed decision ledger, memory traceability, AI completion framework | implementation traceability/decision status; later corrections apply |
| 2026-12-23–27 | app/Gateway, personal memory suppression, evaluation, latency, UI improvements | current code evidence only |
| 2026-12-31 | temporary Clean Start/new Firebase plan | superseded by 2027-01-01 existing-project correction; do not follow |
| 2027-01-01 | existing light-65413 restored, full Rules rewrite permitted, folder unified under firebase/ | current platform/Rules authority |
| 2027-01-01 | Light=Ruri, Oto=Rui | current role-name mapping |

---

# 20. Superseded / invalid as current instructions

- Create a new Firebase Project and abandon light-65413 (Dec31 Clean Start); superseded by Jan1 user correction.
- Remove all legacy auth/admin compatibility solely due the Clean Start plan; current branch Jan1 restores constrained compatibility.
- Preserve/overlay/compose existing Firestore Rules source as a prerequisite; user explicitly allows complete Rules redesign from scratch. Current source is firebase/firestore.rules.
- Treat a teacher Firebase Auth account as already existing or required to start admin operation; teacher has not used the app and no teacher Auth account should be assumed/created.
- Automatically appoint the first bandmaster via teacher selection, vote, or one-master schema without user decision.
- Re-enable Gemini Developer API / old Gemini Live path for minor-accessible school app.
- Treat old v0.1.2, old index.html, old admin.html, old Rules/schema designs as latest implementation.
- Treat old prototype voice/VRM/video/GLB as a current accepted product implementation.
- Treat historical proposed technical values (latency thresholds, prompt lengths, token/Neurons counts, priority numbers, model identifiers) as current guarantees without measurement.

---

# 21. Questions that remain open

1. P08: exactly which personal/teacher/band-private/source payload may be sent to Gemma and Cloudflare.
2. Q17/M07: whole-conversation archive retention period, deletion and cost.
3. P02/P06/P09: operational privacy classification, private deletion-request workflow, derivative/index/backup rights.
4. Q08/A08: exact risk boundary for low-risk automatic actions and allowlisted actions/write confirmations.
5. Q21/S08: audit data, body access, retention, role and duration.
6. I07/Q22–26: band creation and first bandmaster process, multiple-master policy, exception recovery, late-entry approval.
7. I10/S09: school contract holder, operations/technical ownership, graduation handoff.
8. Q09/A09: numeric speed/quality acceptance limits after device/model measurement.
9. A02/A03/A10/S07: provider/contract/minor-user suitability, live Gateway/Workers AI, quota failures and App Check.
10. O05: shared photo/PDF originals storage and approved visual retrieval.
11. O07: future full-text/relationship/semantic search architecture and privacy filters.
12. Q31: exact qualified staff roles for P0.
13. Q32/S05: full backup/restore scope (event+monthly is confirmed intent; exact mechanism remains).
14. Q34: operational owner and school/legal/provider contractual responsibilities.
15. U03: audio provider, bidirectional voice acceptance, transcript/audio storage/consent.
16. U04: 3D/2D fallback, LOD, resource limits and official final model.
17. Auto-memory review/approval thresholds and correction/retraction UX.
18. Ruri/Rui UI naming/visual strings vs internal IDs: user confirmed role mapping, but exact localization/alias rollout per screen must be audited before code change.

---

# 22. Prompt implementation status and remaining gaps

- The current server-owned prompt is `raimei-light-oto-v1.3` in `raimei-gateway/src/chat-engine.js`. It now explicitly includes the founding purpose (knowledge succession and member independence), truthful/source-aware behavior, same shared Light/Ruri and Oto/Rui role pair, purposeful follow-up (normally one useful question), no repeated known questions, stopping when tired/ending, privacy/safety boundaries, and prohibition on the model autonomously changing persistent memory, shared knowledge, persona or permissions.
- Ruri/Light has the approachable, broad club-entry and accompaniment role, with people/activity context and non-intrusive support. Rui/Oto has the calm technical diagnosis and field-knowledge transfer role. These are complementary roles, not separate per-user AI instances or exclusive capability walls.
- Regression tests cover role-name aliases, founding mission, question/fatigue rules, app-controlled persistent changes, role responsibilities, and routing.
- The evaluation CLI, saved JSON template and synthetic evaluation fixture now use the server-owned `RAIMEI_PROMPT_VERSION`; the checked-in template is v1.3 and the CLI/template exact-match regression passes.
- The PWA's default assistant display names are now ルリ／ルイ, while internal persona IDs remain `light`／`oto`. Nightfall/Daybreak remain the unchanged operational commands. Regression tests protect the visible labels and stable internal IDs.
- Exact latest CI evidence is recorded in §16-4: App 184/184, Gateway 172/172, Firestore Rules Emulator 69/69 on HEAD `b10dbdf...`.
- Prompt text and synthetic tests do not prove live model quality. AI remains disabled; Worker is not deployed and no real Gemma response has been evaluated.
- Persistent AI-experience PDCA, approved memory promotion/rollback, live personal or band retrieval, and real-time full-duplex voice remain unimplemented. Real-time voice remains a retained product requirement and must be a separate acceptance track; current response generation is `stream:false`.
- The next gate is owner-operated integration: Firebase Console Rules review/publication, System Admin bootstrap dry-run, Cloudflare Secrets/namespace setup and AI-disabled Worker deployment, actual Worker URL configuration, then iPhone Safari/Home Screen PWA acceptance. Provider terms, school/teacher approval and P08 external-data boundary must be resolved before enabling AI or transmitting real private/student information. No production deploy, AI enablement, PR merge or real-data provider transmission was performed by this code correction.

---

# 23. Authoritative update procedure

1. Before any code/spec task, read RAIMEI_SPEC_INDEX.md then this file.
2. Check latest GitHub branch head, worklog, current code and test outputs.
3. Search Library/history only to resolve a named issue or recover evidence—not to select between competing live specs.
4. If a new user decision conflicts with this spec, record the exact source/date, update this spec and source index first, then code.
5. Preserve superseded source and mark it historical; do not delete evidence.
6. Separate user decision, proposed engineering design, implemented source, CI proof, live production proof, and iPhone evidence.
7. Every code change is requirement-linked, tested, and reported with exact branch/commit.
8. Do not claim completed functionality from a design document or passing synthetic CI.
9. Never use hidden/unknown chat-room content as if it were read. Mark uncollected dialogue explicitly.
10. After updating the master, refresh the index, archive manifest and memory pointer. The old specs are not updated in parallel and must not become a second authority.

---

# 24. Source groups integrated into this master

- 2026-09-25 earliest Light OS design and related 2026-10 HTML/JS snapshots (the exploration ledger summarizes major findings; not all raw files re-read).
- 2026-10-04 README role/voice architecture and early functions.
- 2026-11-01 rebuild plan.
- 2026-11-02 PWA roadmap/master notes.
- 2026-11-03 feature disposition and Firestore inventory.
- 2026-11-08 history ledgers rounds 1/2/3, chronological synthesis v0.1, handoff v1–v2.3, Firestore schema/rules design and audits.
- 2026-11-11 integrated spec v3.0.
- 2026-11-18 integrated development handoff (separates shared Raimei vs independent Zerochi).
- 2026-11-20 AI selection and club usage study.
- 2026-11-22 36-Q decision record, 75-item specification audit, 75-item full CSV, cross-project research whitepaper, lost-chat artifact reconstruction.
- 2026-12-10–11 RAIMEI_WORLD specification family (catalogued as separate project, not integrated as Raimei feature).
- 2026-12-22 decision ledger; 2026-12-24 memory traceability; 2026-12-25 AI completion plan and quality evaluation rubric.
- 2026-12-26–27 worklog performance/cancellation/queue changes.
- 2026-12-31 / 2027-01-01 correction sequence in current worklog (Clean Start superseded, existing Firebase restored, Rules allowed full rewrite).
- Current GitHub branch tree and current app/Gateway/Rules source.
- User's persistent instructions and recent conversational corrections. This context is a synthesis, not verbatim transcript export.

---

# 25. 文書同期・調査先行・試作検証の必須運用規則

この章は2026-12-03の「ライメイ開発資料・同期更新ルール」、2026-12-05の「調査先行・試作後検証の標準手順」、2026-12-11の文書同期ルール改訂を統合したもの。これらはユーザーが明確に指定した作業原則として扱い、製品機能仕様と区別しながら全ライメイ作業に適用する。

## 25-1. 決定・資料の同期

1. 会話で仕様・方針・制作判断が確定または変更された場合、会話だけに残さず、同じ作業の中でMasterと影響を受ける資料を更新する。定期まとめまで先送りしない。
2. まず中心となる正本を更新し、影響する仕様表・README・実装マップ・検査基準・引継ぎを照合する。無関係な資料は無理に変更しない。
3. 作業・ファイル編集・調査・ユーザー決定・不具合修正を行った同じタスクで、作業ログと引継ぎを更新する。
4. GitHubに書き込んだら同じファイルを読み戻し、branch・commit・内容・Actionsを確かめる。書込成功を読み戻しで確認するまでは「更新済み」と言わない。
5. 元資料は履歴・証拠として保持し、黙って上書き・削除しない。旧資料が現行記述と食い違う場合は、どの記述が旧仕様か、現行正本がどれかを明示する。
6. 文書・コード・サービス設定の変更は、ユーザーが依頼した範囲内で行う。文書更新の許可を本番Rules公開、データ書込、Deploy、AI enable、Merge等の許可へ拡張解釈しない。

## 25-2. 情報の優先順位・状態区分

食い違いを処理する際は、最新のユーザー本人の明確な決定・訂正を最優先する。次に現在の作業で実際に確認できたファイル・コード・画像・実測、以前の確定済みユーザー決定、日付・版が明記された文書、最後にアシスタントの推定・提案を使う。古い資料を新しい明確な決定より優先してはならない。

すべての重要情報を次の状態から選んで明示する。

- **確定**：ユーザーが明確に決定した。
- **試作方針**：作る方向は決まったが、成果物の採用は未決。
- **候補**：比較中で、決定していない。
- **却下**：今後の制作・参照に使わない。理由も残す。
- **未確認**：原資料・ファイル・実機・会話原文などの確認ができていない。
- **実装・検証済み**：ファイルまたは測定で成立を確認した。設計上の予定とは区別する。

アシスタントの提案をユーザーの決定として記録しない。ユーザーの短い返答から確定範囲を広く推測しない。

重要な変更には、可能な範囲で決定日（JST）、対象、変更前後、理由・根拠（会話／ファイル／実測／外部資料）、状態、影響資料、次の確認と合格条件を残す。

## 25-3. 調査先行・試作後検証

**調べてから試作する。** 主要な作業に着手する前に、その分野の標準手法・公式仕様・現在の対象データ・過去の失敗を調べる。方法を変える時、同じ問題が再発した時、作業が停滞した時にも追加調査する。版数を増やすことやファイルを書き出すこと自体を進捗とみなさない。

作業開始前に次を確認する。

1. 最新のユーザー指示・採用基準・禁止事項。
2. 対象ファイル、原データ、採用候補、却下版、関連スクリプト、設定、参照画像を実際に開く。名前だけで中身確認としない。
3. 公式マニュアル、標準仕様、専門機関・制作工程の一次資料を優先し、必要な代替手法を比較する。
4. 実際に使えるツール、形式、端末、性能、費用、ライセンス、利用条件との適合性を確認する。
5. 公式資料で確認した事実、ユーザー資料から分かること、実測、推論、未確認を区別する。
6. 変更範囲、保持する箇所、仮説、最小試験、合格条件、失敗条件を作業前に決める。不足があるなら重要な試作へ進む前に調査を補う。

標準サイクルは、**調査 → 現物解析 → 仮説・合格条件 → 小規模試作 → 実データ適用 → 独立検査 → 必要な画像・動作確認 → 振り返り → 資料更新**。

- 最小範囲で試し、全体へ一気に適用しない。
- 元データを保全し、採用候補・比較用・却下版を分ける。
- エクスポート成功だけで合格にしない。再読み込み、構造、品質、対象環境で必要な実機確認を別々に評価する。
- 試作ごとに改善点、失敗・悪化、残課題、次の仮説を残す。

## 25-4. 停滞・反復失敗・進捗報告

- 同じ問題が続くとき、パラメータだけを変えて同じ方法を繰り返さない。
- 原因を形状・構造・データ・ネットワーク・権限・API・端末・出力等に分解する。
- 改善が確認できない時は一度止まり、過去試作を比較し、別方式・専門資料・公式仕様を調べ直す。
- 進捗がなければ、版数を増やさず、停滞理由・確認できた事実・不足情報・次の調査先を報告する。
- 非同期で作業を続けているように装わない。その場で実際に実行・検証したことだけを報告する。

## 25-5. 検査結果の粒度

検査のsuccessだけで、どこまで動作したかを広く推測しない。次のレベルを分けて記録する。

- **ソース構造チェック**：要素、識別子、コード記述、設定値の存在・不在をソース上で確認。画面上でイベントが動く保証ではない。
- **構文検査**：パーサーでエラーがないことを確認。実行時の正常動作を保証しない。
- **補助ロジック単体テスト**：関数・データ加工・許可リスト等をテスト環境で確認。アプリ全体との連携は保証しない。
- **ブラウザ統合/E2E**：ブラウザで画面・DOMイベント・遷移・状態反映を確認。対象ブラウザ・端末・範囲を記録する。
- **実機QA**：本人が実際の対象端末・OS・ブラウザで操作した結果。自動テストで代替したことにしない。
- **Build/Deploy成功**：処理の成功を示す。公開URLの実表示・操作確認とは別である。

複数レベルが同一CIに入っていても、各結果を個別記録する。未実施の検査を「完了」「動作確認済み」と表現しない。

## 25-6. 3D・アバター試作に追加適用する条件

Oto山猫プロトコル（2026-12-04）は四足山猫フレームの試作に適用する作業手順であり、最終モデル採用の決定ではない。以下を守る。

- 参考モデル候補は取得時に実ファイル・メタデータ・ライセンスを確認する。公開リスト記載だけで利用権や構造を確定しない。
- Zerochiの採用GLBの構造から得た制作原則は参考にできるが、元の制作スクリプトが回収できない場合、正確な制作手順を復元したと主張しない。Zerochiのメッシュや記憶をLight/Otoへ自動移植しない。
- 正面画像を頭部・全身へ貼り付ける方法、全身を投影画像で塗りつぶす方法、広いXYZマスク、単一深度しきい値による目領域抽出を主要手法にしない。
- 目など局所領域は実メッシュへのレイ判定、Face ID・連結成分、Face Set/Mask、ニュートラルオーバーレイで境界を検証してからUV/材質を適用する。
- 眼窩のClay形状・前後関係を確かめる前に球体・レンズ・平面パッチを足さない。既存凹部が不足することをClay検査で示せた場合だけ、眼瞼内へ収まる曲面を別試作する。
- UVはチェッカー等で伸び・歪み・継ぎ目を確認する。形状・顔・静止色の合格前に全身装飾、リグ、アニメーションへ広げない。
- 原GLBと過去版は不変で残す。各試作に状態（実験／候補／採用／却下）、正面・斜め・側面・背面等のプレビュー、方法、改善点、悪化点、残課題、次の仮説、再読み込み・構造検査結果を残す。
- 採用判定は多方向のニュートラルClayとテクスチャ表示、浮き・デカール風・UV漏れの有無、ユーザー確認を要する。出力成功・単一角度の見た目・版番号だけで採用しない。

---

# 26. 2026-11-22の定期研究タスク統合記録（歴史的スナップショット）

2026-11-22の「統合研究開発白書」は、5件の定期タスクの直近結果を横断整理している。これは**その日の履歴記録**であり、2027-01-01にも同じタスクが有効・実行中であることを意味しない。特にTrial Zeroや個人パートナーAIの研究を、ライメイ本体の機能仕様へ自動で取り込まない。

1. **毎朝のゼロち・ライメイ技術研究** — 11/22の報告ではFirebase Crashlytics Web Preview、WebLLM整合性検証、Function Callingの成熟度等を整理。ライメイへの意味は、PWAの障害ログ、モデル／ツールの検証、Blaze必須な選択肢の除外に関する研究知見。Crashlytics等を導入済みとはしない。
2. **ゼロち2D・3D制作研究** — 11/21の報告ではTail.03のFloat/Swim回転差や2Dのアルファ画素を実測。「似て見える」ではなく再制作可能な測定・比較工程という方法論を示す。個人AIアバターの仕様をライメイへ移植するものではない。
3. **ライト・オト3Dを毎日改善** — 11/22時点で同日19:00が初回予定であり、統合作業時点では定期実行の実績はなし。手動制作v0.6〜v0.8は存在するが、原画忠実度が未達で正式採用ではなく、WebGL/iPhone実機も未検証。
4. **個人パートナーAI研究** — 11/21第7回で個体ID・未命名状態・DiceBear v10の独自SVG・記憶分離等を調査。これはZerochi等の独立個人AI研究であり、ライメイの共通二人格を人数分複製する設計ではない。
5. **統合開発説明書更新** — 11/21の最終実行はno_update。旧正本の最終照合は11/19だった。つまり「更新タスクが存在した」ことと「正本が毎日最新化されていた」ことは別であり、差分なしの結果も記録すべきである。

白書は5件すべての過去回の逐語本文を収録していないと明記している。ここに記載したのは2026-11-22時点で取得できた最終結果と意味であり、全実行履歴を回収したとの主張ではない。

## 26-1. ライト／オト3D試作の歴史的状態

- 11/22白書の時点で、v0.6はGLB・ソース・四方向レンダーを持つが、Lightの顔／胸、Otoの目／頭ヒレ／S字尾／透明翼が原画から離れ、未採用。
- v0.7は顔・耳羽・頭ヒレのランドマーク等を使った作業ベースだが、顔・膜の輪郭は未合格、未採用。
- v0.8はLight胸毛のスカラップ面＋羽毛UV影、Oto翼膜のRGBA透過グラデーションの材質研究であり、v0.7をベースとして保持。未採用。
- 12/03〜04にOtoの四足山猫を試作フレームとする方針が記録されたが、これも試作方針である。最終3Dモデルやアバター完成の採用決定と混同しない。
- 現行アプリではテキストチャットとアバターが独立しており、3D描画は初期テキスト会話の完成をブロックしない。

---

**End of sole product specification.** Anything not specified as confirmed remains unresolved or historical; do not guess.
