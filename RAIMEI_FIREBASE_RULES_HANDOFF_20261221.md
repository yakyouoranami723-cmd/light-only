> **歴史資料・現行仕様ではない — 参照順の固定**
> この文書は当時の判断・実装・進捗の証拠として保存しています。現行製品仕様の決定権はありません。読む前に `RAIMEI_SPEC_INDEX.md` と `RAIMEI_MASTER_SPEC.md` を参照してください。内容に相違がある場合はMasterを優先し、新しい本人決定があればMasterを先に更新してください。削除せず、履歴・証拠として保持します。

---

# Firebase現行Security Rules 受領後の統合・検証状況（2026-12-22）

## 現在の状態

ユーザーから既存Firebase project `light-65413` のFirebase Console → Firestore Database → Rulesに表示された現在公開中のRules全文を受領済み。Firebase Console上の保存・公開・変更は行っていない。

Rules全文はprivate inputとして会話内・作業環境で扱い、公開repoには複製していない。旧 `light_*` の既存match/helper/catch-allをそのまま維持し、新path用の追加Rulesだけを別ファイルにしている。

- 追加Rules: `existing-project-rules/firestore.rules.overlay`
- 合成ツール: `existing-project-rules/compose.mjs`
- CI用旧Rules fixture: `existing-project-rules/tests/fixtures/light-legacy-baseline.rules`（実Rules全文ではないsynthetic fixture）
- Emulator tests: `fresh-firebase/tests/existing-project-compatibility.test.mjs`
- 説明: `existing-project-rules/README.md`

## 完全版Rulesの生成状況（履歴訂正・現行正本）

この文書の初期記録にある RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-22_LATEST.rules（1,122 lines / 60,907 bytes）という記載は誤り。これは原文の行数・サイズと同じ値を合成版として記録しており、正本の合成出力として使用しない。

区別するファイルは次の2つ。

- Firebase Consoleから受領した原文: /mnt/data/RAIMEI_CURRENT_FIRESTORE_RULES_2026-12-22.rules — 1,122 lines / 60,907 bytes。
- 2026-12-23に最新overlayから再生成した合成版: /mnt/data/RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-23_LATEST.rules — 1,170 lines / 68,463 bytes。

2026-12-23の合成版は、原文の内容を公開repoへ複製せず、既存Rules本文の保全を静的検査した候補ファイル。旧 light_* match 26個、元helper群、最後のcatch-all denyを維持し、追加Rulesを既存catch-all直前へ挿入している。Firebase deploy/publishはしていない。

両ファイルの実体は現在の実行環境にはマウントされていない。ファイル実体が回収されるまで合成版を最新overlayで再生成したり、古い11月Rulesを代用したりしない。原文のSHA-256は過去ログに記録がないため、現在のstrict runnerは原文のサイズ・行数を照合してSHA-256を実行時に表示する段階であり、歴史的digestとの照合は未実装。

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


## 2026-12-24 authority correction

The original top section was a historical snapshot and had an incorrect combined-file filename/size pair. The source and regenerated combined output are different files; see the corrected section above. The historical /mnt/data/RAIMEI_FIRESTORE_RULES_COMPLETE_2026-12-22_LATEST.rules label must not be treated as the latest combined artifact.
