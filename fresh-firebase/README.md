# Raimei Fresh Firebase Foundation

Clean Firebase project only. No legacy migration. See [README_SETUP_JA.md](./README_SETUP_JA.md).


## 既存Project向け Admin SDK provision

`light-65413` の初期System AdminとRaimei側の部活ルート文書を用意する場合は、`README_SETUP_JA.md` の既存Project向け手順を参照。先生用Authアカウント・プロフィール・membershipは前提にせず、作成もしない。新規Firebase専用の `bootstrap` / `create:club` は既存Project IDを拒否するため流用しない。専用スクリプトはdry-runが既定で、既存legacy admin grantを確認し、create-only transactionで不足文書のみ作成する。実UIDを使ったdry-run/applyは未実施。ライメイの実運用・部内試用・iPhone実機受入テストもまだ一度も実施していない。
