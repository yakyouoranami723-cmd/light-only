# Firebase現行Security Rules 受領後の統合・検証状況（2026-12-22）

## 現在の状態

ユーザーから既存Firebase project `light-65413` のFirebase Console → Firestore Database → Rulesに表示された現在公開中のRules全文を受領済み。Firebase Console上の保存・公開・変更は行っていない。

Rules全文はprivate inputとして会話内・作業環境で扱い、公開repoには複製していない。旧 `light_*` の既存match/helper/catch-allをそのまま維持し、新path用の追加Rulesだけを別ファイルにしている。

- 追加Rules: `existing-project-rules/firestore.rules.overlay`
- 合成ツール: `existing-project-rules/compose.mjs`
- CI用旧Rules fixture: `existing-project-rules/tests/fixtures/light-legacy-baseline.rules`（実Rules全文ではないsynthetic fixture）
- Emulator tests: `fresh-firebase/tests/existing-project-compatibility.test.mjs`
- 説明: `existing-project-rules/README.md`

## 完全版Rulesの生成状況

最新overlayをユーザー提供Rules全文へ統合した候補ファイルは、作業環境で生成済み。

`/mnt/data/RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-22_LATEST.rules`

- 1,122 lines / 60,907 bytes
- 元Rules本文はoverlay挿入部を除きbyte-for-byteで維持
- 旧 `light_*` match 26個、元helper群、最後のcatch-all denyを維持
- 追加Rulesは `match /databases/{database}/documents` 内の旧catch-all直前に配置
- Firebase deploy/publishはしていない

## 検証状況

- App CI: 93/93 pass（commit `03a8839`）
- Gateway CI: 28/28 pass（commit `03a8839`）
- Firestore Rules Emulator CI: 53/53 pass（commit `03a8839`）。ただし公開CIはsynthetic legacy fixtureを使い、実Rules全文ではない。
- 実Rules全文 + 最新overlayの静的検査: original text preservation、single Firestore wrapper/documents block/catch-all、balanced delimiters、timetable read-only、初代bandmaster promotion/vote禁止を確認。
- 実Rules全文 + 最新overlayをFirestore Emulatorへ読み込ませる検証は未実施。Node/npm package取得が作業環境でtimeoutしたため、成功したと扱わない。

## ユーザー側の操作

現時点でChromebookでのcomposer実行やローカルコマンドは不要。完全版Rulesファイルは生成済みだが、実RulesのEmulator検証が未完了なので、**現時点ではFirebase Consoleへ貼り付け・公開しない**。

次のユーザー側操作は、実Rules testとアクセス差分レビューが完了した後に、現行Rulesのバックアップ→完全版の差分確認→ユーザー自身によるConsole公開判断を行う段階。AssistantはFirebase Rulesを公開しない。

## 実装上の安全境界

- `fresh-firebase/firestore.rules` を既存 `light-65413` へ丸ごとdeployしない。
- `existing-project-rules/firestore.rules.overlay` 単体をConsoleへ貼らない。
- 旧 `light_band_members` を新しいclub membershipへ昇格させない。
- 旧Rulesにあるclub-scope read等の権限はこの互換統合では変更しない。
- Club/band join approvalとmembership作成は同一transaction。既存membershipは自動上書きしない。
- 新bandmaster制度は未決定。新バンドは `pending_policy` で作成し、vote/role promotion/new member joinを停止中。
- Timetableは先生管理Google Sheetsが正本。新アプリ側とRulesはread-only。
- Firebase Web configは空、Worker未デプロイ、AI disabledのまま。
- PR #4はDraft/未マージのまま。
- 実Rules Emulator検証の後も、差分レビュー、rollback plan、初期管理者/teacher provision、Gateway認可、学校/プライバシー条件は別途必要。
