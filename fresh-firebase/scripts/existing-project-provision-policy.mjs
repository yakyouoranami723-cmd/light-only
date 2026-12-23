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

function requirePasswordAccount(user, expectedUid, label) {
  if (!user || user.uid !== expectedUid || user.disabled === true) {
    fail(label + "_AUTH_USER_MISSING_OR_DISABLED");
  }
  const providers = Array.isArray(user.providerData) ? user.providerData : [];
  if (!providers.some((provider) => provider?.providerId === "password")) {
    fail(label + "_MUST_USE_EMAIL_PASSWORD_AUTH");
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

function sameTeacherMembership(data, uid) {
  return data?.uid === uid &&
    data?.role === "teacher" &&
    data?.status === "active";
}

/**
 * Pure, create-only planner for the first trusted administrator and teacher
 * in the existing light-65413 project. It never proposes updates or deletes.
 *
 * Pass the Firebase Admin SDK serverTimestamp sentinel as serverTimestamp.
 */
export function planExistingProjectProvision({
  projectId,
  confirmProjectId,
  adminUid,
  teacherUid,
  adminAuthUser,
  teacherAuthUser,
  legacyAdminDoc,
  systemAdminDoc,
  clubDoc,
  teacherProfileDoc,
  teacherMembershipDoc,
  serverTimestamp
}) {
  if (projectId !== EXISTING_PROJECT_ID || confirmProjectId !== EXISTING_PROJECT_ID) {
    fail("EXISTING_PROJECT_ID_CONFIRMATION_MISMATCH");
  }
  if (!validUid(adminUid) || !validUid(teacherUid)) fail("INVALID_AUTH_UID");
  if (typeof serverTimestamp === "undefined") fail("SERVER_TIMESTAMP_REQUIRED");

  requirePasswordAccount(adminAuthUser, adminUid, "ADMIN");
  requirePasswordAccount(teacherAuthUser, teacherUid, "TEACHER");

  if (!teacherProfileDoc ||
      teacherProfileDoc.uid !== teacherUid ||
      typeof teacherProfileDoc.displayName !== "string" ||
      !teacherProfileDoc.displayName.trim() ||
      teacherProfileDoc.displayName.length > 80) {
    fail("TEACHER_PROFILE_MUST_EXIST_WITH_VALID_DISPLAY_NAME");
  }

  if (systemAdminDoc && !sameSystemAdmin(systemAdminDoc, adminUid)) {
    fail("EXISTING_SYSTEM_ADMIN_RECORD_CONFLICT");
  }
  if (!systemAdminDoc && legacyAdminDoc?.enabled !== true) {
    fail("INITIAL_ADMIN_MUST_HAVE_EXISTING_ENABLED_LEGACY_ADMIN_GRANT");
  }

  if (clubDoc && !sameClub(clubDoc)) {
    fail("EXISTING_CLUB_RECORD_CONFLICT_OR_INACTIVE");
  }
  if (!clubDoc && teacherMembershipDoc) {
    fail("TEACHER_MEMBERSHIP_EXISTS_WITHOUT_CLUB_DOCUMENT");
  }
  if (teacherMembershipDoc && !sameTeacherMembership(teacherMembershipDoc, teacherUid)) {
    // Never elevate or overwrite an existing member/teacher record.
    fail("EXISTING_TEACHER_MEMBERSHIP_CONFLICT");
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
  if (!teacherMembershipDoc) {
    writes.push({
      path: "clubs/" + INITIAL_CLUB_ID + "/members/" + teacherUid,
      data: {
        uid: teacherUid,
        displayName: teacherProfileDoc.displayName.trim(),
        role: "teacher",
        status: "active",
        createdByUid: adminUid,
        createdAt: serverTimestamp,
        updatedAt: serverTimestamp
      }
    });
  }

  return {
    projectId: EXISTING_PROJECT_ID,
    clubId: INITIAL_CLUB_ID,
    adminUid,
    teacherUid,
    writes,
    alreadyProvisioned: writes.length === 0
  };
}
