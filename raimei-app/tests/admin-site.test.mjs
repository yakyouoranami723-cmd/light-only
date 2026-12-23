import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import {
  assertRaimeiAdminSiteManager,
  listRaimeiAdminJoinRequests,
  reviewRaimeiAdminJoinRequest
} from "../src/admin-site.js";

const ADMIN_UID = "system-admin-uid";
const TEACHER_UID = "teacher-uid";
const USER_UID = "applicant-uid";
const SERVER_TIMESTAMP = Object.freeze({ serverTimestamp: true });

function makeSnapshot(data) {
  return {
    exists: () => data !== null,
    data: () => data
  };
}

function makeHarness({
  uid = ADMIN_UID,
  adminDoc = { uid: ADMIN_UID, role: "system_admin", enabled: true },
  memberDoc = null,
  requestDoc = { userUid: USER_UID, displayName: "申請者", message: "参加希望", status: "pending" },
  existingMemberDoc = null,
  listedRequests = [{ id: USER_UID, data: requestDoc }]
} = {}) {
  const documents = new Map([
    ["system_admins/" + uid, adminDoc],
    ["clubs/light-music-club/members/" + uid, memberDoc],
    ["clubs/light-music-club/join_requests/" + USER_UID, requestDoc],
    ["clubs/light-music-club/members/" + USER_UID, existingMemberDoc]
  ]);
  const calls = { reads: [], query: null, writes: [] };

  const deps = {
    db: { fake: true },
    auth: { currentUser: uid ? { uid } : null },
    clubId: "light-music-club",
    doc: (_db, ...segments) => segments.join("/"),
    getDoc: async (ref) => {
      calls.reads.push(ref);
      return makeSnapshot(documents.has(ref) ? documents.get(ref) : null);
    },
    collection: (_db, ...segments) => segments.join("/"),
    where: (...args) => ({ kind: "where", args }),
    query: (collectionRef, constraint) => {
      calls.query = { collectionRef, constraint };
      return calls.query;
    },
    getDocs: async () => ({
      docs: listedRequests.map((item) => ({
        id: item.id,
        data: () => item.data
      }))
    }),
    serverTimestamp: () => SERVER_TIMESTAMP,
    runTransaction: async (_db, callback) => {
      const transaction = {
        get: async (ref) => makeSnapshot(documents.has(ref) ? documents.get(ref) : null),
        update: (ref, data) => calls.writes.push({ type: "update", ref, data }),
        set: (ref, data) => calls.writes.push({ type: "set", ref, data })
      };
      await callback(transaction);
    }
  };
  return { deps, calls };
}

test("only an enabled system admin or active teacher/club_admin can use the standalone management site", async () => {
  const admin = makeHarness();
  assert.equal(await assertRaimeiAdminSiteManager(admin.deps), ADMIN_UID);

  const teacher = makeHarness({
    uid: TEACHER_UID,
    adminDoc: null,
    memberDoc: { uid: TEACHER_UID, role: "teacher", status: "active" }
  });
  assert.equal(await assertRaimeiAdminSiteManager(teacher.deps), TEACHER_UID);

  const inactiveTeacher = makeHarness({
    uid: TEACHER_UID,
    adminDoc: null,
    memberDoc: { uid: TEACHER_UID, role: "teacher", status: "inactive" }
  });
  await assert.rejects(assertRaimeiAdminSiteManager(inactiveTeacher.deps), /管理者権限がありません/);
});

test("an enabled legacy system admin can use the management site without a teacher account", async () => {
  const legacyAdmin = makeHarness({ adminDoc: null });
  legacyAdmin.deps.getDoc = async (ref) => {
    if (ref === "light_admins/" + ADMIN_UID) return makeSnapshot({ enabled: true, role: "system_admin" });
    return makeSnapshot(null);
  };
  assert.equal(await assertRaimeiAdminSiteManager(legacyAdmin.deps), ADMIN_UID);

  const legacyAdminWithoutRole = makeHarness({ adminDoc: null });
  legacyAdminWithoutRole.deps.getDoc = async (ref) => {
    if (ref === "light_admins/" + ADMIN_UID) return makeSnapshot({ enabled: true });
    return makeSnapshot(null);
  };
  assert.equal(await assertRaimeiAdminSiteManager(legacyAdminWithoutRole.deps), ADMIN_UID);
});

test("a disabled legacy admin grant is not accepted", async () => {
  const disabledLegacyAdmin = makeHarness({ adminDoc: null });
  disabledLegacyAdmin.deps.getDoc = async (ref) => {
    if (ref === "light_admins/" + ADMIN_UID) return makeSnapshot({ enabled: false, role: "system_admin" });
    return makeSnapshot(null);
  };
  await assert.rejects(assertRaimeiAdminSiteManager(disabledLegacyAdmin.deps), /管理者権限がありません/);
});

test("an ordinary member or disabled system admin cannot use the management site", async () => {
  const member = makeHarness({
    uid: USER_UID,
    adminDoc: null,
    memberDoc: { uid: USER_UID, role: "member", status: "active" }
  });
  await assert.rejects(assertRaimeiAdminSiteManager(member.deps), /管理者権限がありません/);

  const disabledAdmin = makeHarness({
    adminDoc: { uid: ADMIN_UID, role: "system_admin", enabled: false }
  });
  await assert.rejects(assertRaimeiAdminSiteManager(disabledAdmin.deps), /管理者権限がありません/);
});

test("manager sees only pending join requests in the new club schema", async () => {
  const { deps, calls } = makeHarness();
  const result = await listRaimeiAdminJoinRequests(deps);

  assert.equal(result.reviewerUid, ADMIN_UID);
  assert.deepEqual(result.requests.map((request) => request.uid), [USER_UID]);
  assert.deepEqual(calls.query.constraint.args, ["status", "==", "pending"]);
  assert.equal(calls.query.collectionRef, "clubs/light-music-club/join_requests");
});

test("approval atomically updates the request and creates the matching member without overwriting", async () => {
  const { deps, calls } = makeHarness();
  await reviewRaimeiAdminJoinRequest(deps, { uid: USER_UID, decision: "approved" });

  assert.equal(calls.writes.length, 2);
  const requestWrite = calls.writes.find((write) => write.type === "update");
  const memberWrite = calls.writes.find((write) => write.type === "set");
  assert.equal(requestWrite.ref, "clubs/light-music-club/join_requests/" + USER_UID);
  assert.equal(requestWrite.data.status, "approved");
  assert.equal(requestWrite.data.reviewedByUid, ADMIN_UID);
  assert.equal(requestWrite.data.reviewedAt, SERVER_TIMESTAMP);
  assert.equal(memberWrite.ref, "clubs/light-music-club/members/" + USER_UID);
  assert.deepEqual(memberWrite.data, {
    uid: USER_UID,
    displayName: "申請者",
    role: "member",
    status: "active",
    createdByUid: ADMIN_UID,
    createdAt: SERVER_TIMESTAMP,
    updatedAt: SERVER_TIMESTAMP
  });
});

test("a conflicting existing membership blocks approval without writes", async () => {
  const { deps, calls } = makeHarness({
    existingMemberDoc: { uid: USER_UID, role: "member", status: "active" }
  });
  await assert.rejects(
    reviewRaimeiAdminJoinRequest(deps, { uid: USER_UID, decision: "approved" }),
    /自動上書きせず停止/
  );
  assert.deepEqual(calls.writes, []);
});

test("rejection updates only the request and never creates membership", async () => {
  const { deps, calls } = makeHarness();
  await reviewRaimeiAdminJoinRequest(deps, { uid: USER_UID, decision: "rejected", note: "内容確認" });
  assert.equal(calls.writes.length, 1);
  assert.equal(calls.writes[0].type, "update");
  assert.equal(calls.writes[0].data.status, "rejected");
  assert.equal(calls.writes[0].data.reviewNote, "内容確認");
});

test("missing, already-reviewed, or invalid requests fail closed", async () => {
  const missing = makeHarness({ requestDoc: null });
  await assert.rejects(
    reviewRaimeiAdminJoinRequest(missing.deps, { uid: USER_UID, decision: "approved" }),
    /既に処理済みか、存在しません/
  );

  const reviewed = makeHarness({
    requestDoc: { userUid: USER_UID, displayName: "申請者", status: "approved" }
  });
  await assert.rejects(
    reviewRaimeiAdminJoinRequest(reviewed.deps, { uid: USER_UID, decision: "rejected" }),
    /既に処理済みか、存在しません/
  );

  const invalid = makeHarness();
  await assert.rejects(
    reviewRaimeiAdminJoinRequest(invalid.deps, { uid: USER_UID, decision: "pending" }),
    /不正/
  );
});

test("the standalone admin page contains the new-schema membership queue without a student profile gate", () => {
  const html = readFileSync(new URL("../../admin.html", import.meta.url), "utf8");
  assert.match(html, /id="raimeiMembershipAdmin"/);
  assert.match(html, /id="loadRaimeiJoinRequestsBtn"/);
  assert.match(html, /id="raimeiJoinRequestList"/);
  const gateStart = html.indexOf("async function checkAdminDocument");
  const gateEnd = html.indexOf("function adminSetupHint", gateStart);
  assert.ok(gateStart >= 0 && gateEnd > gateStart, "legacy admin gate must exist");
  const adminGate = html.slice(gateStart, gateEnd);
  assert.match(adminGate, /s\.data\(\)\?\.enabled===true/);
  assert.doesNotMatch(adminGate, /enabled!==false/);
  assert.match(html, /from "\.\/raimei-app\/src\/admin-site\.js"/);
});

test("the standalone admin page module script is syntactically valid JavaScript", () => {
  const html = readFileSync(new URL("../../admin.html", import.meta.url), "utf8");
  const marker = '<script type="module">';
  const scriptStart = html.indexOf(marker);
  const scriptEnd = html.indexOf("</script>", scriptStart + marker.length);
  assert.ok(scriptStart >= 0 && scriptEnd > scriptStart, "admin.html module script must exist");
  const checked = spawnSync(process.execPath, ["--check", "--input-type=module"], {
    input: html.slice(scriptStart + marker.length, scriptEnd),
    encoding: "utf8"
  });
  assert.equal(checked.status, 0, checked.stderr || checked.stdout || "node --check failed");
});
