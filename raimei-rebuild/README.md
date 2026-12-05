# ライメイ再試作ブランチ

このブランチは main を置き換える本番リリースではありません。旧UI・旧データ・Firestore Rulesを保護したまま、UID認証・部員承認・AI接続の安全境界を検証する専用ブランチです。

## ファイルと成果物
- 再監査済みパッケージ名：Raimei_ResearchAndPrototype_20261205.zip。ZIP本体はこの会話の添付として提供し、GitHubブランチには重複保管していません。
- [SHA-256](Raimei_TextPrototype_20261205.sha256) は会話添付ZIPの照合用です。
- [再監査レポート](AUDIT_REPORT_JA.md)
- [過去履歴検索ログ](HISTORY_SEARCH_LOG_20261205.md)
- [時系列仕様監査](SPEC_HISTORY_AUDIT_20261205.md)
- [75項目仕様台帳](SPEC_STATUS_REGISTER_20261205.csv)
- [検証計画](TEST_PLAN.md)

## 監査で確かめたこと
- GitHub接続ユーザーの light-only push権限を再確認し、専用ブランチ作成に成功。
- 作業開始時の main HEAD: 2a3d49ad1cb59ec6c18224100c19702cc7aea1ee（2026-10-11）。
- 現行mainは旧合言葉認証とFirebase AI Logic/Gemini接続を含み、後発のUID認証仕様と一致しない。
- 2026-11-09保存版v0.1.2のUIDプロフィール・申請・部員資格フローを小さな試験版に再構成。
- Workerのオフライン模擬テストは27/27 pass。Firebase/Cloudflare実環境試験ではない。

## 安全既定値
- AI_TEST_MODE=false。外部AIの実行は初期状態で停止。
- Workerが受け付けるのはサーバー定義済みの架空シナリオIDだけ。自由入力・画像・履歴は受け付けない。
- 実ユーザーUIDは認証・資格確認のみに使い、AI推論要求には渡さない。
- Firebase本番設定、Rules、Pages公開設定、mainは変更していない。

## 未完了
現在のmainにある3D/音声/旧記憶画面の完全移植、新旧ID・Firestoreスキーマ移行、App Check実測、実Worker推論、iPhone/Chromebook実機描画・速度検証、学校の利用承認は未完了です。ZIPは完成版ではなく、分離された試験用ソースです。GitHub上のこのDraft PRは監査・検証資料を中心としたもので、mainへマージする状態ではありません。

Cloudflareアカウント作成・規約同意・デプロイおよび学校での利用条件確認は、利用資格のある保護者または学校管理者が担当する前提です。mainへのマージはこのPRでは行いません。


## 2026-12-05追補
- 過去履歴を仕様項目別の複数検索語で再検索し、11/22本人回答を11/11統合仕様より後の更新として反映。Q22〜Q26の未決事項は未決のまま維持。
- 75項目の状態台帳、検索ログ、時系列監査を追加。
- 登録メールによるパスワード再設定UIを追加（実Firebaseメール送信は未確認）。
- 管理者の明示role（teacher/system_admin）を要求。旧role-less bootstrapは試作側で廃止。
- WorkerはFirebase ID Tokenのfuture iat/auth_timeを拒否し、JWKSのCache-Control max-ageを尊重。テスト27/27。
