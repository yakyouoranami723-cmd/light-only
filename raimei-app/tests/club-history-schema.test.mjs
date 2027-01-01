import test from "node:test";
import assert from "node:assert/strict";
import { createClubHistoryRecord, describeClubHistoryRecord, normalizeClubHistoryRecord } from "../src/club-history-schema.js";

const valid = {
  category: "live", occurredAt: new Date("2026-06-01T10:00:00.000Z"),
  title: "春ライブ", details: "PA担当として参加した。", source: "部活の活動記録",
  certainty: "confirmed", validity: "historical", tags: ["ライブ", "PA", "PA"]
};

test("club history normalizes date and unique tags", () => {
  const value = normalizeClubHistoryRecord(valid);
  assert.equal(value.occurredAt.toISOString(), valid.occurredAt.toISOString());
  assert.deepEqual(value.tags, ["ライブ", "PA"]);
  assert.equal(value.relatedBandId, null);
});

test("club history requires source and bounded title/details", () => {
  assert.throws(() => normalizeClubHistoryRecord({ ...valid, source: "" }), /出典を入力/);
  assert.throws(() => normalizeClubHistoryRecord({ ...valid, title: "" }), /タイトルを入力/);
  assert.throws(() => normalizeClubHistoryRecord({ ...valid, details: "x".repeat(4001) }), /4000文字以内/);
});

test("club history rejects unknown categories, invalid dates and excess tags", () => {
  assert.throws(() => normalizeClubHistoryRecord({ ...valid, category: "private_chat" }), /種類/);
  assert.throws(() => normalizeClubHistoryRecord({ ...valid, occurredAt: "not-a-date" }), /日付/);
  assert.throws(() => normalizeClubHistoryRecord({ ...valid, tags: Array.from({ length: 11 }, (_, i) => "t" + i) }), /最大10個/);
});

test("related band identifier is bounded and path-safe", () => {
  assert.throws(() => normalizeClubHistoryRecord({ ...valid, relatedBandId: "band-a/unsafe" }), /関連バンドID/);
  assert.equal(normalizeClubHistoryRecord({ ...valid, relatedBandId: "band-a" }).relatedBandId, "band-a");
});

test("creating official history requires an author UID", () => {
  assert.throws(() => createClubHistoryRecord({ ...valid }), /ログイン情報/);
  assert.equal(createClubHistoryRecord({ uid: "manager-uid", ...valid }).createdByUid, "manager-uid");
});

test("club history presentation preserves category, certainty and validity labels", () => {
  assert.deepEqual(
    describeClubHistoryRecord({ category: "live", certainty: "reported", validity: "current" }),
    { category: "ライブ", certainty: "報告", validity: "現在有効" }
  );
  assert.deepEqual(
    describeClubHistoryRecord({ category: "unknown", certainty: "unknown", validity: "unknown" }),
    { category: "その他", certainty: "未確認", validity: "過去の情報" }
  );
});
