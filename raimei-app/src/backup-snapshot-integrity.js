export function sameBackupTimestamp(left, right) {
  if (left == null || right == null) return false;

  if (typeof left.isEqual === "function") {
    try {
      return left.isEqual(right);
    } catch {
      return false;
    }
  }
  if (typeof right.isEqual === "function") {
    try {
      return right.isEqual(left);
    } catch {
      return false;
    }
  }

  if (left instanceof Date && right instanceof Date) {
    return Number.isFinite(left.getTime()) && left.getTime() === right.getTime();
  }

  if (typeof left === "string" && typeof right === "string") {
    const leftTime = Date.parse(left);
    const rightTime = Date.parse(right);
    return Number.isFinite(leftTime) && Number.isFinite(rightTime) && leftTime === rightTime;
  }

  if (Number.isInteger(left.seconds) && Number.isInteger(left.nanoseconds) &&
      Number.isInteger(right.seconds) && Number.isInteger(right.nanoseconds) &&
      left.nanoseconds >= 0 && left.nanoseconds < 1_000_000_000 &&
      right.nanoseconds >= 0 && right.nanoseconds < 1_000_000_000) {
    return left.seconds === right.seconds && left.nanoseconds === right.nanoseconds;
  }

  return false;
}

export function sameBackupCollectionSnapshot(before, after) {
  try {
    if (!before || !after ||
        !Array.isArray(before.docs) || !Array.isArray(after.docs) ||
        !Number.isInteger(before.size) || !Number.isInteger(after.size) ||
        before.size !== after.size ||
        before.docs.length !== before.size ||
        after.docs.length !== after.size) {
      return false;
    }

    const afterById = new Map();
    for (const item of after.docs) {
      if (!item || typeof item.id !== "string" || !item.id ||
          typeof item.data !== "function" || afterById.has(item.id)) {
        return false;
      }
      afterById.set(item.id, item);
    }

    if (afterById.size !== before.docs.length) return false;

    const beforeIds = new Set();
    for (const item of before.docs) {
      if (!item || typeof item.id !== "string" || !item.id ||
          typeof item.data !== "function" || beforeIds.has(item.id)) {
        return false;
      }
      beforeIds.add(item.id);
      const latest = afterById.get(item.id);
      if (!latest || !sameBackupTimestamp(item.data()?.updatedAt, latest.data()?.updatedAt)) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}
