# Team A Handoff — First real text conversation
Protocol: [RAIMEI_MULTIROOM_PROTOCOL.md](../RAIMEI_MULTIROOM_PROTOCOL.md)
Board: [RAIMEI_COORDINATION_BOARD.md](../RAIMEI_COORDINATION_BOARD.md)

## Completed checkpoint — A-001
TASK: A-001
STATUS: DONE
OWNER: Team A
UPDATED_UTC: 2026-12-27T08:28:33.089Z
BRANCH: work/team-a/A-001-first-chat
BASE_SHA: f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef
CLAIM_COMMIT_SHA: 0c481e5db81056e13eb97d196d7d2b95d2054df1
EVIDENCE_COMMIT_SHA: ee543bc232bf39f4e405c196e28cb89556171b5a
FILES: RAIMEI_HANDOFFS/TEAM_A.md
RESULT: Confirmed the selected Firebase project is the existing `light-65413` (decision ledger and compatibility matrix); the fresh-project setup is historical/superseded. Selected Workers AI model remains `@cf/google/gemma-4-26b-a4b-it`. PWA Firebase Web config and Gateway URL are blank. Repository records the normal Worker as undeployed and AI disabled; Cloudflare account deployment state is not directly exposed through this GitHub connection.
TESTS: Repository/source inspection. Smoke test commit `8482f0a5f9d773d6feca63bddc892dfae52324c8`: Gateway/App/Rules PR workflow runs 52067622277 / 52067622349 / 52067622301 all `cancelled`, not passed. Latest PR #4 HEAD at A-001 start was `f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef`; App run 52069890995, Gateway run 52069891029 and Rules run 52069891004 remained `queued` at last check. No local Node run was performed.
NOT_TESTED: Live Firebase connection/read/write; actual Cloudflare deployment state; actual Gemma inference; iPhone acceptance.
NEXT: Continue A-002 source integration and record all remaining deployment/config gates.
BLOCKER: A-001 repository inspection is complete.
USER_ACTION: None to complete A-001.
DISCOVERABILITY: Draft PR #8 — https://github.com/yakyouoranami723-cmd/light-only/pull/8

## Current checkpoint — A-002
TASK: A-002
STATUS: CHECKPOINT
OWNER: Team A
UPDATED_UTC: 2026-12-27T08:28:33.089Z
BRANCH: work/team-a/A-001-first-chat
BASE_SHA: f91595796aa3b6b2fc9932dd4f3b2ceb3ac5ecef
LAST_COMMIT_BEFORE_THIS_CHECKPOINT: 257f9f47d06116e0ab5765d9186357b2a614eb32
FILES: RAIMEI_HANDOFFS/TEAM_A.md only (no application source changes in this checkpoint)
RESULT: Confirmed the existing text roundtrip source path rather than rewriting it: PWA persists a user message, sends the Firebase ID token and stable conversation/message IDs to `POST /v1/chat`, Gateway authorizes membership/ownership/latest-message and fixed model execution, persists the assistant reply, then PWA renders it locally and preserves retry identity/history. The selected model is fixed in server code. Existing network/error handling, idempotency, request lock, timing and bounded in-memory history remain in place.
TESTS: Existing tests cover PWA Gateway request shape/errors, Gateway auth/worker behavior and smoke worker loopback/one-shot/model identity checks. Gateway CI includes Node tests, syntax, Wrangler bundle dry-run and local /health with AI disabled. Team A did not rerun tests in this checkpoint. Integration App/Gateway/Rules runs 52069890995 / 52069891029 / 52069891004 remain queued at last direct check. Team B PR #6 head `ae6fd52c51618a2d54970517cd0518bd1a417edf` Gateway run 52081209019 completed `cancelled`, not passed; no successful validation is yet evidenced for its new prompt/parser commit.
NOT_TESTED: Actual Gemma response; live Firebase token/Rules/schema path; Cloudflare Worker deployment/account bindings/secrets; Pages publication; installed-iPhone request/response and refresh persistence.
NEXT: Keep the existing PWA command path. After Team B's final code head passes Gateway CI and is reviewed/integrated by Team C, recheck the stable `chat-engine.js` API. Complete the remote request path only after authorised account setup. Coordinate the missing Administrator Oto Lock document/UI/Rules ownership before implementing that separate integration.
BLOCKER: 
1. Runtime config: `raimei-app/firebase-config.js` has blank apiKey/authDomain/projectId/appId/App Check site key; `raimei-app/gateway-config.js` URL is blank. The normal Gateway is recorded undeployed and AI disabled.
2. Existing-project compatibility: current source uses `users/{uid}`, `clubs/{clubId}/members/{uid}`, `users/{uid}/conversations/{conversationId}/messages/{messageId}`; the legacy project has `light_users`, `light_band_members`, `light_brains` and other incompatible paths. No automatic membership mapping or migration is approved. The configured `light-music-club` ID and live membership documents are unverified.
3. Cloudflare Worker requirements: `AI_ENABLED=true`, `FIREBASE_PROJECT_ID`, `RAIMEI_CLUB_ID`, AI binding, `RATE_LIMITER`, service-account email/private key, `PSEUDONYMIZATION_HMAC_SECRET`, and `CHAT_REQUEST_LOCKS`. Wrangler currently declares AI and Durable Object but no account-specific Rate Limiter namespace. Account bindings/secrets/deployment are not exposed by the GitHub source.
4. Admin Oto Lock: the accepted spec requires administrator lock > user command > auto-routing, but no authoritative lock setting is currently wired. Legacy `liveDayEnabled` / `light_avatar_config/main` is the old avatar/live-day switch and is explicitly not the Raimei chat-mode setting. `system/config` is read-only in current fresh Rules; `system_admins` grants are Admin-SDK-only; new admin-site module has no Oto-lock setting. Do not reuse those or accept a client-provided `administratorOtoLock` value.
5. Provider smoke: Wrangler local inference is still a real remote Workers AI call; it consumes usage. The smoke worker one-shot claim is only per isolate and not an account-wide budget cap.
USER_ACTION: No action is needed for source-only work. Before any real model request, authorized Cloudflare account owner must verify quota/usage and explicitly approve one synthetic request. Before deployed PWA acceptance, authorized Firebase/Cloudflare owner must confirm the Web App/App Check config and the new UID/club membership schema/Rules compatibility, configure required Worker bindings/secrets and the Rate Limiter namespace, and review the Gateway endpoint. Never send secrets in chat or commit them.
NEXT_READER: Team A / Team B / Team C
DISCOVERABILITY: Draft PR #8 — https://github.com/yakyouoranami723-cmd/light-only/pull/8

## Nightfall / Daybreak source verification
- Current PWA module `raimei-app/src/mode-commands.js` recognizes standalone `Nightfall` / `ナイトフォール` → `oto`, and `Daybreak` / `デイブレイク` → `automatic`, including the currently accepted trailing punctuation.
- In `raimei-app/src/app.js`, the message form intercepts these commands before appending a chat message; maps them to persisted conversation mode `oto` / `auto`; calls `updateConversationMode()`; updates in-memory `operationalOverride`; clears the input; and returns without a Gateway inference call. This is intentional command handling, not a lost message.
- `raimei-app/src/conversations.js` writes `mode` and `updatedAt` under the authenticated user's conversation document. Current fresh Rules permit owner updates only to approved conversation fields and allow only `auto|oto` modes. Rules Emulator tests reject unsupported modes. This is source/synthetic Rules evidence, not verification against the exact private deployed Rules.
- Gateway `loadAuthorizedChatContext()` reads the stored conversation `mode`; Gateway `index.js` passes `context.conversationMode` into `choosePersona(body.persona || "auto", context.conversationMode, latestText)`. Hence subsequent normal turns already observe the persisted Oto/auto mode.
- Team B PR #6 adds another pure `parsePersonaCommand()` helper to `chat-engine.js`; current `index.js` does not call it. Its accepted command spellings are narrower than the existing PWA parser. Team A left a review comment on PR #6 explaining the existing path and requested clarification before adding a second write/parser path.
- Admin Oto lock still has no verified source. Current old Admin `liveDayEnabled` flag is only a legacy avatar/live-day switch, not the accepted chat-mode override. Team A recorded this on PR #7 for Team C coordination as well as PR #6 for Team B.
