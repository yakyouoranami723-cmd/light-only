> **履歴資料・現行仕様の正本ではない**
> この文書は当時の作業・担当・進捗の証拠です。現行の製品要件は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` を唯一の正本として参照してください。ここに残る古い要求・状態・見通しを現行判断へ持ち込まないでください。

---

# Team C Handoff — Integration and coordination

Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](../RAIMEI_MULTIROOM_PROTOCOL.md)  
Board: [RAIMEI_COORDINATION_BOARD.md](../RAIMEI_COORDINATION_BOARD.md)

TASK: C-004  
STATUS: CHECKPOINT  
OWNER: Team C  
UPDATED_UTC: 2027-01-01T08:06:00Z  
BRANCH: raimei/app-rebuild-2026-12-14  
BASE_SHA: ec502a3b39e4c22364d61ee392bb828d5e6d10d8  
COMMIT_SHA: ad3433e6d7654d4655ccf9c799a9d7c3a8213f3f  
FILES: firebase/**; .github/workflows/verify-firestore-rules.yml; firebase/schema/manifest.json; firebase/tests/firestore.rules.test.mjs; RAIMEI_MORNING_CHECKPOINT_20270101.md; RAIMEI_WORK_LOG_CURRENT.md; RAIMEI_COORDINATION_BOARD.md  
RESULT: Rebuilt Firestore Rules as a single full-replacement source, consolidated the Firebase folder, hardened role/membership/formation boundaries, and verified App/Gateway/Rules CI. No live project writes/deploys were performed.  
TESTS: App — 182/182 (run 53110672968); Gateway — 167/167 (run 53110672949); Firestore Rules Emulator — 65/65 (run 53110672997).  
NOT_TESTED: live Firebase / Rules publication / live Worker / real Gemma / iPhone acceptance / school pilot.  
NEXT: Coordinate Team A's existing Web App config/Gateway URL setup; confirm an existing enabled System Admin identity can run the dry-run setup procedure.  
BLOCKER: live configuration and authorized provider setup are still outstanding.  
USER_ACTION: none for source/CI work; eventual Console backup/replacement and iPhone acceptance are user-owned.  
NEXT_READER: Team C

## C-004 implementation notes

- Current Rules source is `firebase/firestore.rules`; it is a full standalone source, not an overlay.
- Legacy `light_admins/{uid}` is self-get only; only explicit legacy teacher gets club manager access, and only for `light-music-club`. Explicit legacy developer/system_admin remains System Admin. Missing role is rejected.
- Club membership writes are atomic with a pending join request; client-created member role is restricted to `member`. Privileged roles are trusted Admin SDK only.
- Band formation and join approvals require atomic result creation and server timestamps; band joins remain blocked until a master is elected.
- The previous `fresh-firebase/` and `existing-project-rules/` folders are removed. Historical dated log entries may still mention those paths as historical context; they are not current source paths.
- Existing Firestore documents/Auth users were neither migrated nor deleted. Replacing Rules will change their Client access, especially old `light_*` collections.
- C-004 is source/Emulator complete only. It is not live Rules publication or end-to-end deployment acceptance.

## C-001 integration coordination

Keep PR #4 Draft/open/unmerged. The first production milestone remains the first real Japanese text response from the selected Gemma model rendered in the iPhone PWA. Do not confuse source-level tests, local worker smoke, deployed inference, and real-device acceptance.
