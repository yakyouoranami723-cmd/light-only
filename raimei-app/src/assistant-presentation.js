export const ASSISTANT_PERSONA_IDS = Object.freeze(["light", "oto"]);

const DEFAULT_PRESENTATIONS = Object.freeze({
  light: Object.freeze({ personaId: "light", displayName: "Light", fallbackMark: "L" }),
  oto: Object.freeze({ personaId: "oto", displayName: "Oto", fallbackMark: "O" })
});

/**
 * Stable presentation contract for chat messages.
 * The persona ID stays independent from names, avatar art and rendering format,
 * so an administrator-managed avatar can be attached later without changing
 * conversation history or the AI/Gateway response contract.
 */
export function resolveAssistantPresentation(personaId, configured = null) {
  const key = ASSISTANT_PERSONA_IDS.includes(personaId) ? personaId : "light";
  const fallback = DEFAULT_PRESENTATIONS[key];
  const setting = configured && configured.personaId === key ? configured : null;
  const displayName = typeof setting?.displayName === "string" &&
    setting.displayName.trim() && setting.displayName.trim().length <= 32
    ? setting.displayName.trim()
    : fallback.displayName;

  const avatarAssetId = typeof setting?.avatarAssetId === "string" &&
    /^[A-Za-z0-9_-]{1,128}$/.test(setting.avatarAssetId)
    ? setting.avatarAssetId
    : "";

  const avatarFormat = ["vrm", "glb", "image"].includes(setting?.avatarFormat)
    ? setting.avatarFormat
    : "";

  return Object.freeze({
    personaId: key,
    displayName,
    fallbackMark: fallback.fallbackMark,
    avatar: Object.freeze({
      status: avatarAssetId && avatarFormat ? "configured" : "not-configured",
      assetId: avatarAssetId,
      format: avatarFormat,
      revision: Number.isInteger(setting?.avatarRevision) && setting.avatarRevision > 0
        ? setting.avatarRevision
        : 0
    })
  });
}

const LEGACY_AVATAR_MAX_BYTES = 15 * 1024 * 1024;
const LEGACY_AVATAR_MAX_CHUNKS = 32;

/**
 * Adapts the existing Admin site's light_avatar_files/{light|oto} metadata
 * into the new chat's stable persona presentation contract.
 *
 * The old avatarBetaEnabled flag is deliberately ignored: it swaps the legacy
 * student site into a full-screen avatar mode and must not replace Raimei chat.
 */
export function resolveLegacyAvatarFileMetadata(personaId, metadata) {
  if (!ASSISTANT_PERSONA_IDS.includes(personaId) ||
      !metadata || typeof metadata !== "object" ||
      metadata.role !== personaId ||
      metadata.enabled === false) return null;

  const extension = String(metadata.extension || "").toLowerCase();
  const size = Number(metadata.size);
  const chunkCount = Number(metadata.chunkCount);
  if (!["vrm", "glb"].includes(extension) ||
      !Number.isFinite(size) || size <= 0 || size >= LEGACY_AVATAR_MAX_BYTES ||
      !Number.isInteger(chunkCount) || chunkCount < 1 || chunkCount > LEGACY_AVATAR_MAX_CHUNKS) {
    return null;
  }

  let revision = Number(metadata.updatedAt);
  if (!Number.isFinite(revision) && typeof metadata.updatedAt?.toMillis === "function") {
    revision = metadata.updatedAt.toMillis();
  }
  if (!Number.isSafeInteger(revision) || revision < 1) revision = 1;

  const fallback = DEFAULT_PRESENTATIONS[personaId];
  return Object.freeze({
    personaId,
    displayName: fallback.displayName,
    avatarAssetId: personaId,
    avatarFormat: extension,
    avatarRevision: revision
  });
}

/**
 * Read only the existing Admin upload metadata, never the large binary chunks.
 * No Firestore reads happen before active club membership is confirmed.
 * A missing/denied/invalid avatar falls back to the text-only L/O identity.
 */
export async function loadLegacyAvatarPresentations({
  hasActiveClubMembership,
  readMetadata
} = {}) {
  const result = Object.create(null);
  if (hasActiveClubMembership !== true) return result;
  if (typeof readMetadata !== "function") throw new Error("AVATAR_METADATA_READER_REQUIRED");

  const entries = await Promise.all(ASSISTANT_PERSONA_IDS.map(async (personaId) => {
    try {
      const snapshot = await readMetadata(personaId);
      if (!snapshot) return [personaId, null];
      const exists = typeof snapshot.exists === "function"
        ? snapshot.exists()
        : snapshot.exists === true;
      if (!exists) return [personaId, null];
      const metadata = typeof snapshot.data === "function" ? snapshot.data() : snapshot.data;
      return [personaId, resolveLegacyAvatarFileMetadata(personaId, metadata)];
    } catch {
      return [personaId, null];
    }
  }));

  for (const [personaId, presentation] of entries) {
    if (presentation) result[personaId] = presentation;
  }
  return result;
}
