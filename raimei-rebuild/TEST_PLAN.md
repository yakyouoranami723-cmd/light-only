# 検証計画（2026-12-05）

## ローカル合格
- [x] Student/admin module script syntax
- [x] Worker syntax and wrangler JSON parse
- [x] DOM reference IDs: student 32/32, admin 15/15
- [x] No freeform message/history/image/system prompt path
- [x] Fail-closed Worker default (AI_TEST_MODE=false)
- [x] 25 Worker tests pass

Worker tests cover health/CORS/origin/method, payload allowlist, body-size bound, model allowlist, Firebase JWT format/signature/expiry/issuer/audience, App Check checks, active member / suspended / missing / UID mismatch / Firestore failure, synthetic SSE response, Nightfall/Daybreak, rate-limit and model failure.

These tests are offline simulations. They do not contact Firebase or Cloudflare.

## Firebase実機（未実施）
- [ ] Auth login and account registration
- [ ] Profile / pending registration writes
- [ ] Admin approval atomic batch
- [ ] Membership self-read and suspended/ended denial
- [ ] Current Rules inspection and Emulator tests
- [ ] App Check enforcement and token transmission

## Worker / AI実機（未実施・責任者確認が前提）
- [ ] Eligible adult/school administrator reviews provider terms, age, school use and data handling
- [ ] Keep AI_TEST_MODE=false until approved
- [ ] Verify actual Pages Origin and App Check state
- [ ] Real Worker deploy and health test
- [ ] Synthetic-only Gemma 4 vs GLM-4.7-Flash run
- [ ] Record first meaningful token, total latency, error count and Neurons

## Devices and UI (未実施)
- [ ] iPhone Safari / Home Screen / Chromebook rendering
- [ ] Responsive layout, Safe Area, no horizontal overflow
- [ ] Light blue+white and Oto black+purple
- [ ] Auth/approval/chat panel visibility and disabled-state behavior

## Release gates
- [ ] Preserve old UI and audit all old userKey↔UID mappings
- [ ] Validate privacy A boundaries across UI, Rules and Worker
- [ ] Backup/restore and account lifecycle
- [ ] Draft PR review before any main merge
- [ ] No main merge or Pages switch without explicit decision
