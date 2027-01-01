# ライメイ仕様入口（必読・唯一の参照入口）

**現行仕様の唯一の正本：RAIMEI_MASTER_SPEC.md**  
**履歴・証拠の一覧：RAIMEI_ARCHIVE_MANIFEST.md**  
**Library全目録：RAIMEI_SOURCE_INVENTORY_20270101.csv**

## 作業開始時の絶対手順
1. 最初にこのIndexを読む。
2. 次に必ずRAIMEI_MASTER_SPEC.mdを最初から読む。
3. 実装作業なら、Master §14・§16・§22に加え、現行コード、最新Work Log、branch head、CIを読む。
4. 過去の会話・Library資料・過去仕様は、Master内の出典へ戻るための歴史証拠である。新しい仕様判断を探す際の第二の正本として扱わない。
5. 過去資料とMasterが食い違う場合は、Masterが現行判断。新しいユーザー決定がある場合は、コード変更前にMasterを改訂する。
6. 仕様を更新したらMaster・Index・Archive Manifestを同じ変更で同期する。
7. 実装変更をしたらMasterの該当要件へコードパス・commit・テスト・未検証範囲を追記する。

## 現行製品の名前対応
- light / Light / ライト ＝ **ルリ / Ruri**
- oto / Oto / オト ＝ **ルイ / Rui**

安定したプログラムIDはlight/otoを維持する。旧資料・コードの名称を新しい個体名として読み替えたり、部員ごとに人格を複製する意味にしない。

## 現行判断と歴史資料の使い分け
- RAIMEI_MASTER_SPEC.md: 目的・人格・対話・リアルタイム音声・記憶・プライバシー・バンド・運営・技術制約・未決・受入条件。
- RAIMEI_WORK_LOG_CURRENT.md: 実装と検証の時系列記録。仕様の決定権は持たない。
- RAIMEI_CONTINUITY_PROTOCOL.md: 作業継続・検証・GitHub運用プロトコル。製品仕様は決めない。
- RAIMEI_SOURCE_INVENTORY_20270101.csv: Library metadata inventory。名前があることは内容を読んだ証拠ではない。
- RAIMEI_ARCHIVE_MANIFEST.md: 歴史資料・旧仕様・証拠範囲・未回収範囲。
- RAIMEI_AI_COMPLETION_PLAN_20261225.md、RAIMEI_DECISION_LEDGER_20261222.md、RAIMEI_MEMORY_TRACEABILITY_20261224.md等: 以前の判断・実装トレースを示す歴史記録。現行要件はMasterを参照する。

## 別プロジェクト（ライメイ本体に混ぜない）
- Zerochi / Trial Zero: 個人専用の独立AI試験体。
- RAIMEI WORLD: 別の仮想空間・世界/画面設計プロジェクト。
- Light Drive: 将来の物理端末・ハードウェア構想。
- アバター制作: Light/Ruri、Oto/Ruiの視覚制作。チャット・知識継承の完成をブロックしない。

## 変更時の禁止事項
- 旧資料に書かれているだけの案を、本人が採用した仕様として扱わない。
- コードやCIがあるだけで、本番稼働・実機確認・学校試用済みと書かない。
- 未決の初代バンマス、P08外部AI送信境界、会話保持期限、学校契約主体等を推測で確定しない。
- Firebase Clean Start（新規Project）を現行方針として再利用しない。2027-01-01の明示訂正により既存light-65413継続が現行。
- Firestore Rules overlay/composeを必須条件に戻さない。単一正本はfirebase/firestore.rules。
- 実装・公開・Merge・Rules本番公開・AI enable・Deploy・学校pilotを勝手に実行しない。

**現行製品の正本はMaster一つ。その他の文書は作業ログ、技術手順、または歴史資料であり、並列仕様ではない。**
