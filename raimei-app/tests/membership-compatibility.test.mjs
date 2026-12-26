import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, "..", "src");
const [auth, admin, compat, bands, packageJson] = await Promise.all([
  readFile(path.join(src, "auth.js"), "utf8"),
  readFile(path.join(src, "club-admin.js"), "utf8"),
  readFile(path.join(src, "admin-compat.js"), "utf8"),
  readFile(path.join(src, "bands.js"), "utf8"),
  readFile(path.join(here, "..", "package.json"), "utf8")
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

test("club membership approval uses a manager-authorized transaction", () => {
  const start = admin.indexOf("export async function reviewJoinRequest");
  assert.ok(start >= 0);
  const flow = admin.slice(start);
  assert.match(flow, /const reviewerUid = await assertClubManager\(\)/);
  assert.match(flow, /runTransaction\(db, async \(transaction\)/);
  assert.match(flow, /transaction\.get\(requestRef\)/);
  assert.match(flow, /requestSnapshot\.data\(\)\?\.status !== "pending"/);
  assert.match(flow, /transaction\.update\(requestRef/);
  assert.match(flow, /transaction\.set\(memberRef/);
  assert.match(flow, /status: "active"/);
  assert.match(flow, /createdByUid: reviewerUid/);
});

test("approval never overwrites an existing membership document", () => {
  const start = admin.indexOf("export async function reviewJoinRequest");
  const flow = admin.slice(start);
  assert.match(flow, /transaction\.get\(memberRef\)/);
  assert.match(flow, /decision === "approved" && memberSnapshot\.exists\(\)/);
  assert.match(flow, /既存の所属記録があるため、自動上書きせず停止しました/);
  assert.doesNotMatch(flow, /merge:\s*true/);
});

test("band formation is created only within one approved-request transaction", () => {
  const start = bands.indexOf("export async function reviewBandRequest");
  const end = bands.indexOf("export async function listBands", start);
  assert.ok(start >= 0 && end > start);
  const flow = bands.slice(start, end);
  assert.match(flow, /runTransaction\(db, async \(transaction\)/);
  assert.match(flow, /transaction\.get\(requestRef\)/);
  assert.match(flow, /transaction\.get\(ref\)/);
  assert.match(flow, /sourceRequestId: requestId/);
  assert.match(flow, /transaction\.set\(bandRef/);
  assert.match(flow, /transaction\.update\(requestRef/);
  assert.match(flow, /if \(!snapshot\.exists\(\) \|\| snapshot\.data\(\)\?\.status !== "active"\)/);
});

test("band join approval checks and never overwrites an existing membership", () => {
  const start = bands.indexOf("export async function reviewBandJoinRequest");
  assert.ok(start >= 0);
  const flow = bands.slice(start);
  assert.match(flow, /runTransaction\(db, async \(transaction\)/);
  assert.match(flow, /transaction\.get\(bandMemberRef\)/);
  assert.match(flow, /decision === "approved" && bandMemberSnapshot\.exists\(\)/);
  assert.match(flow, /重複登録を停止しました/);
  assert.match(flow, /transaction\.set\(bandMemberRef/);
  assert.match(flow, /transaction\.update\(requestRef/);
});

test("legacy admin compatibility reads only the signed-in UID's enabled admin grant", () => {
  assert.match(compat, /doc\(db, "light_admins", uid\)/);
  assert.match(compat, /snapshot\.data\(\)\?\.enabled === true/);
  assert.match(compat, /error\?\.code === "permission-denied"/);
  assert.doesNotMatch(compat, /light_users|light_band_members|light_bands|setDoc|updateDoc|deleteDoc/);
});

test("account and club moderation capability state includes the legacy admin grant", () => {
  const start = auth.indexOf("export async function getOwnAccountState");
  assert.ok(start >= 0);
  const flow = auth.slice(start);
  assert.match(flow, /hasLegacyAdminGrant\(user\.uid\)/);
  assert.match(flow, /isSystemAdmin: legacyAdmin \|\|/);
  assert.match(admin, /hasLegacyAdminGrant\(uid\)/);
  assert.match(admin, /legacyAdmin \|\| \(admin\?\.enabled === true/);
});

test("band moderation accepts the same legacy admin bridge without granting legacy members admin rights", () => {
  assert.match(bands, /hasLegacyAdminGrant\(uid\)/);
  assert.match(bands, /if \(!legacyAdmin &&/);
  assert.doesNotMatch(bands, /light_band_members/);
});

test("admin compatibility module is included in the automated syntax check", () => {
  const scripts = JSON.parse(packageJson).scripts;
  assert.match(scripts.check, /node --check src\/admin-compat\.js/);
});
