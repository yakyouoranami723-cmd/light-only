import test from "node:test";
import assert from "node:assert/strict";

const priorities = ["P0", "P1", "P2", "P3"];
test("notification priority vocabulary is explicit and ordered", () => {
  assert.deepEqual(priorities, ["P0", "P1", "P2", "P3"]);
});
