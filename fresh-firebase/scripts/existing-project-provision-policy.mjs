export const EXISTING_PROJECT_ID = "light-65413";
export const INITIAL_CLUB_ID = "light-music-club";
export const INITIAL_CLUB_NAME = "軽音楽部";

function fail(code) {
  throw new Error(code);
}

function validUid(value) {
  return typeof value === "string" &&
    value.length >= 1 &&
    value.length <= 128 &&
    /^[A-Za-z0-9_-]+$/.test(value);
}

function requirePasswordAccount(user, expectedUid) {
  if (!user || user.uid !== expectedUid || user.disabled === true) {
    fail("ADMIN_AUTH_USER_MISSING_OR_DISABLED");
  }
  const providers = Array.isArray(user.providerData) ? user.providerData : [];
  if (!providers.some((provider) => provider?.providerId === "password")) {
    fail("ADMIN_MUST_USE_EMAIL_PASSWORD_AUTH");
  }
}

function sameSystemAdmin(data, uid) {
  return data?.uid === uid &&
    data?.role === "system_admin" &&
    data?.enabled === true;
}

function sameClub(data) {
  return data?.clubId === INITIAL_CLUB_ID &&
    data?.status === "active";
}

/**
 * Create-only planner for the initial system administrator and club document
 * in the existing light-65413 project.
 *
 * The existing administrator site supplies the admin Auth identity and
 * enabled legacy light_admins grant. Only a role-less developer grant or
 * explicit system_admin role is eligible for normalization; role=teacher is
 * never promoted to System Admin. No teacher Auth account or membership is
 * required or created.
 *
 * Pass the Firebase Admin SDK serverTimestamp sentinel as serverTimestamp.
 */
export function planExistingProjectProvision({
  projectId,
  confirmProjectId,
  adminUid,
  adminAuthUser,
  legacyAdminDoc,
  systemAdminDoc,
  clubDoc,
  serverTimestamp
}) {
  if (projectId !== EXISTING_PROJECT_ID || confirmProjectId !== EXISTING_PROJECT_ID) {
    fail("EXISTING_PROJECT_ID_CONFIRMATION_MISMATCH");
  }
  if (!validUid(adminUid)) fail("INVALID_ADMIN_UID");
  if (typeof serverTimestamp === "undefined") fail("SERVER_TIMESTAMP_REQUIRED");

  requirePasswordAccount(adminAuthUser, adminUid);

  if (legacyAdminDoc?.enabled === true && legacyAdminDoc.role === "teacher" && systemAdminDoc) {
    fail("LEGACY_TEACHER_CANNOT_HAVE_SYSTEM_ADMIN_RECORD");
  }
  if (systemAdminDoc && !sameSystemAdmin(systemAdminDoc, adminUid)) {
    fail("EXISTING_SYSTEM_ADMIN_RECORD_CONFLICT");
  }
  const legacySystemAdminGrant = legacyAdminDoc?.enabled === true &&
    (!Object.hasOwn(legacyAdminDoc, "role") || ["system_admin", "developer"].includes(legacyAdminDoc.role));
  if (!systemAdminDoc && !legacySystemAdminGrant) {
    fail("INITIAL_ADMIN_MUST_HAVE_EXISTING_ENABLED_LEGACY_ADMIN_GRANT");
  }
  if (clubDoc && !sameClub(clubDoc)) {
    fail("EXISTING_CLUB_RECORD_CONFLICT_OR_INACTIVE");
  }

  const writes = [];
  if (!systemAdminDoc) {
    writes.push({
      path: "system_admins/" + adminUid,
      data: {
        uid: adminUid,
        role: "system_admin",
        enabled: true,
        grantSource: "existing-enabled-legacy-admin",
        createdAt: serverTimestamp
      }
    });
  }
  if (!clubDoc) {
    writes.push({
      path: "clubs/" + INITIAL_CLUB_ID,
      data: {
        clubId: INITIAL_CLUB_ID,
        name: INITIAL_CLUB_NAME,
        status: "active",
        createdByUid: adminUid,
        createdAt: serverTimestamp,
        updatedAt: serverTimestamp,
        schemaVersion: 1
      }
    });
  }

  return {
    projectId: EXISTING_PROJECT_ID,
    clubId: INITIAL_CLUB_ID,
    adminUid,
    writes,
    alreadyProvisioned: writes.length === 0
  };
}
