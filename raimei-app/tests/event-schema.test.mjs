import test from "node:test";
import assert from "node:assert/strict";
import { createBandEventRecord } from "../src/event-schema.js";

test("band event record stores type, date, source and creator", () => {
  const record = createBandEventRecord({
    uid: "master-1", type: "live", title: "冬ライブ",
    occurredAt: "2026-12-24T17:00", location: "体育館",
    summary: "初ライブの記録", source: "顧問確認済み"
  });
  assert.equal(record.type, "live");
  assert.equal(record.title, "冬ライブ");
  assert.equal(record.createdByUid, "master-1");
  assert.equal(record.source, "顧問確認済み");
});

test("band events reject invalid type, date, missing source and oversized text", () => {
  assert.throws(() => createBandEventRecord({ title: "x", occurredAt: "2026-12-01" }));
  assert.throws(() => createBandEventRecord({ uid: "u", title: "x", type: "invalid", occurredAt: "2026-12-01", source: "manual" }));
  assert.throws(() => createBandEventRecord({ uid: "u", title: "x", occurredAt: "bad", source: "manual" }));
  assert.throws(() => createBandEventRecord({ uid: "u", title: "x", occurredAt: "2026-12-01", source: "" }));
  assert.throws(() => createBandEventRecord({ uid: "u", title: "x", occurredAt: "2026-12-01", source: "manual", summary: "x".repeat(4001) }));
});
