import test from "node:test";
import assert from "node:assert/strict";
import {
  firebaseConfig,
  isAppCheckConfigured,
  isFirebaseConfigured
} from "../firebase-config.js";

const validFirebaseConfig = {
  apiKey: "public-web-api-key",
  authDomain: "example.firebaseapp.com",
  projectId: "example-project",
  appId: "1:123:web:abc"
};

test("production Firebase configuration remains disabled until all public fields are present", () => {
  assert.equal(isFirebaseConfigured(firebaseConfig), false);
  assert.equal(isFirebaseConfigured({ ...validFirebaseConfig, appId: "" }), false);
  assert.equal(isFirebaseConfigured(validFirebaseConfig), true);
});

test("App Check requires both a valid Firebase app config and a non-empty Enterprise site key", () => {
  assert.equal(isAppCheckConfigured(firebaseConfig), false);
  assert.equal(isAppCheckConfigured({ ...validFirebaseConfig, appCheckSiteKey: "" }), false);
  assert.equal(isAppCheckConfigured({ ...validFirebaseConfig, appCheckSiteKey: "site-key" }), true);
  assert.equal(isAppCheckConfigured({ ...validFirebaseConfig, projectId: "", appCheckSiteKey: "site-key" }), false);
});

test("Firebase config is immutable and contains no server credential fields", () => {
  assert.equal(Object.isFrozen(firebaseConfig), true);
  assert.equal("privateKey" in firebaseConfig, false);
  assert.equal("serviceAccount" in firebaseConfig, false);
});
