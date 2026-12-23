# Raimei Fresh Firebase Foundation

Clean Firebase project only. No legacy migration. See [README_SETUP_JA.md](./README_SETUP_JA.md).


## 既存Project向け Admin SDK provision

`light-65413` のRaimei管理は既存 `admin.html` の管理者ログイン（`light_admins/{uid}.enabled == true`）を使用する。先生用Authアカウント・プロフィール・membershipは不要。既存Project向けAdmin SDKスクリプトは任意の正規化のみで、管理サイト利用の前提ではない。新規Firebase専用の `bootstrap` / `create:club` は既存Project IDを拒否するため流用しない。Raimeiの実運用・部内試用・iPhone実機受入テストは一度も実施していない。
