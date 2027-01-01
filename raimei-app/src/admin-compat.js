import {
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { db, requireFirebase } from "./firebase.js";
import { normalizeLegacyAdministratorRole } from "./legacy-admin-role.js";

// Reads only the current user's existing admin grant. A legacy teacher is not
// a System Admin and must not inherit global developer controls.
export async function hasLegacyAdminGrant(uid) {
  requireFirebase();
  if (typeof uid !== "string" || !uid) return false;
  try {
    const snapshot = await getDoc(doc(db, "light_admins", uid));
    return snapshot.exists() && normalizeLegacyAdministratorRole(snapshot.data()) === "system_admin";
  } catch (error) {
    if (error?.code === "permission-denied") return false;
    throw error;
  }
}
