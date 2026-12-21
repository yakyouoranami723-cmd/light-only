import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import {
  deriveLegacyAuthEmail,
  mapLegacyProfileToNewProfile,
  normalizeLegacyPassphrase
} from "../src/legacy-auth.js";

test("legacy passphrases retain the old length and forbidden-character rules", () => {
  assert.equal(normalizeLegacyPassphrase("lx-0123456789abcdef"), "lx-0123456789abcdef");
  assert.throws(() => normalizeLegacyPassphrase("short"), /12〜128文字/);
  assert.throws(() => normalizeLegacyPassphrase("lx-0123456789/abc"), /12〜128文字/);
  assert.throws(() => normalizeLegacyPassphrase("lx-0123456789\\abc"), /12〜128文字/);
  assert.throws(() => normalizeLegacyPassphrase("x".repeat(129)), /12〜128文字/);
});

test("legacy Auth email derivation matches the existing SHA-256 account scheme", async () => {
  const passphrase = "lx-0123456789abcdef";
  const digest = await webcrypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(passphrase)
  );
  const expectedHash = [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  assert.equal(
    await deriveLegacyAuthEmail(passphrase, webcrypto),
    "student-" + expectedHash + "@light-65413.firebaseapp.com"
  );
});

test("legacy profile mapping copies only the new owner's display profile", () => {
  const mapped = mapLegacyProfileToNewProfile({
    uid: "firebase-uid-123",
    legacyProfile: {
      authUid: "firebase-uid-123",
      name: "旧表示名",
      userKey: "secret-old-key",
      birthday: "04-21",
      bandId: "old-band",
      bandName: "旧バンド",
      role: "member"
    }
  });
  assert.deepEqual(mapped, {
    uid: "firebase-uid-123",
    displayName: "旧表示名",
    schemaVersion: 1
  });
  assert.equal(Object.hasOwn(mapped, "userKey"), false);
  assert.equal(Object.hasOwn(mapped, "birthday"), false);
  assert.equal(Object.hasOwn(mapped, "bandId"), false);
});

test("legacy profile mapping rejects a conflicting UID and invalid display name", () => {
  assert.throws(() => mapLegacyProfileToNewProfile({
    uid: "firebase-uid-123",
    legacyProfile: { authUid: "different-uid", name: "名前" }
  }), /UIDが一致しません/);
  assert.throws(() => mapLegacyProfileToNewProfile({
    uid: "firebase-uid-123",
    legacyProfile: { name: "" }
  }), /表示名が不正です/);
});

test("legacy profile mapping never manufactures a UID or empty identity", () => {
  assert.throws(() => mapLegacyProfileToNewProfile({
    uid: "",
    legacyProfile: { name: "名前" }
  }), /UIDを確認できません/);
});
