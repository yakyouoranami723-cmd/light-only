> **歴史的な設計・進捗・評価資料 — 現行仕様はMasterが唯一の正本**
> 本文は当時の作業、旧機能、評価方法の証拠として保持します。採用済みの現行製品要件は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` を参照してください。古い画面案・旧人格・旧音声実装・未確認の評価基準を現行実装と取り違えないでください。

---

# 旧RAIMEI/Light OS機能棚卸し（2026-12-14）

## 調査対象
- 旧版: `main/index.html`（1,516行、約173KB）
- 新基盤: `raimei-app/`（Vanilla JS、UID-first、fresh Firebase）
- この文書は旧コードの実装実在確認と移植順を記録する。旧Firestoreデータの移行を意味しない。

## 旧版の実装機能（コード上で確認）
1. **認証・プロフィール**: 合言葉生成/ログイン、登録コード確認、プロフィール（表示名・誕生日・バンド）、プロフィール読込・更新、ログアウト。
2. **チャット/人格**: チャット履歴整形、AI要求生成、Light/Otoモード、状況判定、自動モード切替、運用上書き、明示コマンド、緊急度評価。
3. **AI接続**: AI Provider/runtime設定読込、モデル生成、AIリクエスト、音声文字起こし。旧版はFirebase AI Logic/Gemini直結の実装を含む。新基盤では秘密情報と外部AI送信をクライアントに置かずGateway化する。
4. **記憶**: 個人/バンド/部活スコープ、記憶候補・確認、更新/重複/競合判定、保存拒否/抑制、復元、監査、関連人物/バンド関係、検索ランキング、直接回答候補。
5. **写真・カメラ**: 添付プレビュー、カメラ撮影、写真のAIカタログ化、保存可否判定、画像チャンク保存、関連記憶とのリンク、抑制/復元。
6. **資料/PDF**: PDF.jsでテキスト抽出、チャンク化、資料メタデータ保存、資料検索コンテキスト構築。
7. **タイムライン/部史**: ライブ等の出来事候補、既存記録との照合、カタログ情報からの更新。
8. **時間割**: 時間割読込、現在状態判定、AI向け状況コンテキスト。
9. **音声**: 音声読み上げ、日本語音声選択、Live音声セッション、PCM再生、音声入力、SpeechRecognition/MediaRecorder fallback、音声モード切替。
10. **3Dアバター**: アバター資産/設定読込、Blob URL、サイズ調整、アニメーション、アバターモード。
11. **運用・保全**: 変更申請、起動時の保留申請通知、明示的な変更承認/拒否、エラーログ、記憶監査、関連ソース同期。

## 旧版の主なDOM領域
- ログイン/プロフィール: `login-screen`, `profile-modal`
- メイン: `main-app`, `header-bar`, `avatar-container`, `chat-log`, `chat-input`, `send-btn`
- 写真: `attach-bar`, `photo-input`, `camera-modal`
- 設定: `settings-modal`, `mute-toggle-btn`, `voice-mode-toggle-btn`
- 記憶/資料: `view-brain-btn`, `pdf-btn`, `pdf-upload`
- アバター: `avatar-container`, `avatar-error`

## 旧版Firestoreコレクション名（移行元ではなく機能発見用）
`light_people_index`, `light_public_settings`, `light_brains`, `light_memories`, `light_memory_files`, `light_images`, `light_history`, `light_history_edits`, `light_memory_suppressions`, `light_documents`, `light_error_logs`, `light_users`, `light_bands`, `light_band_members`, `light_change_requests`, `light_relations`, `light_timetable`, `light_timetable_changes`, `light_memory_candidates`, `light_avatar_files`, `light_avatar_config`

## 新基盤への移植方針
- 旧版の画面/機能は仕様参照として読み、旧DBのコレクション名・権限設計・直結AI接続をそのまま再利用しない。
- 新DBのデータ境界はUID owner-onlyの個人領域、club共有領域、band共有領域に分離する。
- UIとFirestoreアクセスを分離し、repository/service層を介して操作する。
- AIはクライアントから直接呼ばず、認証IDトークン検証を行うGateway経由。外部送信対象・保存期間・未成年利用条件を確定するまで、自由会話や画像の外部AI送信を有効化しない。
- 写真/PDF/アバターのStorage設計・Rules・削除/復元・容量制限を決めてから機能を再実装する。
- 3D/音声は旧機能を棚卸ししたうえで独立モジュール化し、チャット/認証と切り離して段階移植する。

## 実装順（依存関係を考慮）
1. **P0 アプリシェル**: ログイン後の学生ホーム、設定/プロフィール、モバイルレイアウト、画面ルーティング。
2. **P1 チャット基盤**: conversation/message repository、一覧/本文、送受信状態、エラー/再試行。AI Gatewayは安全条件が整うまでモック応答で接続テスト。
3. **P2 Light/Oto制御**: 固定/自動モード、モード状態、システム指示組立、会話文脈。
4. **P3 記憶**: personal/club/band分離、候補・承認・抑制・復元・監査、Rules negative tests。
5. **P4 軽音機能**: 機材カルテ、トラブル、イベント/部史、バンド申請/承認、時間割/通知。
6. **P5 資料・メディア**: PDF、写真、カメラ、アバター資産。
7. **P6 音声/3D**: 読み上げ、音声入力/Live、VRM表示/アニメーション。
8. **P7 管理/保全**: 管理者機能、監査ログ、バックアップ/復元、iPhone Safari受入試験。

## 今回のコード監査で見つけた注意点
- 旧版は単一の巨大なmodule scriptに多数の責務が集約されている。新基盤へ一括コピーすると旧schema・旧認証・旧AI直結まで持ち込む危険があるため、機能単位で再設計する。
- 新基盤の `app.js` は現在、認証/プロフィール/部活参加申請/承認キューまでの画面配線のみ。旧版のチャット・記憶・機材・バンド・資料・音声・3Dは未移植。
- 新基盤のアカウント登録はメール/パスワード方式。メール確認フロー、アカウント削除、退部/退会、複数クラブ選択は未実装・未決定。
- 旧版にはプロフィール誕生日・現在のバンド名があるが、新版の最小プロフィールschemaにはまだ含めていない。個人情報の必要性と保存先を決めてから追加する。
- 新基盤の初期クラブIDは `light-music-club` 固定。複数クラブ/複数バンドを扱うUIは未実装。
- 旧版のデータを新DBへ移行しない決定を維持する。旧データが不要という判断と、旧コードの機能仕様を参照することは別扱い。

## 次の作業
学生ホームの情報設計と画面シェルを新基盤に実装する。現段階ではAI送信や実データ保存をせず、画面遷移・レスポンシブ表示・アクセシビリティ・状態表示を先に完成させる。


## 2026-12-14 実装状況追記（再構築ブランチ）

| 旧機能領域 | 新アプリ状況 | 備考 |
|---|---|---|
| 認証・プロフィール | 基礎実装済み | Firebase Auth email/password、UID profile、参加申請/先生承認。新Firebase実接続は未実施 |
| 会話履歴 | 部分実装済み | owner-only conversation/message、タイトル変更、アーカイブ。AI応答は未接続 |
| Light/Oto制御 | 部分実装済み | Nightfall/Daybreakの単独コマンドをセッション内overrideへ接続。AIに反映するGateway側は未接続 |
| 個人記憶 | 手動CRUDの基礎 | 作成/一覧/本人削除。AI候補、競合検出、抑制/復元、検索ランキングは未実装 |
| 部活共有知識 | 部分実装済み | 追記・一覧、出典/確度/有効期間、Rules append-only |
| バンド共有知識 | 部分実装済み | バンド単位の追記・一覧、出典/確度/有効期間、Rules append-only |
| バンド運用 | 部分実装済み | 結成申請/管理サイト審査/加入申請（初代バンマス方針pending中は申請・残存申請の承認停止）/機材カルテ/トラブル2軸/イベント履歴。投票・自動選出は未採用 |
| PDF資料 | 個人向け原本・ページ画像表示を実装 | PDF.js 3.4.120でページ画像をオンデマンド描画、原本Blobは端末IndexedDBのみ。文字だけ抽出のFirestore実装は削除。端末間同期/バンド共有/AI視覚解析は未実装 |
| タイムライン/部史 | 部分実装済み | バンド単位イベントを追記専用で保存。部活全体のイベント年表/自動照合は未実装 |
| 時間割 | 基礎実装済み | 先生/管理者登録、部員閲覧。変更履歴/カレンダー同期は未実装 |
| 通知 | UI/権限基礎 | 一覧/既読/対応完了。trusted serverによる生成・配信は未実装 |
| 写真/カメラ | 未実装 | Firebase Storage方針と画像権限・サムネイル設計が必要 |
| 音声 | 未実装 | TTS / Speech input / Live音声は未移植 |
| 3Dアバター/VRM | 未実装 | アバター設計/assetと新画面の統合は後工程 |
| 監査/変更申請 | 未実装 | trusted server / audit logs / request approvals の設計が必要 |
| バックアップ/復元 | 基礎実装済み | PBKDF2-SHA-256 600,000回 + AES-256-GCMで個人会話/記憶を暗号化。端末内PDF原本は未同梱。ローカルJSON/Firestore Vault、UID一致確認、重複スキップ、read-only会話archive |

## 現在の安全境界
- 個人会話 / 個人記憶はowner-only。個人PDFは端末内IndexedDB保存で、アカウント間/端末間の自動共有なし。
- バンド共有PDFは停止。視覚を保持できる共有ストレージと、利用条件に適合するAI視覚解析の設計が確定するまで登録不可。
- 個人PDF原本は本人がIndexedDBから削除可能。Firestore内の旧text-only PDF親/チャンクpathはRulesで読書き拒否。
- AI Gatewayは認証・payload・Origin検証まで。Provider呼び出しは未接続で `AI_DISABLED` を返し続ける。
- 旧main / 旧Firebaseのコードとデータは仕様参照に留め、旧DBへ接続しない。


### トラブル監査履歴の追加
- 現場復旧/原因調査の状態変更は、変更前後・実行者・時刻・対応メモを別のupdatesサブコレクションへappend-onlyで記録。
- 親トラブルの状態更新と履歴追記を同じFirestore batchで実行し、Rules側で対応する監査イベントがない状態変更を拒否。
- 初回報告も報告イベントとして記録し、バンドメンバーは履歴を閲覧可能。
- Firestore Rules Emulatorの最新テストは41/41 pass。


### 暗号化バックアップの移植状況（2026-12-14）
- 個人データのみを暗号化対象とし、プロフィール/通知/部活・バンド所属/共有領域をバックアップから復元しない。
- Web Crypto APIでPBKDF2-SHA-256 600,000回から鍵を導出、AES-256-GCM。パスフレーズは16文字以上で、保存しない。
- ローカル暗号化ファイルとFirestore owner-only Vaultの二つの保管経路を実装。
- 復元時にFirebase Auth UIDが完全一致することを検証。既存記憶は完全一致をスキップし、既存データを上書きしない。PDF原本はこのバックアップ対象外。
- 会話履歴はread-only archiveへ分離し、ライブAI会話の入力コンテキストには戻さない。
- App tests 55/55、Firestore Rules Emulator 39/39、Gateway tests 8/8。
- iPhone Safari実機の暗号処理時間/ファイル操作/Vault同期は未検証。


### PDF text-only方式の撤去（2026-12-14）
- 以前のPDF.js text extraction + Firestore chunk保存は、図/表/配線図/レイアウトを捨てるため廃止。
- 個人PDFは原本BlobをIndexedDBに保存し、PDF.jsで必要なページをCanvas画像へ描画。テキストだけへの変換は行わない。
- Firestore上のPDF documents/chunks pathは個人/バンドともSecurity Rulesでread/write拒否。該当クライアントモジュールも削除。
- バンドPDFは視覚を保ったクラウド保存先が確定するまで停止。
- AIによる図表自動解釈はprovider/利用条件が整理されるまで未実装。PDF原本/ページ画像は端末から外部送信しない。


### 現行PDF実装の具体仕様（2026-12-14 最新）
- 保存方式: `raimei-local-pdf-library` IndexedDBにoriginal Blobとメタデータを保存。metadataを別object storeへ分離し、一覧表示で大容量Blobをまとめて読み込まない。
- ユーザー境界: UIDをキーに一覧を分離し、読み込み時もrecord.ownerUidと現在UIDを照合。Firestoreへは送信しない。
- 表示: PDF.js 3.4.120。ページ数/文書タイトルのみinspectし、`getTextContent()` は使用しない。指定ページをCanvasへ描画し、ページ移動で都度描画。画像生成で原本を置き換えない。
- 表示負荷: 1ページ約4.2M pixels上限。ページ単位で描画/破棄する。
- 制限: 20MB、100ページ、端末/UIDごと100資料。ストレージ容量の利用可能量を表示し、永続化を要求するが、ブラウザが拒否したり後から削除する可能性は残る。
- 原本のエクスポート/削除が可能。PDF原本は現行暗号化バックアップの対象外。
- 自動要約・図表/配線図理解・OCR・バンド共有・クラウド同期は未実装。現時点で原本ページを見られるだけで、AIが内容を理解したとは扱わない。


## 2026-12-23 current implementation correction

This dated inventory above records the earlier 2026-12-14 implementation snapshot. For current status, use the following corrections; they take precedence over stale “未移植” rows in the earlier table.

| Area | Current development-branch state | Remaining limits |
|---|---|---|
| Light/Oto chat | Conversation UI/history and Gateway client exist. Composer/new chats/retry require active club membership. | Gateway URL blank; Worker not deployed; AI remains disabled. |
| Knowledge | Personal memory CRUD, club knowledge, and band knowledge foundation exist. | Automatic candidate extraction, full conflict/suppression/restore/search workflows remain incomplete. |
| PDF | Original personal PDF is held locally in IndexedDB and rendered page-by-page with PDF.js. Experimental local vision can analyze a rendered page. | No cloud/band PDF storage or cross-device sync; no automatic AI interpretation in normal chat. |
| Equipment | Band equipment register, status updates, member correction proposals, and manager review exist. | No broader inventory-import/history workflow. |
| Trouble | Field restoration and investigation states are independent; update/audit history exists. | Advanced reporting/search and club-wide incident analytics remain incomplete. |
| Band operations | Band applications/admin-site review, rosters, membership requests, equipment and events are implemented in part. | Initial bandmaster policy undecided; new requests and stale pending approvals are gated until an elected non-empty master is recorded. No vote/auto-selection is implemented. Band-request initiation authority remains provisional. |
| Events / history | Band-level event records plus a club-wide read-only history timeline exist. | Official club history is manually published by existing managers with source/certainty; append-only and separate from legacy `light_history`. Automated extraction/reconciliation remains unimplemented. |
| Timetable | Read-only Firestore mirror in app. | Automatic synchronization from teacher-managed Google Sheets is not implemented; Sheets remains authoritative. |
| Notices | Club announcements and personal notifications have basic UI/data support. | Trusted server-side generation/delivery and full operational workflow remain incomplete. |
| Photos / camera | Not implemented. | Storage, permissions, media lifecycle, and privacy design are still required. |
| Voice / 3D avatar | Not implemented. | Separate future work; not part of the current core release gate. |

The dashboard status cards were updated on 2026-12-23 to reflect the table above. No new product features were introduced by that copy correction.
