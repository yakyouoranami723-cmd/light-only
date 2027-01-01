import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { webcrypto } from "node:crypto";
import {
  createLegacyLinkedProfile,
  deriveLegacyAuthEmail,
  normalizeLegacyPassphrase
} from "../src/legacy-auth.js";

test("legacy passphrases keep the exact old validation limits", () => {
  assert.equal(normalizeLegacyPassphrase("lx-0123456789abcdef"), "lx-0123456789abcdef");
  assert.throws(() => normalizeLegacyPassphrase("short"), /12〜128文字/);
  assert.throws(() => normalizeLegacyPassphrase("x".repeat(129)), /12〜128文字/);
  assert.throws(() => normalizeLegacyPassphrase("lx-0123456789/abc"), /12〜128文字/);
  assert.throws(() => normalizeLegacyPassphrase("lx-0123456789\\abc"), /12〜128文字/);
});

test("legacy Auth email derivation matches the existing SHA-256 scheme", async () => {
  const passphrase = "lx-0123456789abcdef";
  const digest = await webcrypto.subtle.digest("SHA-256", new TextEncoder().encode(passphrase));
  const hash = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  assert.equal(await deriveLegacyAuthEmail(passphrase, webcrypto),
    "student-" + hash + "@light-65413.firebaseapp.com");
});

test("linked profile carries only the Auth UID and a newly entered display name", () => {
  const linked = createLegacyLinkedProfile({ uid: "auth-uid", displayName: "本人入力" });
  assert.deepEqual(linked, { uid: "auth-uid", displayName: "本人入力", schemaVersion: 1 });
  for (const key of ["passphrase", "userKey", "birthday", "bandId", "memories"]) {
    assert.equal(Object.hasOwn(linked, key), false);
  }
});

test("legacy sign-in never persists the passphrase or uses legacy identifiers as Firestore paths", async () => {
  const source = await readFile(new URL("../src/auth.js", import.meta.url), "utf8");
  assert.match(source, /signInWithEmailAndPassword\(auth, email, normalizedPassphrase\)/);
  assert.match(source, /doc\(db, "users", credential\.user\.uid\)/);
  assert.doesNotMatch(source, /doc\(db,\s*"light_users"/);
  assert.doesNotMatch(source, /doc\(db,\s*"users",\s*normalizedPassphrase/);
  assert.doesNotMatch(source, /setDoc\([^;]*passphrase/s);
});
