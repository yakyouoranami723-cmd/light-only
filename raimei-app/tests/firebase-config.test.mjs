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

test("existing light-65413 public Web App configuration is populated", () => {
  assert.equal(isFirebaseConfigured(firebaseConfig), true);
  assert.equal(firebaseConfig.projectId, "light-65413");
  assert.equal(firebaseConfig.authDomain, "light-65413.firebaseapp.com");
  assert.equal(firebaseConfig.appId, "1:116819261632:web:9d9144aa125a55371d5525");
  assert.ok(firebaseConfig.apiKey.length > 20);
  assert.equal(isFirebaseConfigured({ ...validFirebaseConfig, appId: "" }), false);
  assert.equal(isFirebaseConfigured(validFirebaseConfig), true);
});

test("App Check remains off until an Enterprise site key has been verified", () => {
  assert.equal(firebaseConfig.appCheckSiteKey, "");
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
