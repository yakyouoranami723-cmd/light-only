export const EXISTING_FIREBASE_PROJECT_ID = "light-65413";
const VALID_FORMATION_WINDOWS = Object.freeze(["closed", "year1_first_half", "year1_second_half", "year2_plus"]);

export function planExistingProjectSetup({
  projectId, confirmedProjectId, operatorGrant, systemConfig = null,
  schema = null, club = null, clubName = "軽音楽部"
} = {}) {
  const project = String(projectId || "").trim();
  const confirmed = String(confirmedProjectId || "").trim();
  if (project !== EXISTING_FIREBASE_PROJECT_ID || confirmed !== EXISTING_FIREBASE_PROJECT_ID) {
    throw new Error("既存Firebase Project ID light-65413 の二重確認に失敗しました。");
  }
  const roleIsSystemAdmin = operatorGrant?.enabled === true && (
    !Object.prototype.hasOwnProperty.call(operatorGrant, "role") ||
    ["system_admin", "developer"].includes(operatorGrant.role)
  );
  if (!roleIsSystemAdmin) throw new Error("実行者に有効なlegacy System Admin権限がありません。Teacher権限では実行できません。");
  const name = String(clubName || "").trim();
  if (!name || name.length > 100) throw new Error("部活名は1〜100文字で指定してください。");
  if (systemConfig && systemConfig.schemaVersion !== 1) throw new Error("既存system/configのschemaVersionが一致しません。上書きせず停止しました。");
  if (schema && (schema.schemaVersion !== 1 || schema.projectId !== EXISTING_FIREBASE_PROJECT_ID)) {
    throw new Error("既存system/schemaが現在のProject/Schemaと一致しません。上書きせず停止しました。");
  }
  if (club && ((club.clubId && club.clubId !== "light-music-club") ||
    club.status !== "active" ||
    (club.bandFormationWindow !== undefined && !VALID_FORMATION_WINDOWS.includes(club.bandFormationWindow)))) {
    throw new Error("既存clubs/light-music-clubの状態が想定と異なります。変更せず停止しました。");
  }
  const createPaths = [];
  if (!systemConfig) createPaths.push("system/config");
  if (!schema) createPaths.push("system/schema");
  if (!club) createPaths.push("clubs/light-music-club");
  return Object.freeze({
    projectId: project,
    createPaths: Object.freeze(createPaths),
    existingPathsLeftUntouched: Object.freeze([
      ...(systemConfig ? ["system/config"] : []),
      ...(schema ? ["system/schema"] : []),
      ...(club ? ["clubs/light-music-club"] : [])
    ])
  });
}
