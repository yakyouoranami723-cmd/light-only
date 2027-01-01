> **履歴資料・現行仕様の正本ではない**
> この文書は当時の作業・担当・進捗の証拠です。現行の製品要件は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` を唯一の正本として参照してください。ここに残る古い要求・状態・見通しを現行判断へ持ち込まないでください。

---

# Team B Handoff — Light/Oto identity and script
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](../RAIMEI_MULTIROOM_PROTOCOL.md)
Board: [RAIMEI_COORDINATION_BOARD.md](../RAIMEI_COORDINATION_BOARD.md)

TASK: B-001
STATUS: READY
OWNER: Team B
UPDATED_UTC: 2026-12-27T06:37:17.877Z
BRANCH: not yet claimed
BASE_SHA: 16c6e819118ae8b41223b234d1eeba1c7b206343 (initial baseline only; re-fetch before work)
COMMIT_SHA: none
FILES: raimei-gateway/src/chat-engine.js; raimei-gateway/tests/chat-engine.test.mjs; optional RAIMEI_PERSONA_IMPLEMENTATION_MAP.md
RESULT: No implementation changes have been made by this handoff.
TESTS: none by this handoff
NOT_TESTED: actual Gemma output / integrated Gateway / iPhone
NEXT: Read the current integrated specification and later decisions; create a traceable requirement-to-implementation map for the first-chat persona slice.
BLOCKER: none recorded yet
USER_ACTION: none recorded yet

## Required source material
- Project_Raimei_Integrated_Spec_v3.0_2026-11-11.md
- Latest dated LightOS_mightyX handoff and history ledger
- Current PR #4 branch version of raimei-gateway/src/chat-engine.js
- RAIMEI_AI_COMPLETION_PLAN_20261225.md

## Work notes
- Separate persona prompt instructions from deterministic routing/program logic, memory retrieval, external search, and later capabilities.
- Do not invent exact voice/tone details where the latest source is ambiguous.
- Keep the initial persona implementation bounded to first-chat quality; do not expand the model evaluation framework.
- Do not edit Team A's config or PWA/Gateway connection files.
