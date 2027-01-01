// Public Firebase Web App configuration reused from the existing light-65413
// Web App already present in the repository's legacy student and admin entry pages.
// These are client identifiers, not service-account credentials.
// App Check remains unconfigured until the existing project's enforcement status
// and a current reCAPTCHA Enterprise site key are verified.
export const firebaseConfig = Object.freeze({
  apiKey: "AIzaSyChocv7osIDAf9z4b1cVcab74b15Xzoudo",
  authDomain: "light-65413.firebaseapp.com",
  projectId: "light-65413",
  appId: "1:116819261632:web:9d9144aa125a55371d5525",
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
