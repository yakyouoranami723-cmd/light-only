import test from "node:test";
import assert from "node:assert/strict";
import { createAnnouncementRecord } from "../src/announcement-schema.js";

test("announcement records include creator and a valid priority", () => {
  assert.deepEqual(createAnnouncementRecord({
    uid: "teacher-1", title: "ライブ前日確認", body: "集合時間と担当を確認してください。", priority: "P1"
  }), {
    title: "ライブ前日確認", body: "集合時間と担当を確認してください。",
    priority: "P1", createdByUid: "teacher-1"
  });
});

test("announcement records reject missing owner, empty text and invalid priority", () => {
  assert.throws(() => createAnnouncementRecord({ title: "x", body: "y" }));
  assert.throws(() => createAnnouncementRecord({ uid: "u", title: "", body: "y" }));
  assert.throws(() => createAnnouncementRecord({ uid: "u", title: "x", body: " " }));
  assert.throws(() => createAnnouncementRecord({ uid: "u", title: "x", body: "y", priority: "P9" }));
});
