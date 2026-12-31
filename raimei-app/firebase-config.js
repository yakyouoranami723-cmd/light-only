// Public Firebase Web App configuration for the existing Raimei Firebase project.
// Keep values empty until the existing project's current Auth/Firestore Rules and
// the branch schema have been checked for compatibility. Do not create a new project.
// Never put service-account keys, private keys, or server credentials here.
export const firebaseConfig = Object.freeze({
  apiKey: "",
  authDomain: "",
  projectId: "",
  appId: "",
  // Public reCAPTCHA Enterprise site key.
  // Leave blank until the existing project's App Check registration and enforcement status are verified.
  appCheckSiteKey: ""
});

export const raimeiClub = Object.freeze({
  id: "light-music-club",
  name: "軽音楽部"
});

export function isAppCheckConfigured(config = firebaseConfig) {
  return Boolean(
    isFirebaseConfigured(config) &&
    typeof config.appCheckSiteKey === "string" &&
    config.appCheckSiteKey.trim()
  );
}

export function isFirebaseConfigured(config = firebaseConfig) {
  return Boolean(
    config &&
    typeof config.apiKey === "string" && config.apiKey.trim() &&
    typeof config.authDomain === "string" && config.authDomain.trim() &&
    typeof config.projectId === "string" && config.projectId.trim() &&
    typeof config.appId === "string" && config.appId.trim()
  );
}
