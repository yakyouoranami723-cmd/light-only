export const CLUB_MANAGER_ROLES = Object.freeze(["teacher", "club_admin"]);
const UID_PATTERN = /^[A-Za-z0-9_-]{10,128}$/;

export function validateClubManagerGrant({
  projectId, confirmedProjectId, systemAdminUid, targetUid,
  role = "teacher", clubId = "light-music-club"
} = {}) {
  const project = String(projectId || "").trim();
  const confirmed = String(confirmedProjectId || "").trim();
  const admin = String(systemAdminUid || "").trim();
  const target = String(targetUid || "").trim();
  const club = String(clubId || "").trim();
  if (project !== "light-65413" || confirmed !== "light-65413") {
    throw new Error("既存Firebase Project IDの二重確認に失敗しました。");
  }
  if (!UID_PATTERN.test(admin) || !UID_PATTERN.test(target) || admin === target) {
    throw new Error("System Admin UIDと付与対象の既存Auth UIDを確認してください。");
  }
  if (club !== "light-music-club") throw new Error("付与対象の部活IDはlight-music-clubに限定されています。");
  if (!CLUB_MANAGER_ROLES.includes(role)) throw new Error("付与できるロールはteacherまたはclub_adminだけです。");
  return Object.freeze({ projectId: "light-65413", systemAdminUid: admin, targetUid: target, role, clubId: club });
}
