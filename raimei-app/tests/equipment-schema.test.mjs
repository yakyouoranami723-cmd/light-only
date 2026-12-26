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

test("members can prepare bounded correction proposals without assigning review status", async () => {
  const { createEquipmentCorrectionProposal } = await import("../src/equipment-schema.js");
  const proposal = createEquipmentCorrectionProposal({
    uid: "member-1",
    equipmentId: "mixer-1",
    changes: { location: "音響倉庫", status: "maintenance" },
    comment: "保管場所と状態の更新提案"
  });
  assert.deepEqual(proposal.changes, { location: "音響倉庫", status: "maintenance" });
  assert.equal(proposal.proposedByUid, "member-1");
  assert.equal(proposal.status, "pending");
  assert.equal("reviewedByUid" in proposal, false);
});

test("equipment correction proposals reject invalid fields, empty changes and oversized values", async () => {
  const { createEquipmentCorrectionProposal } = await import("../src/equipment-schema.js");
  assert.throws(() => createEquipmentCorrectionProposal({
    uid: "u", equipmentId: "mixer-1", changes: {}
  }));
  assert.throws(() => createEquipmentCorrectionProposal({
    uid: "u", equipmentId: "mixer-1", changes: { createdByUid: "attacker" }
  }));
  assert.throws(() => createEquipmentCorrectionProposal({
    uid: "u", equipmentId: "mixer-1", changes: { name: "" }
  }));
  assert.throws(() => createEquipmentCorrectionProposal({
    uid: "u", equipmentId: "mixer-1", changes: { status: "broken" }
  }));
  assert.throws(() => createEquipmentCorrectionProposal({
    uid: "u", equipmentId: "mixer-1", changes: { notes: "x".repeat(1001) }
  }));
});
