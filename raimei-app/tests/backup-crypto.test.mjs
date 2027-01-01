import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { encryptBackup, decryptBackup, validateBackupPassphrase } from "../src/backup-crypto.js";

test("encrypted backup round-trips without exposing the original payload", async () => {
  const payload = { format: "raimei-personal-data", uid: "uid-1", note: "private text" };
  const passphrase = "correct horse battery staple";
  const envelope = await encryptBackup(payload, passphrase, webcrypto);
  assert.equal(envelope.cipher, "AES-256-GCM");
  assert.equal(envelope.kdf, "PBKDF2-SHA-256");
  assert.equal(envelope.ciphertext.includes("private text"), false);
  assert.deepEqual(await decryptBackup(envelope, passphrase, webcrypto), payload);
});

test("encrypted backup rejects wrong passphrases and malformed envelopes", async () => {
  const envelope = await encryptBackup({ uid: "uid-1" }, "a sufficiently long passphrase", webcrypto);
  await assert.rejects(() => decryptBackup(envelope, "another sufficiently long passphrase", webcrypto), /復号できません/);
  await assert.rejects(() => decryptBackup({ ...envelope, iterations: 1 }, "a sufficiently long passphrase", webcrypto), /未対応/);
});

test("backup passphrases require a minimum length", () => {
  assert.throws(() => validateBackupPassphrase("short"), /16〜128/);
  assert.equal(validateBackupPassphrase("sixteen characters"), "sixteen characters");
});
