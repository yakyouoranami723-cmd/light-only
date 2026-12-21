import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, "..", "src");
const [auth, admin] = await Promise.all([
  readFile(path.join(src, "auth.js"), "utf8"),
  readFile(path.join(src, "club-admin.js"), "utf8")
]);

test("legacy sign-in reuses Auth identity without reading legacy profile or membership paths", () => {
  const start = auth.indexOf("export async function signInLegacyAccount");
  const end = auth.indexOf("export async function signInAccount", start);
  assert.ok(start >= 0 && end > start);
  const flow = auth.slice(start, end);
  assert.match(flow, /signInWithEmailAndPassword\(auth, email, normalizedPassphrase\)/);
  assert.match(flow, /doc\(db, "users", credential\.user\.uid\)/);
  assert.doesNotMatch(flow, /light_users|light_band_members|light_bands|clubs/);
});

test("a legacy user must submit a separate pending club request", () => {
  const start = auth.indexOf("export async function submitClubJoinRequest");
  const end = auth.indexOf("export async function getOwnAccountState", start);
  assert.ok(start >= 0 && end > start);
  const flow = auth.slice(start, end);
  assert.match(flow, /"join_requests", user\.uid/);
  assert.match(flow, /status: "pending"/);
  assert.match(flow, /memberSnapshot\.data\(\)\?\.status === "active"/);
  assert.doesNotMatch(flow, /setDoc\(memberRef|updateDoc\(memberRef/);
});

test("only a club manager can approve a pending request into active membership", () => {
  const start = admin.indexOf("export async function reviewJoinRequest");
  assert.ok(start >= 0);
  const flow = admin.slice(start);
  assert.match(flow, /const reviewerUid = await assertClubManager\(\)/);
  assert.match(flow, /requestSnapshot\.data\(\)\?\.status !== "pending"/);
  assert.match(flow, /if \(decision === "approved"\)/);
  assert.match(flow, /status: "active"/);
  assert.match(flow, /batch\.set\(memberRef, memberData, \{ merge: true \}\)/);
});


test("approval never overwrites an existing membership document", () => {
  assert.match(admin, /const memberSnapshot = await getDoc\(memberRef\)/);
  assert.match(admin, /decision === "approved" && memberSnapshot\.exists\(\)/);
  assert.match(admin, /既存の所属記録があるため、自動上書きせず停止しました/);
  assert.match(admin, /batch\.set\(memberRef, memberData\);/);
  assert.doesNotMatch(admin, /batch\.set\(memberRef, memberData, \{ merge: true \}\)/);
});
