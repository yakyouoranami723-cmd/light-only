import test from "node:test";
import assert from "node:assert/strict";
import {
  ASSISTANT_PERSONA_IDS,
  resolveAssistantPresentation
} from "../src/assistant-presentation.js";

test("Light and Oto retain stable persona IDs independent from visual assets", () => {
  assert.deepEqual(ASSISTANT_PERSONA_IDS, ["light", "oto"]);
  assert.deepEqual(resolveAssistantPresentation("light"), {
    personaId: "light",
    displayName: "Light",
    fallbackMark: "L",
    avatar: { status: "not-configured", assetId: "", format: "", revision: 0 }
  });
  assert.equal(resolveAssistantPresentation("oto").personaId, "oto");
});

test("future admin presentation settings can change display names and asset references without changing persona IDs", () => {
  const view = resolveAssistantPresentation("oto", {
    personaId: "oto",
    displayName: "Oto Preview",
    avatarAssetId: "oto-avatar-v3",
    avatarFormat: "vrm",
    avatarRevision: 3
  });
  assert.equal(view.personaId, "oto");
  assert.equal(view.displayName, "Oto Preview");
  assert.deepEqual(view.avatar, {
    status: "configured",
    assetId: "oto-avatar-v3",
    format: "vrm",
    revision: 3
  });
});

test("invalid or mismatched admin presentation settings fall back safely", () => {
  const view = resolveAssistantPresentation("light", {
    personaId: "oto",
    displayName: "x".repeat(33),
    avatarAssetId: "../external",
    avatarFormat: "unknown",
    avatarRevision: -1
  });
  assert.equal(view.personaId, "light");
  assert.equal(view.displayName, "Light");
  assert.equal(view.avatar.status, "not-configured");
  assert.equal(view.avatar.assetId, "");
});
