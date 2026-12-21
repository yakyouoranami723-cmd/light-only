# Firebase現行Security Rules取得手順（作業引き継ぎ用）

## この手順が必要な理由
既存Firebase projectは `light-65413` を維持する。GitHubの旧mainと新branchには、現在Firebase Consoleで公開されているFirestore Security Rulesの全文が含まれていない。新branchの `fresh-firebase/firestore.rules` は別スキーマ用の提案Rulesであり、既存projectへそのまま適用すると旧 `light_*` collectionsを壊す可能性がある。

実Rulesを確認しないまま、Rulesの置き換え・追記・接続試験・デプロイはしない。

## ユーザー側で必要になる操作
1. Firebase Consoleで既存project `light-65413` を開く。
2. Firestore Database → Rules を開く。
3. 現在公開中のRules本文を、先頭の `rules_version = '2';` から最後の閉じ括弧まで全てコピーする。
4. この会話へテキストとして貼る。スクリーンショットではなく、可能ならコードブロック内の全文にする。
5. Rulesを貼り付けた後、Firebase Console上では保存・公開・変更を一切行わず、そのままにする。

## 共有しないもの
- Firebase service account JSON、秘密鍵、アクセストークン、ログインパスワード。
- 実ユーザーのFirestore document内容、部員名簿、会話、記憶、メールアドレス。
- APIキーやプロジェクト秘密情報は、この手順では不要。Rules本文だけでよい。

Firestore Rules本文は、ルール統合の差分確認に必要な構成情報であり、実ユーザーデータや認証情報を含める必要はない。万一Rules本文に秘密値が直接書かれている場合は、その値を伏せて知らせる。

## Rules取得後に行うこと（こちら側）
1. 現行Rulesとbranchの各collection pathを照合する。
2. legacy `light_*` の既存ルールを残したまま、新しい `users/{uid}`、`clubs/{clubId}`、`bands`、conversation、personal memory等に必要なルールを最小差分で設計する。
3. self-owner / active club member / active band member / club manager / system adminの正負両方のテストを追加する。
4. emulatorで全Rulesを一体として検証する。現行ルールを消す置換案にはしない。
5. 既存projectへの接続またはデプロイは、差分・テスト・ロールバック手順が明確になってから別途判断する。自動デプロイしない。

## 現在の状態
- 新branch: `raimei/app-rebuild-2026-12-14`
- Draft PR: #4（マージしない）
- 既存project: `light-65413`
- Firebase Web config: 空のまま
- Worker Gateway: 未デプロイ、AI disabled
- 実Firestore接続・実Rules検証・iPhone実機試験: 未実施
- この手順書はGitHubに置くが、現行Rules本文そのものは公開repoへcommitしない。
