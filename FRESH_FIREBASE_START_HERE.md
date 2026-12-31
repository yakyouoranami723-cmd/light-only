# ライメイ Clean Start — 開始点

最終更新: 2027-01-01  
対象: `yakyouoranami723-cmd/light-only` / `raimei/app-rebuild-2026-12-14`  
Draft PR #4は未マージのまま。

## 結論

ライメイは**新しい空のFirebaseプロジェクト**で開始する。旧 `light-65413` のアカウント・プロフィール・会話・記憶・画像・アバター・バンド・部史・バックアップは一切移行しない。旧Firebaseプロジェクトそのものは変更も削除もしない。

旧ログイン・旧データ閲覧・旧バックアップ復元・旧Rules互換レイヤーも現行構成から外している。

## 最初に開くファイル

1. [日本語セットアップ手順](fresh-firebase/README_SETUP_JA.md)
2. [Firestore Rules全文](fresh-firebase/firestore.rules)
3. [新DBのスキーマ台帳](fresh-firebase/schema/manifest.json)
4. [作業正本](RAIMEI_WORK_LOG_CURRENT.md)

## 今回の主な変更

- アプリ認証は新Firebase Auth UIDに統一。旧userKey/合言葉ログインを削除。
- 管理サイトから旧Light OSパネル、旧データ検索、旧バックアップ・復元を削除。
- 管理サイトは新しいFirebase設定を参照し、System Adminまたは新DBの有効な部活管理者ロールで認証。
- アバター保存先を新規DB専用の `raimei_avatar_config` / `raimei_avatar_files` に統一。
- 初代System Adminを先生に自動昇格させない。先生のAuth UIDを確認後、Admin SDK専用スクリプトで新DBの管理membershipだけを付与する。
- バンド結成期間は先生が手動で開閉。初期値は受付停止、1年生前期・1年生後期・2年生以降を選択。進級による自動再編なし。
- 初代バンマス投票コレクションを採用せず、方針確定まで加入承認を止める。
- PDF原本・抽出テキストはFirestoreへ移さない。
- AIはGemma 4 26B A4B ITを指定済みだが、Gatewayはfail-closedで未有効化。

## 未実施

新Firebase作成、Web設定入力、Rules公開、Bootstrap、部活作成、Workerデプロイ、AI有効化、Pages公開、iPhone実機テストは未実施。実運用開始とは扱わない。

詳細は日本語セットアップ手順と作業正本を参照。
