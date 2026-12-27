# RAIMEI Coordination Board
Updated: 2026-12-27 08:34 UTC
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](RAIMEI_MULTIROOM_PROTOCOL.md)
Integration branch: `raimei/app-rebuild-2026-12-14` (head of parent PR #4)
Parent integration PR: [#4 — Draft / open / unmerged](https://github.com/yakyouoranami723-cmd/light-only/pull/4)
Team C coordination PR: [#7 — Draft / open / unmerged](https://github.com/yakyouoranami723-cmd/light-only/pull/7)

## Current objective
Reach the first real Japanese text exchange with the selected model through the smartphone PWA. Preserve authorization, owner-scoped history, duplicate-safe retry and clear errors. Prove the actual model response separately from local mocks, then perform iPhone installed-PWA acceptance. Do not let voice, avatars, advanced PDF, memory or other deferred features delay this milestone.

## Verified GitHub topology (2026-12-27 08:33 UTC)

| PR | Purpose | Head branch | Base | State |
|---|---|---|---|---|
| #4 | Parent Raimei integration PR | `raimei/app-rebuild-2026-12-14` | `main` | Draft / open / unmerged |
| #6 | Team B persona work | `work/team-b/B-001-persona` | integration branch | Draft / open / unmerged |
| #7 | Team C coordination | `work/team-c-C-001-coordination` | integration branch | Draft / open / unmerged |
| #8 | Team A A-001/A-002 checkpoint | `work/team-a/A-001-first-chat` | integration branch | Draft / open / unmerged |

- PR #4 head is `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef`; base remains `main`. PR #4 must remain Draft/open/unmerged.
- PR #6 latest fetched head is `24323158535b145da0c5f38a4db18d4f8f654f1c`. Changed paths are Team B handoff, persona map, `chat-engine.js`, its focused tests and evaluation fixture/template only.
- PR #8 latest fetched head is `a6065fccae550c9984e42cb57930c9e918a9d0c5`. It changes only `RAIMEI_HANDOFFS/TEAM_A.md`; it contains no application/configuration code.
- PR #7 is the Team C task branch. Team C only changes the board, Team C handoff and central work log.
- Other open PRs #3 (historical fresh-Firebase foundation) and #5 (isolated Avatar Egg Forge) are unrelated to A/B first-chat tasks.
- Active A/B/C work branches are separate. No changed-file overlap exists between PR #6, #7 and #8 at the inspected heads.

## Team and task status

| Task | Owner | Current status | Evidence / next action |
|---|---|---|---|
| A-001 | A | DONE | Environment/source investigation saved in PR #8 handoff. |
| A-002 | A | CHECKPOINT (remote gate blocked) | Source review is saved; no app code changed. Local/mock verification remains available. |
| B-001 | B | DONE | Requirements/implementation map committed in PR #6. |
| B-002 | B | CHECKPOINT | Prompt v1.3 + tests committed; latest Gateway CI queued. Resolve duplicate mode-parser question. |
| C-001 | C | CHECKPOINT | Ownership, branch/PR reconciliation and integration test plan saved in PR #7. |
| C-002 | C | READY | Review integrated A/B evidence and run cross-layer checks after the remaining local checkpoints. |

### Team A — A-001 / A-002
- A-001 source investigation: confirms the intended Firebase project remains existing `light-65413`; fresh-Firebase PR #3 is historical and not to be executed; selected model remains `@cf/google/gemma-4-26b-a4b-it`.
- Current PWA/Gateway source already contains the request path: persist user message → send ID token and conversation/message IDs to `POST /v1/chat` → Gateway validates membership/ownership/latest message and required bindings → model call → server saves assistant reply → PWA renders response and recovers history/retry.
- A-002 is now a **source-review CHECKPOINT**; live operation remains blocked: Firebase Web config/App Check values and Gateway URL are blank; Worker deployment and required bindings/secrets/Rate Limiter are unverified; `AI_ENABLED` is not enabled. The new UID/club membership schema is not proven compatible with legacy `light_band_members`; old band membership must not be treated automatically as active club membership.
- Those environment gates do not prevent local/mock contract checks. Team C requested that A-002 distinguish independently actionable local tests from the blocked remote model/deployment work.

### Existing Nightfall / Daybreak path — important integration finding
- The current PWA already parses Nightfall / Daybreak in `raimei-app/src/mode-commands.js`. It accepts English and Japanese standalone commands and strips the currently supported trailing punctuation.
- `raimei-app/src/app.js` intercepts those commands before `appendUserMessage()`; it refuses mode changes while an AI reply is pending, maps the result to conversation mode `oto` or `auto`, calls `updateConversationMode()`, updates the UI state and does **not** send the command to Gemma as a chat message.
- `raimei-app/src/conversations.js` persists the mode in the owner's conversation document. The checked-in compatibility Rules overlay allows owner updates only to permitted conversation fields and mode values `auto|oto`; exact private production Rules still need their own validation.
- Gateway `loadAuthorizedChatContext()` reads the persisted conversation mode and `index.js` passes it to `choosePersona()`. Existing tests separately cover PWA command parsing, allowed conversation-mode values, Firestore mode loading, and an Oto response when the persisted Gateway context mode is `oto`.
- No single end-to-end test was found that spans PWA submit handling → Firestore mode update → next Gateway inference. This is a coverage gap to consider, not evidence that the existing flow is broken.
- Team B's new `parsePersonaCommand()` is currently unused and narrower than the existing PWA parser (Japanese exact strings only; no trailing punctuation). Team C has asked Team B to remove it or document a distinct non-PWA API use case and align semantics before it is accepted. **Do not add a second Gateway write/parser path by default.**

### Team B — B-001 / B-002
- B-001 recovered the accepted persona requirements and committed `RAIMEI_PERSONA_IMPLEMENTATION_MAP.md`.
- B-002 advances the server prompt to `raimei-light-oto-v1.3`: Light/Oto roles are distinct but non-exclusive; common rules cover evidence/confidence, unavailable memory, one-question clarification, restrained proactive exploration and fatigue/topic-closure signals.
- The routing helper adds an optional `administratorOtoLock` argument, but the Gateway caller does not pass it. Team A's review found no authoritative admin-owned Oto lock in the current Admin UI/server state. The legacy `liveDayEnabled` / avatar configuration is explicitly not a chat mode switch; do not repurpose it or accept a client-provided boolean. A real admin lock requires a defined admin-owned setting, write path, Rules owner and server-side read/authorization.
- The pure command parser and its tests remain a coordination question; they are not part of the working PWA path unless a separate API-client requirement is confirmed.

## Latest CI evidence

| Scope | Latest known run | Status | Interpretation |
|---|---:|---|---|
| PR #4 App | [52069890995](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52069890995) | queued | No result |
| PR #4 Gateway | [52069891029](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52069891029) | queued | No result |
| PR #4 Rules | [52069891004](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52069891004) | queued | No result |
| PR #6 Gateway | [52081396795](https://github.com/yakyouoranami723-cmd/light-only/actions/runs/52081396795) | queued | Latest B head; no result |
| PR #8 | none | not triggered | Handoff-only change; no app code changed |

- Older PR #6 runs `52081228422` and `52081317969` completed as **cancelled**, not passed. The newest run is `52081396795`, currently queued.
- PR #4's latest App/Gateway/Rules runs are still queued. Previous cancelled runs are not pass evidence.
- Mocked Gateway tests, local Worker health smoke and source inspection are not actual Gemma inference or iPhone acceptance.
- Do not mark B-002 REVIEW/DONE or PR #4 CI-green until the current required runs complete.

## A ↔ B integration contract
- PWA request: `POST /v1/chat`; Authorization Bearer Firebase ID token; JSON `conversationId`, `clientMessageId`, `persona` (`auto|oto`).
- Gateway selected model remains `@cf/google/gemma-4-26b-a4b-it`.
- Gateway calls `generateRaimeiReply(aiBinding, history, persona, evidence)` from `raimei-gateway/src/chat-engine.js`. Team B owns the prompt/model-message builder and deterministic persona selector; Team A owns routing, auth/context and PWA connection.
- Success response fields: `text`, `persona`, `model`, `cached`, `references`; failures use `error.code` and are mapped to Japanese UI messages.
- Keep the export signature, model ID and response schema stable. Any intentional interface change must be recorded in the owning handoff before implementation.

## Next actions
1. Team B: check Gateway CI for latest PR #6 head; resolve the unused/duplicate `parsePersonaCommand()` question and update its implementation map/handoff. Keep admin-lock integration incomplete until an authoritative source exists.
2. Team A: continue local/mock validation independently of remote deployment. Verify the current PWA mode-command → stored conversation mode → next Gateway response path without adding a duplicate parser/write. Keep the remote Firebase/Cloudflare/Gemma gate separate and precisely documented.
3. Team C: refresh PR/head/CI/hand-offs at the next checkpoint, review A/B changes and changed paths, then prepare C-002 integration checks. Do not merge the task PRs until diff, CI and acceptance evidence are reviewed.
4. Remote synthetic Gemma request, production config, Worker deployment, AI activation, Rules publication, Pages publication, Firebase production writes and any merge to main remain unauthorized without explicit user approval.
5. iPhone acceptance follows the configured/authorized model path: send synthetic Japanese text, receive a real selected-model answer, refresh/reopen and verify saved history, test safe retry/error handling, and confirm Light/Oto difference on operational vs technical input.

