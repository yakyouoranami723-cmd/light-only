import test from "node:test";
import assert from "node:assert/strict";
import { validateDisplayName, validateEmail, validateJoinMessage, validatePassword } from "../src/validation.js";

test("email validation rejects malformed and oversized values", () => {
  assert.equal(validateEmail("student@example.jp"), true);
  assert.equal(validateEmail("not-an-email"), false);
  assert.equal(validateEmail("a".repeat(250) + "@example.jp"), false);
});

test("password validation enforces the configured length range", () => {
  assert.equal(validatePassword("12345678"), true);
  assert.equal(validatePassword("short"), false);
  assert.equal(validatePassword("x".repeat(129)), false);
});

test("display names are required and bounded", () => {
  assert.equal(validateDisplayName("Light User"), true);
  assert.equal(validateDisplayName("   "), false);
  assert.equal(validateDisplayName("x".repeat(81)), false);
});

test("join request messages are bounded", () => {
  assert.equal(validateJoinMessage("よろしくお願いします"), true);
  assert.equal(validateJoinMessage("x".repeat(1001)), false);
});
