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
