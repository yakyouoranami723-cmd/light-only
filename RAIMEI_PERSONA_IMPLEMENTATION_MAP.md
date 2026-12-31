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
| Distinct but non-exclusive roles | Friendly overall companion; broad daily, learning, planning, information and club-operation support | Calm technical/practical analyst; PA, audio, lighting, equipment, live production and troubleshooting | Implemented in the server-owned v1.6 persona rules |
| Response priorities | Prioritize fast, friendly, sufficient answers; deepen memory/context only when useful, without bending facts | Prioritize available memory/source verification and accuracy over speed; prefer supplied manufacturer manuals/specifications for equipment-specific claims | Added to the v1.6 prompt with focused regression coverage |
| Preferred answer structure | Organize context, assumptions, options and next action; explain at an accessible depth | For technical issues, organize symptoms, conditions, candidate causes, safe checks, response and result; avoid unnecessary headings for simple answers | Implemented in v1.6 prompt |
| Proactive dialogue and exploration | Explore useful links in the available conversation/evidence; deepen relevant human, event, preparation or knowledge context without inventing inaccessible memories | Explore missing technical conditions and competing causes; request data only when it changes the diagnosis | Implemented as restrained model guidance in v1.6; no autonomous follow-up model call |
| Clarification | Ask only when a missing fact materially changes the answer; normally ask one focused question | Ask for the most diagnostic missing condition; normally one question | Implemented as shared v1.6 prompt guidance |
| One-question limit | Ask at most one question per response; if clarification is needed, do not append a second proactive question | Same; diagnostic clarification takes priority over proactive exploration | Added to v1.6 with a dedicated prompt regression test |
| Fatigue and closure | Suppress spontaneous questions and topic expansion when the user is tired, low-energy, asks for brevity, or closes the topic | Same; be brief and do not prolong the exchange | Implemented as shared v1.6 prompt guidance, not a deterministic signal detector |
| Accuracy and correction | Do not automatically agree, over-empathize or offer unsupported reassurance; correct errors | Do not overstate diagnosis; separate observations, hypotheses and unknowns | Shared rules retained and strengthened in v1.6 |
| Source and confidence treatment | Distinguish user statement, supplied/retrieved source, general knowledge and model inference; do not invent references | Same; prioritize source-backed technical claims and identify missing model/manual details | Implemented as shared v1.6 prompt guidance; source access itself is a separate dependency |

Important prompt boundary: model-level instructions guide response quality but cannot guarantee that the model will always infer fatigue or conversational intent correctly. The prompt is not evidence that proactive exploration or human-quality answers have passed live model evaluation.

### 2.2 Deterministic program behavior

| Requirement | Current implementation/evidence | Gap / owner |
|---|---|---|---|
| Automatic Light/Oto routing | `choosePersona()` uses a bounded keyword heuristic; scheduling, staff/duty assignment, inventory and item-level equipment lending/returns (including natural Japanese inflections such as 貸し出したい / 借りたい) take priority for Light over isolated PA/DMX/device nouns; technical device setting, connection, operation, adjustment, inspection and installation-method questions route to Oto; explicit role division, management tables, inventory, lending, returns and audio-equipment storage-location management route to Light. Technical fault diagnosis and equipment-specific explanation route to Oto. | Expanded operational intent coverage and canonical fixtures for microphone/cable lending, DMX checks assigned to staff, DMX address conflict, speaker no-output, a live-stage no-audio failure, generic device setting/fault/connection/inspection, amplifier no-operation, management-table vs technical-setting distinction, generic mixer-management, natural-form microphone lending, one-sided reports, unsupported relationship inference, low-energy closure and source correction. Still a deterministic heuristic, not semantic or learned routing.
| Explicit Oto mode | The Gateway passes the server-selected request persona and persisted conversation mode to `choosePersona()`. `requestedPersona === "oto"` or `conversationMode === "oto"` forces Oto. | Existing behavior retained. User-facing manual Light/Oto toggle buttons are not added by Team B.
| Nightfall / Daybreak | The existing PWA parser in `raimei-app/src/mode-commands.js` recognizes the accepted standalone command forms; `app.js` persists the resulting `auto|oto` conversation mode, and Gateway context loading passes that mode to `choosePersona()`. | Already handled by the PWA/Gateway integration path. Team B must not add a duplicate parser or a second persistence path.
| Administrator Oto lock | No authoritative administrator-owned Oto-lock setting or validated server-side read path was found in the inspected integration branch. | Deferred. It requires an agreed setting owner/schema, Admin UI write path and server-side authorization. Do not infer it from the legacy avatar/live-day switch or a client field.
| Oto invocation word/password | Specification says this is below explicit commands and above auto-routing. | No additional invocation word/password was confirmed beyond Nightfall/Daybreak; do not invent one.
| User fatigue / topic-close detection | Prompt instructs the model to suppress spontaneous questions in such cases. | No deterministic detector or persisted cooldown exists in the current Team B files. The historical ~90-second value is explicitly not a final fixed requirement.

Mode-command state is already owned by the PWA/conversation flow: the command is intercepted client-side, the conversation's `mode` is persisted as `oto|auto`, and the Gateway loads that mode before persona selection. Team B does not add another parser or write path. The administrator Oto lock remains a separate future requirement until an authoritative admin-owned setting and secure read path are approved.

### 2.3 Memory, retrieval and data integration

| Requirement | Data dependency | Current verified boundary |
|---|---|---|---|
| Connect relevant people, events, club activity and prior decisions | Authorized conversation history, structured club/band records and/or personal memory retrieval with source scope | The prompt can use only the history and evidence passed to it. It must not claim to remember unavailable material.
| Use source confidence and validity | Source type/identifier, author, certainty, current/historical validity, timestamps and source text/reference | Current prompt v1.6 directs the model to distinguish these fields. Retrieval/evidence formatter provides bounded club evidence when enabled.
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

- `raimei-gateway/src/chat-engine.js`: strengthened the server-owned Light/Oto rules; clarified that domain scope is a preference, not an exclusive capability boundary; added restrained exploration, one-question clarification, fatigue/closure handling, source-confidence and unavailable-memory boundaries, Light speed-first / Oto accuracy-first priorities, established first-person voices (Light「あたし」 / Oto「私」), Oto primary-source preference, and common anti-speculation/person-relationship rules; prompt version is `raimei-light-oto-v1.6`. The existing `choosePersona()` API and current mode-routing behavior are retained. Shared v1.6 rules also prohibit one-sided judgments of third parties, unsupported inferences about intimate relationships, and treating AI conclusions as absolute.
- `raimei-gateway/tests/chat-engine.test.mjs`: added checks for role distinction, non-exclusive answering, proactive-question restraint, fatigue/closure handling, source-confidence rules, Light/Oto response priorities, Oto primary-source preference, shared anti-speculation rules, and the four mixed operational/technical routing fixtures and four accepted-spec conversation/factuality fixtures.
- `raimei-gateway/tests/fixtures/chat-evaluation-cases.mjs`, `raimei-gateway/tests/chat-evaluation-cli.test.mjs`, and `raimei-gateway/evaluation/chat-evaluation-run-template.json`: expanded the canonical Japanese synthetic corpus from 16 to 39 cases and updated report completeness assertions. Prompt-version pins remain v1.6.
- `raimei-gateway/CHAT_EVALUATION_RUBRIC_20261225.md` and `raimei-gateway/README.md`: synchronized the evaluation guidance, 39-case corpus description and current v1.6 prompt reference so local docs do not advertise the stale 16-case / v1.2 state.
- Existing model ID, request shape, inference limits, routing precedence, prompt-injection handling, privacy rules, hazardous-equipment guard, evidence packaging and response parsing were not intentionally changed.

## 4. Validation limits and acceptance

- Unit tests and syntax checks must pass in CI before marking the code slice REVIEW.
- Passing mocked/unit tests validates prompt assembly and deterministic routing only. It does not prove the actual Gemma model follows these instructions.
- Actual Gemma response quality requires an authorized synthetic-only run and human scoring with the exact model ID, prompt version, commit, repeat index and retrieval state. No such run was performed by this Team B task.
- Nightfall/Daybreak are already handled by the existing PWA command and conversation-mode persistence path; Team B does not duplicate it. An administrator Oto lock remains unimplemented and must not be inferred from unrelated flags or client input.
- No Worker deployment, AI enablement, Firebase production writes, Rules publication, Pages publication, PR #4 modification or merge is authorized by this task.