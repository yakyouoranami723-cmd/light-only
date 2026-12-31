# ライメイ Firebase 方針 — 作業停止・旧手順の失効

更新日: 2027-01-01  
対象: `raimei/app-rebuild-2026-12-14` / Draft PR #4

> **STOP: このブランチに残っている Clean Start 手順は、本人の最新決定と矛盾するため実行禁止。新しいFirebaseプロジェクトを作成しない。**

## 現在有効な決定

- 既存Firebase project `light-65413` を維持する。
- Firebase Spark無料枠を維持し、カード登録・Blaze必須化を避ける。
- 既存データと既存Rulesを削除・上書き・移行しない。
- 既存Rules全文と新branchのschema/rulesの互換性をread-onlyで照合するまで、Firebase設定入力・Rules公開・Bootstrap・実データ接続を行わない。
- 旧Auth/旧データ互換を再び有効化するか、どの部分を安全に併存させるかは、実Rulesと既存コードを照合してから決める。旧合言葉をFirestore path/field/logへ出さない。旧band membershipをactive club membershipへ読み替えない。
- Cloudflare Worker/Gemmaの実接続、Pages公開、PR mergeは引き続き別の明示的な受入段階まで行わない。

## 失効した資料

`fresh-firebase/README_SETUP_JA.md` と `fresh-firebase/firestore.rules`、`fresh-firebase/schema/manifest.json`、Bootstrap scripts は、新規空DB向けの資料であり、`light-65413` に適用できると確認されていない。これらを現行セットアップ手順・Rules・スキーマ正本として扱わない。

## 現在確認できている不一致

- `raimei-app/firebase-config.js` は新規Firebase向けの空設定。
- Appの旧Auth/旧管理者互換コードは直近のClean Start変更で削除されたと、作業ログに記録されている。
- 新Rulesは新規DB専用で、既存 `light-65413` のRules全文に対するEmulator検証は未完了。
- 直近CIのPASSはApp/Gateway/Fresh Rulesの合成・Emulator・ローカル検証であり、既存Firebase接続のPASSではない。

## 再開条件と次の作業

1. PR #4の現HEADと変更履歴を固定する。
2. 既存mainの旧コレクション、Auth方式、現行Rules原文、現branchの新機能pathをread-onlyで比較する。
3. 既存Rulesを保持するadditive overlayを作り、**ユーザー提供の正確なRules原文**を使うEmulator試験を通す。
4. 旧Auth UIDを維持する経路、profile作成、club membershipの明示承認根拠を別々に検証する。
5. その後に限り、Firebase Web configとGateway URLの隔離設定・接続試験へ進む。

## 禁止事項

新規Firebase作成、既存Rules置換、既存データ移行/削除、Production write、Worker deploy、AI有効化、Pages deploy、PR mergeは行わない。認証情報・ID token・API key・秘密鍵をチャットへ貼らない。

このファイルは方針衝突を防ぐための停止案内であり、Firebase接続や実機動作を検証した証拠ではない。
