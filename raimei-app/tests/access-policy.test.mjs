import test from "node:test";
import assert from "node:assert/strict";
import { getWorkspaceAccess } from "../src/access-policy.js";

test("registered users can use personal areas before club approval", () => {
  assert.deepEqual(getWorkspaceAccess({ hasProfile: true, membershipStatus: "pending" }), {
    personalWorkspace: true, clubWorkspace: false
  });
  assert.deepEqual(getWorkspaceAccess({ hasProfile: true, membershipStatus: null }), {
    personalWorkspace: true, clubWorkspace: false
  });
});

test("club features require both a profile and active membership", () => {
  assert.deepEqual(getWorkspaceAccess({ hasProfile: true, membershipStatus: "active" }), {
    personalWorkspace: true, clubWorkspace: true
  });
  assert.deepEqual(getWorkspaceAccess({ hasProfile: false, membershipStatus: "active" }), {
    personalWorkspace: false, clubWorkspace: false
  });
});
