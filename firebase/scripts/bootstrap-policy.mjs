export const EXISTING_RAIMEI_PROJECT_ID = "light-65413";
const UID_PATTERN = /^[A-Za-z0-9_-]{10,128}$/;

export function validateExistingProjectBootstrap({
  projectId, confirmedProjectId, systemAdminUid
} = {}) {
  const project = String(projectId || "").trim();
  const confirmed = String(confirmedProjectId || "").trim();
  const uid = String(systemAdminUid || "").trim();
  if (project !== EXISTING_RAIMEI_PROJECT_ID || confirmed !== EXISTING_RAIMEI_PROJECT_ID) {
    throw new Error("既存Firebase Project IDの二重確認に失敗しました。light-65413以外には接続しません。");
  }
  if (!UID_PATTERN.test(uid)) throw new Error("既存System AdminのAuth UIDを確認してください。");
  return Object.freeze({ projectId: EXISTING_RAIMEI_PROJECT_ID, systemAdminUid: uid });
}
