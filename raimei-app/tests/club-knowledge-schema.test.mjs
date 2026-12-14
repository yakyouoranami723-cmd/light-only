import test from "node:test";
import assert from "node:assert/strict";
import { createClubKnowledgeRecord } from "../src/club-knowledge-schema.js";

test("club knowledge retains creator, source, certainty and validity", () => {
  assert.deepEqual(createClubKnowledgeRecord({
    uid: "teacher-uid", title: "PA基礎", details: "入力から出力までの信号経路",
    tags: ["PA", "機材", "PA"], source: "講習会", certainty: "confirmed", validity: "current"
  }), {
    title: "PA基礎", details: "入力から出力までの信号経路", tags: ["PA", "機材"],
    source: "講習会", certainty: "confirmed", validity: "current", createdByUid: "teacher-uid"
  });
});

test("club knowledge rejects missing owner, oversized content and invalid tags", () => {
  assert.throws(() => createClubKnowledgeRecord({ title: "x", details: "y" }));
  assert.throws(() => createClubKnowledgeRecord({ uid: "u", title: "", details: "y" }));
  assert.throws(() => createClubKnowledgeRecord({ uid: "u", title: "x", details: "y".repeat(4001) }));
  assert.throws(() => createClubKnowledgeRecord({ uid: "u", title: "x", details: "y", tags: ["t".repeat(33)] }));
  assert.throws(() => createClubKnowledgeRecord({ uid: "u", title: "x", details: "y", source: " " }));
});
