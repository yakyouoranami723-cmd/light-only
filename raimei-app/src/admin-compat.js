import {
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { db, requireFirebase } from "./firebase.js";

// The existing light-65413 Rules allow a user to read only their own enabled
// legacy admin document. A missing/disabled/non-admin record is not a grant.
export async function hasLegacyAdminGrant(uid) {
  requireFirebase();
  if (typeof uid !== "string" || !uid) return false;

  try {
    const snapshot = await getDoc(doc(db, "light_admins", uid));
    return snapshot.exists() && snapshot.data()?.enabled === true;
  } catch (error) {
    if (error?.code === "permission-denied") return false;
    throw error;
  }
}
