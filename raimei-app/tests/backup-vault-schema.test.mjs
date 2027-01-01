import test from "node:test";
import assert from "node:assert/strict";
import {
  BACKUP_VAULT_CHUNK_LENGTH,
  splitEncryptedBackup,
  joinEncryptedBackupChunks
} from "../src/backup-vault-schema.js";

const metadata = {
  format: "raimei-personal-backup",
  version: 1,
  cipher: "AES-256-GCM",
  kdf: "PBKDF2-SHA-256",
  iterations: 600000
};

test("encrypted vault chunks round-trip with strict owner, order and size checks", () => {
  const envelope = { ...metadata, ciphertext: "x".repeat(BACKUP_VAULT_CHUNK_LENGTH + 17) };
  const serialized = JSON.stringify(envelope);
  const split = splitEncryptedBackup(serialized, "uid-1");
  assert.equal(split.chunks.length, 2);
  const restored = joinEncryptedBackupChunks({
    ownerUid: "uid-1",
    chunks: split.chunks,
    expectedChunkCount: split.chunks.length,
    expectedBytes: split.encryptedBytes,
    ...metadata
  });
  assert.deepEqual(restored, envelope);
});

test("encrypted vault validation rejects wrong owner, missing chunks and modified size", () => {
  const serialized = JSON.stringify({ ...metadata, ciphertext: "abc" });
  const split = splitEncryptedBackup(serialized, "uid-1");
  const args = {
    ownerUid: "uid-1",
    chunks: split.chunks,
    expectedChunkCount: split.chunks.length,
    expectedBytes: split.encryptedBytes,
    ...metadata
  };
  assert.throws(() => joinEncryptedBackupChunks({ ...args, ownerUid: "uid-2" }), /破損/);
  assert.throws(() => joinEncryptedBackupChunks({ ...args, expectedBytes: split.encryptedBytes + 1 }), /サイズ情報/);
  assert.throws(() => joinEncryptedBackupChunks({ ...args, chunks: [] }), /分割数/);
});

test("encrypted vault rejects empty and oversized serialized data", () => {
  assert.throws(() => splitEncryptedBackup("", "uid-1"), /内容/);
  assert.throws(() => splitEncryptedBackup("x".repeat(9 * 1024 * 1024 + 1), "uid-1"), /9MB/);
});
