// Firebase Web App configuration for the NEW Raimei project.
// Firebase client config is public by design; never put service-account keys here.
// Fill this file only after the new Firebase project and Web App have been created.
export const firebaseConfig = Object.freeze({
  apiKey: "",
  authDomain: "",
  projectId: "",
  appId: ""
});

export const raimeiClub = Object.freeze({
  id: "light-music-club",
  name: "軽音楽部"
});

export function isFirebaseConfigured() {
  return Boolean(
    firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId &&
    firebaseConfig.projectId !== "light-65413"
  );
}
