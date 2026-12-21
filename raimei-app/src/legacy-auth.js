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

export function mapLegacyProfileToNewProfile({ uid, legacyProfile }) {
  if (typeof uid !== "string" || !uid.trim()) {
    throw new Error("Firebase Auth UIDを確認できません。");
  }
  if (!legacyProfile || typeof legacyProfile !== "object") {
    throw new Error("旧プロフィールが見つかりません。");
  }

  const linkedUid = String(legacyProfile.authUid || "").trim();
  if (linkedUid && linkedUid !== uid) {
    throw new Error("旧プロフィールと認証UIDが一致しません。管理者確認が必要です。");
  }

  const displayName = String(
    legacyProfile.displayName || legacyProfile.name || ""
  ).trim();
  if (!displayName || displayName.length > 80) {
    throw new Error("旧プロフィールの表示名が不正です。管理者確認が必要です。");
  }

  // Only copy the minimum profile fields allowed by the new owner-only schema.
  // userKey, birthday, band membership, memories and shared content are excluded.
  return {
    uid,
    displayName,
    schemaVersion: 1
  };
}
