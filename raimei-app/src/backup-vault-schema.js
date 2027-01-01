export const BACKUP_VAULT_CHUNK_LENGTH = 300000;
export const BACKUP_VAULT_MAX_CHUNKS = 40;
export const BACKUP_VAULT_MAX_BYTES = 9 * 1024 * 1024;

export function splitEncryptedBackup(serialized, ownerUid) {
  if (typeof serialized !== "string" || !serialized || !ownerUid) {
    throw new Error("暗号化バックアップの内容または所有者を確認できません。");
  }
  const byteLength = new TextEncoder().encode(serialized).length;
  if (byteLength > BACKUP_VAULT_MAX_BYTES) {
    throw new Error("暗号化バックアップがFirestore保存上限9MBを超えています。ファイル保存を利用してください。");
  }
  const chunks = [];
  for (let offset = 0; offset < serialized.length; offset += BACKUP_VAULT_CHUNK_LENGTH) {
    chunks.push({
      ownerUid,
      index: chunks.length,
      data: serialized.slice(offset, offset + BACKUP_VAULT_CHUNK_LENGTH)
    });
  }
  if (!chunks.length || chunks.length > BACKUP_VAULT_MAX_CHUNKS) {
    throw new Error("暗号化バックアップの分割数が上限を超えています。");
  }
  return { encryptedBytes: byteLength, chunks };
}

export function joinEncryptedBackupChunks({
  ownerUid, chunks, expectedChunkCount, expectedBytes, format, version, cipher, kdf, iterations
}) {
  if (!ownerUid || !Array.isArray(chunks) ||
      !Number.isInteger(expectedChunkCount) || expectedChunkCount < 1 ||
      expectedChunkCount > BACKUP_VAULT_MAX_CHUNKS ||
      chunks.length !== expectedChunkCount ||
      !Number.isInteger(expectedBytes) || expectedBytes < 1 ||
      expectedBytes > BACKUP_VAULT_MAX_BYTES) {
    throw new Error("バックアップの分割数またはサイズが不正です。");
  }
  const serialized = chunks.map((chunk, index) => {
    if (!chunk || chunk.ownerUid !== ownerUid || chunk.index !== index ||
        typeof chunk.data !== "string" || !chunk.data ||
        chunk.data.length > BACKUP_VAULT_CHUNK_LENGTH) {
      throw new Error("バックアップの分割データが破損しています。");
    }
    return chunk.data;
  }).join("");
  if (new TextEncoder().encode(serialized).length !== expectedBytes) {
    throw new Error("バックアップのサイズ情報が一致しません。");
  }
  let envelope;
  try {
    envelope = JSON.parse(serialized);
  } catch {
    throw new Error("バックアップのJSON形式が壊れています。");
  }
  if (!envelope || envelope.format !== format || envelope.version !== version ||
      envelope.cipher !== cipher || envelope.kdf !== kdf ||
      envelope.iterations !== iterations) {
    throw new Error("バックアップの暗号ヘッダーが一致しません。");
  }
  return envelope;
}
