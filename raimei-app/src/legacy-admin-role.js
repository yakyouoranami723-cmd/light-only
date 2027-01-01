export function normalizeLegacyAdministratorRole(data) {
  if (!data || data.enabled !== true) return null;
  if (!Object.prototype.hasOwnProperty.call(data, "role")) return "system_admin";
  if (["system_admin", "developer"].includes(data.role)) return "system_admin";
  if (data.role === "teacher") return "teacher";
  return null;
}
