// Public Firebase Web App configuration.
// This app can use the existing light-65413 project. Keep this file empty
// until the intended Web App config is confirmed; never put service-account
// keys, private keys, or other server credentials here.
export const firebaseConfig = Object.freeze({
  apiKey: "",
  authDomain: "",
  projectId: "",
  appId: "",
  // Public reCAPTCHA Enterprise site key for Firebase App Check.
  // Leave blank until the existing project's enforcement status and new Web App registration are verified.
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
