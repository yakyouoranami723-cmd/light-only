import test from "node:test";
import assert from "node:assert/strict";
import {
  ASSISTANT_PERSONA_IDS,
  resolveAssistantPresentation,
  resolveLegacyAvatarFileMetadata,
  loadLegacyAvatarPresentations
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


test("existing Admin Light/Oto VRM and GLB metadata maps to stable chat persona IDs", () => {
  const light = resolveLegacyAvatarFileMetadata("light", {
    role: "light", name: "light-final.vrm", extension: "vrm",
    mimeType: "model/gltf-binary", size: 1024 * 1024,
    chunkCount: 2, enabled: true, updatedAt: 1766650000000
  });
  const oto = resolveLegacyAvatarFileMetadata("oto", {
    role: "oto", name: "oto-final.glb", extension: "glb",
    mimeType: "model/gltf-binary", size: 2 * 1024 * 1024,
    chunkCount: 3, enabled: true, updatedAt: 1766650001000
  });
  assert.equal(light.personaId, "light");
  assert.equal(light.avatarAssetId, "light");
  assert.equal(light.avatarFormat, "vrm");
  assert.equal(oto.personaId, "oto");
  assert.equal(oto.avatarAssetId, "oto");
  assert.equal(oto.avatarFormat, "glb");
});

test("legacy Admin avatar metadata rejects disabled, mismatched, unsupported and oversized files", () => {
  const base = {
    role: "light", extension: "vrm", size: 1024, chunkCount: 1, enabled: true
  };
  assert.equal(resolveLegacyAvatarFileMetadata("light", { ...base, enabled: false }), null);
  assert.equal(resolveLegacyAvatarFileMetadata("oto", base), null);
  assert.equal(resolveLegacyAvatarFileMetadata("light", { ...base, extension: "exe" }), null);
  assert.equal(resolveLegacyAvatarFileMetadata("light", { ...base, size: 15 * 1024 * 1024 }), null);
  assert.equal(resolveLegacyAvatarFileMetadata("light", { ...base, chunkCount: 0 }), null);
});

test("legacy Admin avatar lookup performs no reads before active club membership", async () => {
  let reads = 0;
  const result = await loadLegacyAvatarPresentations({
    hasActiveClubMembership: false,
    readMetadata: async () => { reads += 1; return null; }
  });
  assert.deepEqual(Object.keys(result), []);
  assert.equal(reads, 0);
});

test("legacy Admin avatar lookup reads only two file headers and safely skips failures", async () => {
  const read = [];
  const result = await loadLegacyAvatarPresentations({
    hasActiveClubMembership: true,
    readMetadata: async (role) => {
      read.push(role);
      if (role === "light") {
        return {
          exists: () => true,
          data: () => ({
            role: "light", extension: "vrm", size: 1024,
            chunkCount: 1, enabled: true, updatedAt: 1234
          })
        };
      }
      throw new Error("permission-denied");
    }
  });
  assert.deepEqual(read.sort(), ["light", "oto"]);
  assert.equal(result.light.avatarAssetId, "light");
  assert.equal(result.oto, undefined);
});
