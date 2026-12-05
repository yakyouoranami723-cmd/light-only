# 検証計画（2026-12-05）

## ローカル合格
- [x] Student/admin module script syntax
- [x] Worker syntax and wrangler JSON parse
- [x] DOM reference IDs: student 33/33, admin 15/15
- [x] No freeform message/history/image/system prompt path
- [x] Fail-closed Worker default (AI_TEST_MODE=false)
- [x] 27 Worker tests pass

Worker tests cover health/CORS/origin/method, payload allowlist, body-size bound, model allowlist, Firebase JWT format/signature/expiry/issuer/audience/iat/auth_time, App Check checks, active member / suspended / missing / UID mismatch / Firestore failure, synthetic SSE response, Nightfall/Daybreak, rate-limit and model failure.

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
- [x] Final ZIP exported, re-extracted, 27 tests and static checks rerun; SHA-256 verified
- [ ] Draft PR review before any main merge
- [ ] No main merge or Pages switch without explicit decision


## 2026-12-05追補
- [x] Reject future iat and auth_time claims
- [x] Respect JWKS Cache-Control max-age
- [x] Admin UI requires explicit teacher/system_admin role
- [x] No role-less legacy bootstrap UID in trial Firestore Rules
- [x] Password-reset UI calls Firebase sendPasswordResetEmail
- [ ] Real password-reset email delivery
- [ ] Explicit migration of old admin documents to role-bearing records
- [ ] Verify all historic userKey↔UID mappings before any migration
- [ ] Verify personal/club_shared privacy gates independently of model prompts
- [ ] Test equipment incident resolution and root-cause completion as distinct statuses
- [ ] Test after-event and monthly backup + restore
- [ ] Verify read-only Sheets/list imports and no source overwrite

The 27 Worker tests remain offline simulations. They do not establish live Firebase authorization, deployed Rules, App Check enforcement, Cloudflare runtime, or actual model quality.
