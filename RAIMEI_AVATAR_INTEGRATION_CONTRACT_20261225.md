# Raimei — future Admin-managed avatar integration contract
Updated: 2026-12-25

## Purpose

The chat must be complete and usable as text before avatar assets exist. Avatar art is developed independently. This contract keeps persona identity stable so assets and rendering can be attached later through the existing Admin site without changing the Gateway, chat history schema or AI behavior.

## Stable persona IDs

Only these IDs are used in saved AI replies and UI data:

- `light`
- `oto`

The ID is a permanent logical identity, not the display name, art filename or asset URL. Do not use a display name or an asset filename as a persona ID.

## Presentation settings shape

The current client resolver accepts a setting equivalent to:

```json
{
  "personaId": "light",
  "displayName": "Light",
  "avatarAssetId": "light-avatar-v1",
  "avatarFormat": "vrm",
  "avatarRevision": 1
}
```

For Oto, use `personaId: "oto"`. `avatarFormat` is limited to `vrm`, `glb` or `image`. If an asset is absent or invalid, the app shows the existing L/O fallback slot.

## Planned Admin storage boundary

Recommended Firestore path:

`clubs/{clubId}/assistant_personas/{personaId}`

The document should be content-light settings only. Planned fields:

- `schemaVersion: 1`
- `personaId`: exact document ID, `light` or `oto`
- `displayName`: 1–32 characters
- `avatarAssetId`: safe opaque catalog ID, not a URL
- `avatarFormat`: `vrm`, `glb` or `image`
- `avatarRevision`: positive integer
- `updatedByUid`, `createdAt`, `updatedAt`

Recommended authority: active club members may read the two persona presentation documents; an existing club manager/system administrator may create or update them. Student accounts must not write them. Add the Rules path only when the Admin UI and asset catalog are ready; no Rules change for this collection has been made yet.

## Asset delivery

Do not store arbitrary external URLs in Firestore and do not add service credentials to the browser. The preferred first implementation is a versioned, same-origin asset catalog packaged with the PWA, for example:

`raimei-app/assets/avatars/{assetId}/...`

The Admin site selects a known `avatarAssetId` from that catalog. Adding or replacing the underlying VRM/GLB/image is a separate asset-integration/deployment step. A future Firebase Storage upload path would require a separate plan for quota, permissions, CORS, caching and billing before implementation.

## Rendering contract

- Text chat, history and persona routing work without any asset.
- The renderer receives `personaId`, `displayName`, `avatarAssetId`, `avatarFormat` and `avatarRevision`.
- An unavailable asset, unsupported format, load failure or missing GPU capability must fall back to the L/O mark and must never block sending or reading chat messages.
- The avatar renderer is presentation-only: it cannot decide which persona answers, access user memory, change chat authorization or write conversation messages.
- Past messages keep their stable persona ID and source references. A later avatar change may change how old messages are visually rendered, but does not rewrite their text, persona identity or source metadata.

## Current implementation status

Implemented:
- Stable `light`/`oto` IDs remain separate from avatar art.
- Resolver in `raimei-app/src/assistant-presentation.js` supports validated optional display name and asset metadata.
- Chat UI has the L/O fallback slot and a separate saved-source disclosure.

Not yet implemented:
- Admin-site settings editor and Firestore read/write service.
- Firestore Rules for `assistant_personas`.
- Asset catalog and asset hosting.
- VRM/GLB/image renderer and loading/error fallback integration.

The separate avatar workroom can create designs without waiting for chat completion. Once asset files exist, integrate them through this contract.