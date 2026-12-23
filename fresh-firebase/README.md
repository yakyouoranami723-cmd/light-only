# Raimei Fresh Firebase Foundation

Clean Firebase project only. No legacy migration. See [README_SETUP_JA.md](./README_SETUP_JA.md).


## 既存Project向け Admin SDK provision

`light-65413` で初期System Adminと初期Teacherを用意する場合は、`README_SETUP_JA.md` の「現行プロジェクト light-65413 の初期管理者/先生 provision」を参照。新規Firebase専用の `bootstrap` / `create:club` は既存Project IDを拒否するため流用しない。新しい専用スクリプトはdry-runが既定で、既存legacy admin grantを確認し、create-only transactionで不足文書のみ作成する。現UIDを使ったdry-run/applyはまだ実施していない。
