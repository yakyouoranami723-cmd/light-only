import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import {
  createLegacyLinkedProfile,
  deriveLegacyAuthEmail,
  normalizeLegacyPassphrase
} from "../src/legacy-auth.js";

test("legacy passphrases retain the old length and forbidden-character rules", () => {
  assert.equal(normalizeLegacyPassphrase("lx-0123456789abcdef"), "lx-0123456789abcdef");
  assert.throws(() => normalizeLegacyPassphrase("short"), /12〜128文字/);
  assert.throws(() => normalizeLegacyPassphrase("lx-0123456789/abc"), /12〜128文字/);
  assert.throws(() => normalizeLegacyPassphrase("lx-0123456789\\abc"), /12〜128文字/);
  assert.throws(() => normalizeLegacyPassphrase("x".repeat(129)), /12〜128文字/);
});

test("legacy Auth email derivation matches the old SHA-256 account scheme", async () => {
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

test("legacy profile linking uses a display name entered by the user and copies no old data", () => {
  const mapped = createLegacyLinkedProfile({
    uid: "firebase-uid-123",
    displayName: "本人が入力した表示名"
  });
  assert.deepEqual(mapped, {
    uid: "firebase-uid-123",
    displayName: "本人が入力した表示名",
    schemaVersion: 1
  });
  assert.equal(Object.hasOwn(mapped, "userKey"), false);
  assert.equal(Object.hasOwn(mapped, "birthday"), false);
  assert.equal(Object.hasOwn(mapped, "bandId"), false);
});

test("legacy profile linking rejects missing identity or display name", () => {
  assert.throws(() => createLegacyLinkedProfile({
    uid: "",
    displayName: "名前"
  }), /UIDを確認できません/);
  assert.throws(() => createLegacyLinkedProfile({
    uid: "firebase-uid-123",
    displayName: ""
  }), /表示名を1〜80文字/);
  assert.throws(() => createLegacyLinkedProfile({
    uid: "firebase-uid-123",
    displayName: "x".repeat(81)
  }), /表示名を1〜80文字/);
});

import { readFile } from "node:fs/promises";

test("legacy sign-in never uses the passphrase as a Firestore document ID", async () => {
  const authSource = await readFile(new URL("../src/auth.js", import.meta.url), "utf8");
  assert.match(authSource, /signInWithEmailAndPassword\(auth, email, normalizedPassphrase\)/);
  assert.doesNotMatch(authSource, /doc\(db,\s*["']light_users["']/);
  assert.doesNotMatch(authSource, /light_users\//);
});
