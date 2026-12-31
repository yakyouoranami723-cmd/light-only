export const CLUB_MANAGER_ROLES = Object.freeze(["teacher", "club_admin"]);
const FIREBASE_PROJECT_ID_PATTERN = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;

export function validateClubManagerGrant({
  projectId,
  confirmedProjectId,
  systemAdminUid,
  targetUid,
  role = "teacher",
  clubId = "light-music-club"
} = {}) {
  const project = String(projectId || "").trim();
  const confirmed = String(confirmedProjectId || "").trim();
  const admin = String(systemAdminUid || "").trim();
  const target = String(targetUid || "").trim();
  const club = String(clubId || "").trim();

  if (!project || project !== confirmed || project === "light-65413" ||
      !FIREBASE_PROJECT_ID_PATTERN.test(project)) {
    throw new Error("新Firebase Project IDの二重確認に失敗しました。旧Projectは使用できません。");
  }
  if (!admin || admin.length < 10 || !target || target.length < 10 || admin === target) {
    throw new Error("System Admin UIDと付与対象UIDを確認してください。");
  }
  if (!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(club)) {
    throw new Error("部活IDが不正です。");
  }
  if (!CLUB_MANAGER_ROLES.includes(role)) {
    throw new Error("付与できるロールはteacherまたはclub_adminだけです。");
  }
  return Object.freeze({
    projectId: project,
    systemAdminUid: admin,
    targetUid: target,
    role,
    clubId: club
  });
}
