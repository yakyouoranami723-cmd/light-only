> **歴史的な設計・進捗・評価資料 — 現行仕様はMasterが唯一の正本**
> 本文は当時の作業、旧機能、評価方法の証拠として保持します。採用済みの現行製品要件は `RAIMEI_SPEC_INDEX.md` → `RAIMEI_MASTER_SPEC.md` を参照してください。古い画面案・旧人格・旧音声実装・未確認の評価基準を現行実装と取り違えないでください。

---

# Raimei — existing Admin avatar integration contract
Updated: 2026-12-25

## Goal

The text chat is completed independently of avatar artwork. When the Light/Oto designs are ready in the separate workroom, reuse the existing Admin site's VRM/GLB upload feature rather than creating a duplicate upload system or a new avatar collection.

## Existing Admin feature (already in the repository)

The current `admin.html` already provides:
- Light and Oto VRM/GLB uploads through the existing System Admin screen.
- Per-role storage at `light_avatar_files/{light|oto}`.
- Chunked file storage under `light_avatar_files/{role}/chunks/{chunkId}`.
- Metadata fields `role`, `name`, `extension`, `mimeType`, `size`, `chunkCount`, `enabled`, `updatedAt`, `updatedBy`.
- A shared legacy config document `light_avatar_config/main` containing `betaEnabled`, `liveDayEnabled`, `updatedAt` and `updatedBy`.
- Maximum file size 15 MB, base64 chunks of 700,000 characters, VRM and GLB formats.

The existing Admin uploader creates chunks and then writes one metadata document. Replacing an asset deletes the old chunks and file metadata before uploading the replacement.

**Important distinction:** the Admin's `avatarBetaEnabled` toggle is for the old student site at the root `index.html`. That old mode replaces the old site's chat with a full-screen avatar experience. It does not turn the new Raimei PWA chat into avatar mode. Keep that toggle off while testing the new text chat.

## New Raimei chat integration (current implementation)

- Saved assistant replies continue to use stable persona IDs `light` and `oto`. These IDs never depend on display names or filenames.
- `raimei-app/src/assistant-presentation.js` now maps existing `light_avatar_files/{role}` metadata into the presentation adapter.
- `raimei-app/src/app.js` reads only the two small metadata documents after the user has an active club membership. It does not read the avatar binary chunks.
- Only metadata with a matching role, supported `vrm`/`glb` extension, enabled state and reasonable file/chunk limits is marked configured.
- The old `betaEnabled` flag is intentionally ignored by the new PWA; chat continues to be text-first.
- Missing, invalid or unreadable avatar metadata leaves the existing L/O fallback slot in place. An avatar read failure never prevents chat.
- The app clears loaded presentation metadata when a signed-in user changes.
- PWA shell cache was advanced to `raimei-shell-v28` to ensure installed clients receive the revised adapter.

## Firestore permission boundary

- `fresh-firebase/firestore.rules` and `existing-project-rules/firestore.rules.overlay` now allow an active `light-music-club` member to read only the two known avatar metadata docs and their chunks.
- Only System Admin may change `light_avatar_config/main`, file metadata or binary chunks. Arbitrary collection listing is denied.
- The overlay is additive: it cannot revoke a broader legacy allow in the private base rules. The exact private Rules export still needs review/Emulator verification before any production use.
- The new PWA reads no avatar data before active club membership is confirmed.

## Remaining avatar work

Not yet implemented:
- Actual VRM/GLB download from the existing chunk collection in the new PWA.
- Three.js/VRM renderer inside the assistant-message presentation slot.
- Per-message avatar rendering/idle animation and resource disposal.
- Actual display-name editing in Admin (the current Admin UI uses Light/Oto defaults).
- iPhone performance, memory and fallback testing.

The future renderer should fetch the asset only when needed, validate that every declared chunk exists and is within bounds, reconstruct a Blob URL, then load VRM/GLB. On failure it must release partial resources and keep the L/O fallback. The renderer is presentation-only: it cannot change model selection, persona identity, authorization, stored messages or knowledge retrieval.

## Test strategy

Synthetic tests cover:
- Existing Admin metadata mapping for Light/VRM and Oto/GLB.
- Disabled, mismatched, unsupported and oversized file metadata falling back to text.
- No metadata reads before active club membership.
- Independent failure for one avatar without preventing the other or the chat.

No real avatar file was uploaded, read, rendered, deployed or published as part of this integration work.
