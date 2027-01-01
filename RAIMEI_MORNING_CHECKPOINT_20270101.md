# ライメイ再開チェックポイント — 2027-01-01

## 現在の結論

RulesとFirebaseのフォルダ分類は、既存Firebase `light-65413` とデータを維持したままゼロから再構築する方針へ修正した。既存Rules本文を保持する必要はなく、overlay方式も廃止。新しい完全置換候補は `firebase/firestore.rules` に一本化した。

## GitHub

- Repository: `yakyouoranami723-cmd/light-only`
- Integration branch: `raimei/app-rebuild-2026-12-14`
- Task branch: `work/team-c/C-003-firestore-rules-rebuild`
- Rules task commit: `fefc9dda4eba9691363816bb264b6ea1c9e866c4`
- PR #10: Draft / open / unmerged — [Firestore Rules rebuild](https://github.com/yakyouoranami723-cmd/light-only/pull/10)
- PR #4: Draft / open / unmerged。どちらもmergeしていない。

## Rulesとフォルダの修正

1. App/GatewayのFirestoreパスを現行ソースから棚卸しし、単一Rulesへ集約。
2. `light_admins/{uid}` は本人のgetだけ許可。list・他人の読取・client writeは禁止。
3. Legacy System Admin（enabledかつrole未設定 / system_admin / developer）とLegacy Teacher（enabledかつrole=teacher）を分離。
4. Legacy Teacherはclub manager権限のみ。System Admin扱いにはしない。
5. 新規conversation作成とuser message作成にもactive club membership gateを追加。
6. 承認前の個人memory・会話履歴読取・暗号化backupはowner-onlyで利用可能。
7. 旧 `light_*` データは維持するが、新Rulesで参照を許すのは本人の `light_admins/{uid}` のみ。
8. `fresh-firebase/` と `existing-project-rules/` を廃止し、`firebase/` にRules、schema、indexes、scripts、tests、Emulator設定を統合。
9. 既存Project setup scriptはdry-run既定。存在する文書を変更せず、不足するroot文書だけcreate-onlyで用意する。

## CI / Emulator

Commit `fefc9dda4eba9691363816bb264b6ea1c9e866c4`:
- `npm run check`: PASS
- Firestore Emulator: **66/66 pass / 0 fail**
  - Rules suite 59
  - setup policy 4
  - manager grant policy 3
- Run: [53096950044](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/53096950044)

CIはdemo Emulatorの結果であり、本番Firebase Rules公開や実機受入を意味しない。

## 未実施・別ゲート

- ConsoleでのRules全文置換・公開（本番公開前にrollback用の現行Rules backupは保管する）
- create-only setupの本番dry-run / 適用
- Firebase Web config / App Check / Gateway URLの設定
- Cloudflare Worker公開、Gemma実推論、AI有効化
- Pages公開、iPhone Safari / Home Screen PWA受入
- 学校・先生との確認と試用
- 初代バンマス方式、Google Sheets同期、通知自動配信、自動記憶統合、3Dアバター統合

Production Rules公開、Firestore実データ書込み、Worker deploy、AI_ENABLED=true、Pages deploy、PR mergeはいずれも行っていない。
