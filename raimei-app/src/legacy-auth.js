export function normalizeLegacyPassphrase(raw) {
  const passphrase = String(raw || "").trim();
  if (
    passphrase.length < 12 ||
    passphrase.length > 128 ||
    /[\0-\x1F\/\\]/.test(passphrase)
  ) {
    throw new Error("旧版の合言葉は12〜128文字で入力してください。");
  }
  return passphrase;
}

export async function deriveLegacyAuthEmail(raw, cryptoProvider = globalThis.crypto) {
  const passphrase = normalizeLegacyPassphrase(raw);
  if (!cryptoProvider?.subtle || typeof cryptoProvider.subtle.digest !== "function") {
    throw new Error("この端末では旧アカウントの認証方式を利用できません。");
  }
  const digest = await cryptoProvider.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(passphrase)
  );
  const hash = [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return "student-" + hash + "@light-65413.firebaseapp.com";
}

export function createLegacyLinkedProfile({ uid, displayName }) {
  if (typeof uid !== "string" || !uid.trim()) {
    throw new Error("Firebase Auth UIDを確認できません。");
  }
  const safeName = String(displayName || "").trim();
  if (!safeName || safeName.length > 80) {
    throw new Error("新しいプロフィールの表示名を1〜80文字で入力してください。");
  }

  // The old passphrase doubled as a Firestore document ID. Never use it as a
  // Firestore path in the new app. The user re-enters only their display name.
  return {
    uid,
    displayName: safeName,
    schemaVersion: 1
  };
}
