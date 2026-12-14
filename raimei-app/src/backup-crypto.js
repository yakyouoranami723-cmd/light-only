export const BACKUP_FORMAT = "raimei-personal-backup";
export const BACKUP_VERSION = 1;
export const BACKUP_KDF = "PBKDF2-SHA-256";
export const BACKUP_CIPHER = "AES-256-GCM";
export const BACKUP_ITERATIONS = 600000;
export const BACKUP_MAX_PLAINTEXT_BYTES = 8 * 1024 * 1024;
export const BACKUP_MAX_ENVELOPE_BYTES = 12 * 1024 * 1024;
export const BACKUP_PASSPHRASE_MIN = 12;
export const BACKUP_PASSPHRASE_MAX = 128;

const ADDITIONAL_DATA = new TextEncoder().encode(BACKUP_FORMAT + ":" + BACKUP_VERSION);

function requireCrypto(cryptoApi) {
  if (!cryptoApi?.subtle || typeof cryptoApi.getRandomValues !== "function") {
    throw new Error("このブラウザでは安全な暗号化バックアップを利用できません。");
  }
  return cryptoApi;
}

export function validateBackupPassphrase(passphrase) {
  if (typeof passphrase !== "string" ||
      passphrase.length < BACKUP_PASSPHRASE_MIN ||
      passphrase.length > BACKUP_PASSPHRASE_MAX) {
    throw new Error("バックアップ用パスフレーズは12〜128文字で設定してください。");
  }
  return passphrase;
}

function bytesToBase64(bytes) {
  let binary = "";
  const step = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += step) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + step, bytes.length)));
  }
  return btoa(binary);
}

function base64ToBytes(value) {
  if (typeof value !== "string" || value.length > Math.ceil(BACKUP_MAX_ENVELOPE_BYTES * 4 / 3) + 16) {
    throw new Error("バックアップファイルのサイズまたは形式が不正です。");
  }
  let binary;
  try {
    binary = atob(value);
  } catch {
    throw new Error("バックアップファイルの暗号データが壊れています。");
  }
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function deriveEncryptionKey(passphrase, salt, cryptoApi) {
  const material = await cryptoApi.subtle.importKey(
    "raw",
    new TextEncoder().encode(validateBackupPassphrase(passphrase)),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return cryptoApi.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: BACKUP_ITERATIONS, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptBackup(payload, passphrase, cryptoApi = globalThis.crypto) {
  const crypto = requireCrypto(cryptoApi);
  validateBackupPassphrase(passphrase);
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  if (!plaintext.length || plaintext.length > BACKUP_MAX_PLAINTEXT_BYTES) {
    throw new Error("バックアップ対象が上限8MBを超えています。不要な資料を整理してください。");
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveEncryptionKey(passphrase, salt, crypto);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: ADDITIONAL_DATA, tagLength: 128 },
    key,
    plaintext
  ));
  if (ciphertext.length > BACKUP_MAX_ENVELOPE_BYTES) {
    throw new Error("暗号化後のバックアップが上限を超えています。");
  }

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    kdf: BACKUP_KDF,
    iterations: BACKUP_ITERATIONS,
    cipher: BACKUP_CIPHER,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    payloadBytes: plaintext.length,
    ciphertext: bytesToBase64(ciphertext)
  };
}

export async function decryptBackup(envelope, passphrase, cryptoApi = globalThis.crypto) {
  const crypto = requireCrypto(cryptoApi);
  validateBackupPassphrase(passphrase);
  if (!envelope || envelope.format !== BACKUP_FORMAT || envelope.version !== BACKUP_VERSION ||
      envelope.kdf !== BACKUP_KDF || envelope.cipher !== BACKUP_CIPHER ||
      envelope.iterations !== BACKUP_ITERATIONS ||
      !Number.isInteger(envelope.payloadBytes) || envelope.payloadBytes < 1 ||
      envelope.payloadBytes > BACKUP_MAX_PLAINTEXT_BYTES) {
    throw new Error("このバックアップ形式は未対応か、ファイルが破損しています。");
  }

  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  if (salt.length !== 16 || iv.length !== 12 ||
      ciphertext.length < 17 || ciphertext.length > BACKUP_MAX_ENVELOPE_BYTES) {
    throw new Error("バックアップの暗号ヘッダーが不正です。");
  }

  try {
    const key = await deriveEncryptionKey(passphrase, salt, crypto);
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv, additionalData: ADDITIONAL_DATA, tagLength: 128 },
      key,
      ciphertext
    );
    const bytes = new Uint8Array(plaintext);
    if (bytes.length !== envelope.payloadBytes) throw new Error("payload size mismatch");
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error("復号できませんでした。パスフレーズが違うか、バックアップが破損しています。");
  }
}
