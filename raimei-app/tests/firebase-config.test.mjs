import test from "node:test";
import assert from "node:assert/strict";
import { firebaseConfig, isFirebaseConfigured } from "../firebase-config.js";

test("Firebase is disabled while the Web App configuration is deliberately blank", () => {
  assert.equal(isFirebaseConfigured(), false);
  assert.equal(firebaseConfig.projectId, "");
});

test("the existing light-65413 project is accepted when its Web App config is supplied", () => {
  assert.equal(isFirebaseConfigured({
    apiKey: "public-web-api-key",
    authDomain: "light-65413.firebaseapp.com",
    projectId: "light-65413",
    appId: "1:116819261632:web:example"
  }), true);
});

test("incomplete or whitespace-only Firebase configuration is rejected", () => {
  assert.equal(isFirebaseConfigured({
    apiKey: "public-web-api-key",
    authDomain: "light-65413.firebaseapp.com",
    projectId: "light-65413",
    appId: ""
  }), false);
  assert.equal(isFirebaseConfigured({
    apiKey: " ",
    authDomain: "light-65413.firebaseapp.com",
    projectId: "light-65413",
    appId: "app-id"
  }), false);
});
