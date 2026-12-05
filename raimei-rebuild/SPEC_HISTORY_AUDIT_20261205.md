# ライメイ仕様・時系列監査（2026-12-05 JST）

## 情報の優先順
1. 最新のユーザーによる明確な決定・訂正。
2. 現在の作業で実際に確認したファイル、コード、画像、実測。
3. それ以前の本人決定・会話回答。
4. 日付・版が明記された仕様書。
5. アシスタントの提案・技術仮案。

仕様書はユーザー決定と技術案を区別する。旧コードに処理があったことは、現行仕様や本番動作を意味しない。

## 時系列
| 日付 | 資料・出来事 | 現在の扱い |
|---|---|---|
| 10/04–10/11 | 旧Light OSコード、合言葉/userKey、Gemini接続、旧記憶/音声/3D | 歴史的実装。後発のUID・外部AI利用条件と不一致の箇所あり |
| 11/08 | 歴史仕様発掘、Firestore Schema v0.6 / Rules v0.2 | 発掘資料・設計案。本番Rulesに適用済みとは確認されていない |
| 11/09 | mightyX trial v0.1.2 | Firebase Auth UIDプロフィール、登録申請、部員承認。AI停止。保存Rulesに一時的role-less管理者bootstrapがある |
| 11/11 | 統合仕様v3.0 | Firebase light-65413、Spark無料、Vanilla JS、学生/管理者分離、オンライン主体 |
| 11/19 | ライメイ/ゼロち統合説明書 | ライメイは部員共有、ゼロちは個人用。両者の人格/記憶境界を分ける |
| 11/20 | AI選定メモ | Gemma 4 26B A4B ITを第一比較、GLM-4.7-Flashを対抗。最終採用ではない |
| 11/22 | Q01–Q36本人回答・75項目台帳 | 11/11仕様より新しい本人回答で更新。Q22–Q26は未決を維持 |
| 12/03 | 開発資料同期ルールv1 | 決定内容を関連資料へ同じ作業内で同期するユーザー承認ルール |
| 12/04 | Oto Lynx試作研究・レビュー手順 | 四足山猫は試作方向。造形・目・UV・多角度を段階検査 |
| 12/05 | 調査先行手順・EyeFit v3.5レビュー | 調査→現物→仮説→小試作→独立検査→同期。EyeFit v3.5は未承認候補 |
| 12/05 | 最新のアプリ配色指示 | Light=青＋白、Oto=黒＋紫。アイコンは後工程。アプリ色とキャラ原画は別判断 |

## 本人決定として維持
- Light/Otoは部員全員が共有する二人格。個人データと閲覧権限はUIDごとに分離。
- Lightは準備・基礎・手順・伝達、OtoはPA・機材・分析・原因切り分け。専門は排他的でない。
- ターン単位の自動人格選択。NightfallでOto固定、Daybreakで自動へ復帰。通常の人格切替ボタンは増やさない。
- 最初は共通LLMと異なる人格ポリシー。実測差が出た用途だけ別モデルを比較。
- 個人会話を先生や他部員へ自動開示しない。scope、privacy、role、certainty、validityは別。
- related共有は初期延期。non-private分類は情報所有者が確定。
- 低リスクの個人記憶候補は限定的自動保存。共有への昇格は所有者承認。
- 機材カルテとトラブル記録。現場復旧と原因調査完了を別状態で扱う。
- セットリストと先生のSheetsは正本であり、ライメイは読み取り専用。
- 写真/PDF原本は学校管理の保存先。外部AIは許可された範囲で一時参照。
- 通知は発信者色（赤/青）と重要度P0–P3を別軸。既読・対応完了も別。
- バックアップはイベント後＋月次。
- Firebase Spark、カード登録なし、Blaze化なし。既存Firebaseプロジェクトを維持。
- ライメイはオンライン主体。ゼロちの端末内LLM設計を混同しない。

## 12/05の修正・安全策
- 認証を旧userKey方式ではなくv0.1.2のUID方式に寄せる。旧データの自動移行・一括削除は禁止。
- 保存版v0.1.2にあったrole-less管理者bootstrap特例を試作側から削除。light_admins/{uid}はenabled=trueだけでなくrole=teacher/system_adminを要求。従来管理者文書は明示role移行まで拒否。本番Firebaseは変更していない。
- Q33に基づく登録メールによるパスワード再設定UIを追加。実Firebaseメール送信は未検証。
- Firebase公式トークン検証仕様に基づき、署名、iss/aud/sub/exp/iat/auth_timeを検証。未来のiat/auth_timeを拒否。JWKSはCache-Control max-ageを尊重。
- 外部AIへ送るのはサーバー側の架空シナリオIDだけ。自由入力・画像・会話履歴・クライアントsystem promptは受け付けない。AI_TEST_MODE=falseが初期値。
- Workerテスト27/27合格。模擬署名鍵・Firestore・AIストリームのテストであり、本番Firebase/Cloudflare実測ではない。

## 75項目状態台帳
SPEC_STATUS_REGISTER_20261205.csvに元台帳の75項目を残し、2026-12-05再照合、最新履歴/コードとの照合、次のゲートを各行へ追加。

## 未決・未実測
- バンド作成権限、初代マスター任命、同時複数マスター、例外時復旧、締切後参加。
- 会話本文の具体的保持期間、要約・検索索引・派生記録・削除・バックアップの境界。
- 学校/サービス運用責任者、外部AIの契約主体、部員データ送信の学校承認。
- Firebase本番Rules/Auth/App Check、旧データ全体、既存管理者文書の移行。
- 現行mainの3D/音声/記憶/メディアUIを残したままUID認証へ統合する作業。
- iPhone/Chromebook実機、実Worker/モデル品質・速度・無料枠。

## 未達の明記
今回の試作は認証/承認と架空シナリオ比較の最小試験であり、本人が想定する認証・自由チャット・記憶・機材・トラブル・バンド・資料・通知の初期実用版ではない。現行mainの3D・音声・旧記憶UIの完全維持も未完了。

## 外部一次資料
- Firebase ID Token verification: https://firebase.google.com/docs/auth/admin/verify-id-tokens
- Firebase Web password reset: https://firebase.google.com/docs/auth/web/manage-users
- Firestore Rules: https://firebase.google.com/docs/firestore/security/rules-conditions
- Cloudflare Workers AI free-model availability (2026-07-28): https://developers.cloudflare.com/changelog/post/2026-07-28-models-require-workers-paid/
- Cloudflare Workers AI data usage (updated 2026-10-16): https://developers.cloudflare.com/workers-ai/platform/data-usage/
- Cloudflare Privacy Policy: https://www.cloudflare.com/privacypolicy/