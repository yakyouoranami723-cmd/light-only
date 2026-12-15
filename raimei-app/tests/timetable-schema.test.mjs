import test from "node:test";
import assert from "node:assert/strict";
import { createTimetableRecord } from "../src/timetable-schema.js";

test("timetable entries require a valid interval and preserve owner", () => {
  const record = createTimetableRecord({
    uid: "teacher-1", title: "PA講習", startAt: "2026-12-20T13:00",
    endAt: "2026-12-20T15:00", location: "視聴覚室", note: "ミキサー基礎"
  });
  assert.equal(record.createdByUid, "teacher-1");
  assert.equal(record.title, "PA講習");
  assert.equal(record.startAt.getHours(), 13);
  assert.equal(record.endAt.getHours(), 15);
});

test("timetable entries reject invalid dates and oversized fields", () => {
  assert.throws(() => createTimetableRecord({ title: "x", startAt: "bad", endAt: "bad" }));
  assert.throws(() => createTimetableRecord({ uid: "u", title: "x", startAt: "2026-12-20T15:00", endAt: "2026-12-20T13:00" }));
  assert.throws(() => createTimetableRecord({ uid: "u", title: "x", startAt: "2026-12-20T13:00", endAt: "2026-12-20T15:00", location: "x".repeat(201) }));
});
