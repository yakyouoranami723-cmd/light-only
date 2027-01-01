> **歴史資料・現行仕様ではない — 参照順の固定**
> この文書は当時の判断・実装・進捗の証拠として保存しています。現行製品仕様の決定権はありません。読む前に `RAIMEI_SPEC_INDEX.md` と `RAIMEI_MASTER_SPEC.md` を参照してください。内容に相違がある場合はMasterを優先し、新しい本人決定があればMasterを先に更新してください。削除せず、履歴・証拠として保持します。

---

# Raimei 午後実装引継ぎ — 2026-12-22 v0.1

## 対象
Raimei / Draft PR #4 / branch `raimei/app-rebuild-2026-12-14`。今回の範囲はClub Membership承認の回帰テスト修正のみ。Trial Zeroには触れていない。

## 朝レーンから継承した課題
Club Membership承認時に既存のmembership文書を自動上書きしないガードのCI確定。朝レポート記載のApp CI run `50921884539` は確認時点でfailureとなっていた。

## 読み取った実ファイル
- `raimei-app/src/club-admin.js` blob `1578433574d43a5c99c9647d77a51b41bde9257b`
- `raimei-app/tests/membership-compatibility.test.mjs`（修正前）
- `RAIMEI_MEMBERSHIP_GUARD_20261222.md`
- `existing-project-rules/README.md`
- `existing-project-rules/firestore.rules.overlay`
- `RAIMEI_CURRENT_IMPLEMENTATION_20261221.md`
- `RAIMEI_FIREBASE_COMPATIBILITY_MATRIX_20261221.md`

Library検索では `Project_Raimei_Integrated_Spec_v3.0_2026-11-11.md` と旧Rules v0.2監査資料も確認。旧v0.2は未検証草案であり本番Rules扱いしない。

## CIログから確認した失敗
App workflow run `50921884539` のjob `157192397086` は `npm test` で失敗。失敗したテストは `approval never overwrites an existing membership document`。コードはすでに `Promise.all([getDoc(requestRef), getDoc(memberRef)])` で取得しているのに、テストが旧実装の `const memberSnapshot = await getDoc(memberRef)` を要求していた。また旧テストは `merge:true` が存在することを期待しており、これは安全ガード実装と逆の古い期待値だった。

## 今回の変更
- `raimei-app/tests/membership-compatibility.test.mjs` の当該テストを、現行の並列read構造と「既存membership存在時に停止」「merge:trueなし」を検査する形へ修正。
- Commit: `2795e76533e2c806d6dd1b53d1aa70b538eb1f79`
- branchを明示して保存。main、PR merge、Firebase、Pagesには変更なし。

## 検証状況
- GitHub上の修正commit保存：確認済み。
- 修正後commitに対応するActions run：確認時点で取得できず。PASSとは扱わない。
- Node test / syntax checkをこの実行環境で独立実行：未実施。
- Emulator、実Firebase、Worker/Gemma、iPhone実機：未実施。
- 判定：**NOT YET**。

## レビュー上の注意
現在の承認コードは、申請・membershipをreadした後にwriteBatchで更新する構造。今回の修正はCIテストの期待値を直したものであり、並行して2人の管理者が同一申請を処理する競合を実証・解消したものではない。transaction化の必要性は別の設計レビュー項目として残す。現段階で競合安全性をPASSにしない。

## Rulesの次工程
`existing-project-rules/README.md` にあるとおり、ユーザー提供の現行Rules全文をrepo外ローカルファイルに保存し、`RAIMEI_LEGACY_RULES_PATH="$HOME/light-65413-current.rules" npm run test:emulator` でローカルEmulator検証する。CIの合成fixture 50/50は、現行Rules全文の検証を意味しない。Firebase Consoleへdeployしない。

## 夜レーンへの次の一手
**修正commit `2795e76533e2c806d6dd1b53d1aa70b538eb1f79` のApp CIを取得し、結果を確定する。** 成功時も、membership承認の並行競合レビューと実Rules全文のローカルEmulator試験は未完了として残す。
