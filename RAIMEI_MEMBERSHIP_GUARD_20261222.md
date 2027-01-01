> **歴史資料・現行仕様ではない — 参照順の固定**
> この文書は当時の判断・実装・進捗の証拠として保存しています。現行製品仕様の決定権はありません。読む前に `RAIMEI_SPEC_INDEX.md` と `RAIMEI_MASTER_SPEC.md` を参照してください。内容に相違がある場合はMasterを優先し、新しい本人決定があればMasterを先に更新してください。削除せず、履歴・証拠として保持します。

---

# ライメイ朝実行ログ：Club Membership上書き防止（2026-12-22）

## 選定した課題
既存の所属記録があるUIDに対して、参加申請の承認処理が既存membership文書をmerge更新しないようにする。

## 前提と照合結果
- 正本：`yakyouoranami723-cmd/light-only` / Draft PR #4 / `raimei/app-rebuild-2026-12-14`
- 既存mainの静的監査では、`light_band_members/{bandId}_{uid}` はband所属を示すが、club全体の承認済み資格を示す独立文書は確認できていない。
- 旧mainの `light_users/{userKey}` にrole等のプロフィール情報があるが、これはAuth UIDを主キーとするclub membershipではない。旧roleを新しいclub manager権限へ変換しない。
- 現行新branchでは `clubs/{clubId}/members/{uid}` がclub membershipの正本候補であり、active statusをAI Gatewayが要求する。
- 実Firestore Rules全文は未取得。Emulator用Rulesの合格は既存projectへの適用互換を証明しない。

## 今回のコード変更
対象：`raimei-app/src/club-admin.js`
- 参加申請をapprovedにする際、対象UIDのmembership文書が既に存在すれば停止する。
- 既存文書をmerge更新せず、管理者による状態確認へ送る。
- 新規membershipの場合のみ通常のbatch.setで作成する。

対象：`raimei-app/tests/membership-compatibility.test.mjs`
- 既存membershipがある場合に停止するguardを検査。
- merge:trueが残っていないことを静的回帰テストで検査。

## コミット
- Source: `a303b181a87db9397cf6fed3ee4b09ef4d7dbd78`
- Test: `46e1ef27fdb74f7ce55b76241971fbb3c7ef16da`
- branch: `raimei/app-rebuild-2026-12-14`
- PR #4はDraft維持。main、Firebase、Pagesへの変更なし。

## 検証状態
- GitHub Actions App workflow run: 50921884539
- 確認時点の状態：queued
- PASSは未確認。テスト成功として扱わない。
- Gateway / Firestore Rules Emulatorの再実行結果も、この変更に対しては未確認。

## 残るブロッカー
1. 既存 `light-65413` のConsoleに表示される現行Firestore Rules全文。
2. 既存Auth UIDと新club membershipを結び付ける正規の承認記録は旧mainコード上に見つかっていない。初回は全員を再申請・明示承認する設計を維持する。
3. club managerを初期登録する信頼できるbootstrap手順。旧profileのroleやband master情報から自動付与しない。

## 再開点
GitHub Actions run 50921884539の完了結果を確認し、失敗ならログを取得して修正する。PASS後も実Firebase/実Auth/実Worker/iPhoneの成功とは区別する。次のユーザー側操作はRules全文の読み取り共有のみ。Firebase Console上で保存・公開しない。
