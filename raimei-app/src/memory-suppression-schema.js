export const MEMORY_SUPPRESSION_SCHEMA_VERSION = 1;
export const MEMORY_SUPPRESSION_REASONS = Object.freeze(["user_request"]);
export const MEMORY_SUPPRESSION_STATUSES = Object.freeze(["active", "restored"]);

export function isSafeFirestoreDocumentId(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 128 &&
    value !== "." && value !== ".." && !/^__.*__$/.test(value) &&
    !/[\/\u0000-\u001f\u007f]/.test(value);
}

export function assertUniqueActiveSuppressionTargets(suppressions, targetField = "targetMemoryId") {
  if (!Array.isArray(suppressions)) throw new Error("参照抑制の一覧が不正です。");
  const activeTargets = new Set();
  for (const suppression of suppressions) {
    if (!suppression || suppression.status !== "active") continue;
    const targetId = suppression[targetField];
    if (!isSafeFirestoreDocumentId(targetId)) {
      throw new Error("有効な参照抑制の対象IDが不正です。");
    }
    if (activeTargets.has(targetId)) {
      throw new Error("同じ記憶に有効な参照抑制が複数あります。誤った記憶状態を復元しないため、操作を停止しました。");
    }
    activeTargets.add(targetId);
  }
  return true;
}

export function assertSuppressionIdentityPreserved({
  sourceMemoryId, destinationMemoryId, activeSuppressionIds = new Set(),
  suppressionTargetIds = activeSuppressionIds
}) {
  if (suppressionTargetIds.has(sourceMemoryId) && destinationMemoryId !== sourceMemoryId) {
    throw new Error("参照抑制の履歴がある記憶IDを別IDへ割り当てる必要があります。履歴を別の記憶へ誤適用しないため、記憶の復元を停止しました。");
  }
}

export function resolveSuppressionTargetMemoryId({
  targetMemoryId, sourceIdMap = new Map(), destinationMemoryIds = new Set()
}) {
  const mapped = sourceIdMap.get(targetMemoryId);
  if (mapped) return mapped;
  if (destinationMemoryIds.has(targetMemoryId)) {
    throw new Error("バックアップに対象の記憶本体がなく、復元先に同じIDの別記憶が存在します。誤った記憶を除外しないため、参照抑制の復元を停止しました。");
  }
  return targetMemoryId;
}

export function assertUniqueActiveSuppressionTargets(suppressions) {
  const activeByTarget = new Map();
  for (const suppression of suppressions) {
    if (suppression?.status !== "active") continue;
    const targetId = suppression.targetMemoryRecordId;
    const eventId = suppression.sourceSuppressionId;
    if (!isSafeFirestoreDocumentId(targetId) || !isSafeFirestoreDocumentId(eventId)) {
      throw new Error("有効な参照抑制の対象IDまたは記録IDが不正です。");
    }
    const previous = activeByTarget.get(targetId);
    if (previous && previous !== eventId) {
      throw new Error("バックアップに同じ記憶を対象とする有効な参照抑制が複数あります。誤った抑制状態を作らないため、復元を停止しました。");
    }
    activeByTarget.set(targetId, eventId);
  }
  return activeByTarget;
}

export function createMemorySuppressionStateRecord({
  uid, targetMemoryId, activeSuppressionId = null, status = "restored"
}) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  if (!isSafeFirestoreDocumentId(targetMemoryId)) throw new Error("対象の記憶IDが不正です。");
  if (!["active", "restored"].includes(status)) throw new Error("抑制状態が不正です。");
  if (status === "active" && !isSafeFirestoreDocumentId(activeSuppressionId)) {
    throw new Error("有効な抑制記録IDが不正です。");
  }
  if (status === "restored" && activeSuppressionId !== null) {
    throw new Error("解除済みの状態に有効な抑制記録IDは設定できません。");
  }
  return {
    ownerUid: uid,
    targetMemoryId,
    activeSuppressionId,
    status,
    schemaVersion: 1
  };
}

export function createMemorySuppressionRecord({
  uid, targetMemoryId, targetSchemaVersion = 1, reasonCode = "user_request", status = "active"
}) {
  if (!uid) throw new Error("ログイン状態を確認できません。");
  if (!isSafeFirestoreDocumentId(targetMemoryId)) throw new Error("対象の記憶IDが不正です。");
  if (![1, 2].includes(targetSchemaVersion)) throw new Error("対象の記憶形式が不正です。");
  if (!MEMORY_SUPPRESSION_REASONS.includes(reasonCode)) throw new Error("抑制理由が不正です。");
  if (!MEMORY_SUPPRESSION_STATUSES.includes(status)) throw new Error("抑制状態が不正です。");
  return { ownerUid: uid, targetMemoryId, targetSchemaVersion, reasonCode, status, schemaVersion: 1 };
}

// Imported owner metadata is never trusted. The active account owns the restored record.
export function restoreMemorySuppressionRecord({ uid, suppression }) {
  if (!suppression || typeof suppression !== "object" || suppression.schemaVersion !== 1) {
    throw new Error("復元する抑制記録が不正です。");
  }
  return createMemorySuppressionRecord({
    uid,
    targetMemoryId: suppression.targetMemoryRecordId,
    targetSchemaVersion: suppression.targetSchemaVersion,
    reasonCode: suppression.reasonCode,
    status: suppression.status
  });
}
