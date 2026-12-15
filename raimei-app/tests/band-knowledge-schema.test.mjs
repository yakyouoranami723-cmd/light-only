import test from "node:test";
import assert from "node:assert/strict";
import { createBandKnowledgeRecord } from "../src/band-knowledge-schema.js";

test("band knowledge records retain tags, provenance, certainty and creator", () => {
  assert.deepEqual(createBandKnowledgeRecord({
    uid: "master-1", title: "Mixer setup", details: "Connect input then route to main output.",
    tags: ["PA", "Mixer", "PA"], source: "Equipment manual",
    certainty: "confirmed", validity: "current"
  }), {
    title: "Mixer setup", details: "Connect input then route to main output.",
    tags: ["PA", "Mixer"], source: "Equipment manual",
    certainty: "confirmed", validity: "current", createdByUid: "master-1"
  });
});

test("band knowledge rejects missing source and invalid records", () => {
  assert.throws(() => createBandKnowledgeRecord({ title: "x", details: "y", source: "s" }));
  assert.throws(() => createBandKnowledgeRecord({ uid: "u", title: "", details: "y", source: "s" }));
  assert.throws(() => createBandKnowledgeRecord({ uid: "u", title: "x", details: "y", source: "" }));
  assert.throws(() => createBandKnowledgeRecord({ uid: "u", title: "x", details: "y", source: "s", tags: ["x".repeat(33)] }));
});
