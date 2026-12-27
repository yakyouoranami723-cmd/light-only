# Raimei Persona Implementation Map

Updated: 2026-12-27
Owner: Team B
Tasks: B-001 / B-002
Implementation branch: `work/team-b/B-001-persona`
Base integration branch: `raimei/app-rebuild-2026-12-14`

## 1. Source authority and evidence

Apply this order when resolving persona requirements:

1. The user's latest explicit decisions and this task's current instructions.
2. Current code, tests and the current integration branch.
3. `RAIMEI_MULTIROOM_PROTOCOL.md`, `RAIMEI_COORDINATION_BOARD.md` and current team handoffs.
4. `RAIMEI_AI_COMPLETION_PLAN_20261225.md` and `RAIMEI_AI_CHAT_STATUS_20261225.md`.
5. `Project_Raimei_Integrated_Spec_v3.0_2026-11-11.md` and historical LightOS handoffs, where later decisions do not supersede them.

Evidence note: the v3.0 integrated specification was not found at the root of the current GitHub branch. The exact named copy was retrieved from the user's Library and its persona sections (4.1–4.5) and memory sections (6.1–6.10) were inspected. This map does not treat older prototype behavior as an accepted current requirement.

## 2. Requirement classification

### 2.1 Prompt-level behavior

| Requirement | Light | Oto | Current status after this checkpoint |
|---|---|---|---|
| Distinct but non-exclusive roles | Friendly overall companion; broad daily, learning, planning, information and club-operation support | Calm technical/practical analyst; PA, audio, lighting, equipment, live production and troubleshooting | Implemented in the server-owned v1.3 persona rules |
| Preferred answer structure | Organize context, assumptions, options and next action; explain at an accessible depth | For technical issues, organize symptoms, conditions, candidate causes, safe checks, response and result; avoid unnecessary headings for simple answers | Implemented in v1.3 prompt |
| Proactive dialogue and exploration | Explore useful links in the available conversation/evidence; deepen relevant human, event, preparation or knowledge context without inventing inaccessible memories | Explore missing technical conditions and competing causes; request data only when it changes the diagnosis | Implemented as restrained model guidance in v1.3; no autonomous follow-up model call |
| Clarification | Ask only when a missing fact materially changes the answer; normally ask one focused question | Ask for the most diagnostic missing condition; normally one question | Implemented as shared v1.3 prompt guidance |
| Fatigue and closure | Suppress spontaneous questions and topic expansion when the user is tired, low-energy, asks for brevity, or closes the topic | Same; be brief and do not prolong the exchange | Implemented as shared v1.3 prompt guidance, not a deterministic signal detector |
| Accuracy and correction | Do not automatically agree, over-empathize or offer unsupported reassurance; correct errors | Do not overstate diagnosis; separate observations, hypotheses and unknowns | Shared rules retained and strengthened in v1.3 |
| Source and confidence treatment | Distinguish user statement, supplied/retrieved source, general knowledge and model inference; do not invent references | Same; prioritize source-backed technical claims and identify missing model/manual details | Implemented as shared v1.3 prompt guidance; source access itself is a separate dependency |

Important prompt boundary: model-level instructions guide response quality but cannot guarantee that the model will always infer fatigue or conversational intent correctly. The prompt is not evidence that proactive exploration or human-quality answers have passed live model evaluation.

### 2.2 Deterministic program behavior

| Requirement | Current implementation/evidence | Gap / owner |
|---|---|---|---|
| Automatic Light/Oto routing | `choosePersona()` uses a bounded keyword heuristic; clear duty-roster, schedule, shift and inventory requests take priority for Light over isolated PA/DMX terms. Technical PA/audio/equipment/lighting topics route to Oto. | Existing behavior retained. It is not semantic or learned routing; mixed/ambiguous cases require additional fixtures and later human review.
| Explicit Oto mode | The Gateway passes the server-selected request persona and persisted conversation mode to `choosePersona()`. `requestedPersona === "oto"` or `conversationMode === "oto"` forces Oto. | Existing behavior retained. User-facing manual Light/Oto toggle buttons are not added by Team B.
| Nightfall / Daybreak | `parsePersonaCommand()` now recognizes only an exact standalone `ナイトフォール` or `デイブレイク` message and returns `oto` or `auto`. It is pure and does not persist state. | Gateway integration must call the parser and persist the returned user-level mode in the conversation flow. The current inspected `index.js` still does not parse or write these commands. Team B does not edit this Team A-owned integration file.
| Administrator Oto lock | `choosePersona()` now accepts `{ administratorOtoLock: true }` as a fourth argument and immediately selects Oto before evaluating user-level mode or topic routing. | The current Gateway caller does not pass this option. Team A / integration owner must identify the authoritative administrator setting and supply this option only from a server-validated source, never from an untrusted client body.
| Oto invocation word/password | Specification says this is below explicit commands and above auto-routing. | No additional invocation word/password was confirmed beyond Nightfall/Daybreak; do not invent one.
| User fatigue / topic-close detection | Prompt instructs the model to suppress spontaneous questions in such cases. | No deterministic detector or persisted cooldown exists in the current Team B files. The historical ~90-second value is explicitly not a final fixed requirement.

Precedence contract to preserve when Gateway integration is added:

1. Authoritative administrator Oto lock.
2. Exact explicit command: Nightfall forces Oto; Daybreak clears the user-level forced mode and returns to auto. An administrator lock still wins over Daybreak.
3. A separately confirmed Oto invocation word/password, if one is later specified.
4. Automatic content/context routing.

Do not treat `Daybreak` as a command to force Light. It means return to auto. Do not implement command state as a one-turn-only override and describe it as persisted. Command parsing and durable state changes must be implemented in the request/conversation ownership path by its owner.

### 2.3 Memory, retrieval and data integration

| Requirement | Data dependency | Current verified boundary |
|---|---|---|---|
| Connect relevant people, events, club activity and prior decisions | Authorized conversation history, structured club/band records and/or personal memory retrieval with source scope | The prompt can use only the history and evidence passed to it. It must not claim to remember unavailable material.
| Use source confidence and validity | Source type/identifier, author, certainty, current/historical validity, timestamps and source text/reference | Current prompt v1.3 directs the model to distinguish these fields. Retrieval/evidence formatter provides bounded club evidence when enabled.
| Prefer manufacturer manuals/specifications for technical claims | Official documentation retrieval, stable references or user-supplied manuals | Not performed by `chat-engine.js`. Any future search path must respect budget/free-tier conditions, secrets and privacy; do not claim a live lookup unless returned evidence exists.
| Personal, band and club knowledge | Independent scope/authorization, source retrieval and suppression rules | Completion plan reports only club-common lexical retrieval wired in Gateway, opt-in and currently OFF. Personal and band memory retrieval is not connected to the current live Gateway path.
| Avoid stale or conflicting records | Preserve separate records with timestamps, certainty and current/historical validity | Existing prompt/evidence behavior already instructs the model to distinguish timeframes and conflicts; preserve it.
| Remember corrections or Light's experience | Dedicated storage schema, provenance, scope and explicit retention/suppression behavior | Not part of B-002. No automatic memory writes or self-modifying rules are introduced.

### 2.4 Later features — deliberately deferred

- Automatic memory candidate extraction, save/update/forget, suppression and restore lifecycle; personal and band memory retrieval.
- Light's durable experience/PDCA store and learning from outcomes across conversations.
- Autonomous proactive check-ins, scheduled follow-ups, background dialogue, or an extra inference on every turn. No fixed 90-second cooldown is accepted by the current spec.
- Automatic external web search / manufacturer manual search. It requires a separately designed, bounded, privacy-aware and affordable retrieval interface.
- Relationship graph traversal, photo/PDF extraction, archive-wide search and broad timeline exploration.
- Voice, live audio, avatars/VRM/GLB and other presentation layers. They must not block or control text persona selection.
- Broad classifier/model evaluation or a learned semantic router. The immediate scope remains a small deterministic route suite plus human review of actual model responses when an authorized run exists.

## 3. B-002 implementation in this branch

- `raimei-gateway/src/chat-engine.js`: strengthened the server-owned Light/Oto rules; clarified that domain scope is a preference, not an exclusive capability boundary; added restrained exploration, one-question clarification, fatigue/closure handling, source-confidence and unavailable-memory boundaries; prompt version is `raimei-light-oto-v1.3`. Added pure `parsePersonaCommand()` and server-validated `{ administratorOtoLock: true }` precedence to `choosePersona()`.
- `raimei-gateway/tests/chat-engine.test.mjs`: added checks for role distinction, non-exclusive answering, proactive-question restraint, fatigue/closure handling, source-confidence rules, exact Nightfall/Daybreak parsing, Daybreak auto-reset behavior, and administrator-lock precedence.
- `raimei-gateway/tests/chat-evaluation.test.mjs`, `raimei-gateway/tests/chat-evaluation-cli.test.mjs`, and `raimei-gateway/evaluation/chat-evaluation-run-template.json`: updated pinned prompt-version expectations to v1.3 so evaluation reports remain traceable to the exact prompt.
- Existing model ID, request shape, inference limits, routing precedence, prompt-injection handling, privacy rules, hazardous-equipment guard, evidence packaging and response parsing were not intentionally changed.

## 4. Validation limits and acceptance

- Unit tests and syntax checks must pass in CI before marking the code slice REVIEW.
- Passing mocked/unit tests validates prompt assembly and deterministic routing only. It does not prove the actual Gemma model follows these instructions.
- Actual Gemma response quality requires an authorized synthetic-only run and human scoring with the exact model ID, prompt version, commit, repeat index and retrieval state. No such run was performed by this Team B task.
- Integrated Nightfall/Daybreak persistence and administrator lock remain incomplete until the owning Gateway/conversation integration path implements and tests the precedence contract above.
- No Worker deployment, AI enablement, Firebase production writes, Rules publication, Pages publication, PR #4 modification or merge is authorized by this task.