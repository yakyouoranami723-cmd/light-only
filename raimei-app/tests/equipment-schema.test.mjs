import test from "node:test";
import assert from "node:assert/strict";
import { createEquipmentRecord } from "../src/equipment-schema.js";

test("equipment record has owner and bounded operational metadata", () => {
  const item = createEquipmentRecord({
    uid: "master-1", name: "Main Mixer", category: "PA",
    manufacturer: "Example", model: "MX-8", location: "音響倉庫",
    notes: "貸出前に状態確認"
  });
  assert.equal(item.createdByUid, "master-1");
  assert.equal(item.updatedByUid, "master-1");
  assert.equal(item.status, "available");
});

test("equipment record rejects invalid owner, fields and status", () => {
  assert.throws(() => createEquipmentRecord({ name: "x", category: "PA" }));
  assert.throws(() => createEquipmentRecord({ uid: "u", name: "", category: "PA" }));
  assert.throws(() => createEquipmentRecord({ uid: "u", name: "x", category: "" }));
  assert.throws(() => createEquipmentRecord({ uid: "u", name: "x", category: "PA", status: "working" }));
});
