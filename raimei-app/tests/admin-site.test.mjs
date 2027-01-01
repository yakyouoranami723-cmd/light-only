import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import {
  assertRaimeiAdminSiteManager,
  normalizeLegacyAdministratorRole,
  listRaimeiAdminJoinRequests,
  reviewRaimeiAdminJoinRequest,
  listRaimeiPendingBandRequests,
  reviewRaimeiBandRequest,
  getRaimeiBandFormationWindow,
  setRaimeiBandFormationWindow,
  reviewRaimeiBandJoinRequest,
  reviewRaimeiEquipmentCorrectionProposal,
  createRaimeiClubKnowledge,
  listRaimeiClubHistory,
  createRaimeiClubHistory,
  createRaimeiAnnouncement,
  createRaimeiBandEquipment,
  updateRaimeiBandEquipmentStatus,
  reportRaimeiBandTrouble,
  updateRaimeiBandTroubleStatuses,
  listRaimeiBandTroubleUpdates,
  createRaimeiBandKnowledge,
  createRaimeiBandEvent,
  listRaimeiActiveClubMembers,
  listRaimeiTimetableEntries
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
  legacyAdminDoc = null,
  requestDoc = { userUid: USER_UID, displayName: "申請者", message: "参加希望", status: "pending" },
  existingMemberDoc = null,
  listedRequests = [{ id: USER_UID, data: requestDoc }]
} = {}) {
  const documents = new Map([
    ["system_admins/" + uid, adminDoc],
    ["clubs/light-music-club/members/" + uid, memberDoc],
    ["light_admins/" + uid, legacyAdminDoc],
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
      return await callback(transaction);
    }
  };
  return { deps, calls };
}

test("legacy administrator role normalization fails closed on unknown roles and keeps teachers separate", () => {
  assert.equal(normalizeLegacyAdministratorRole({ enabled: true }), null);
  assert.equal(normalizeLegacyAdministratorRole({ enabled: true, role: "developer" }), "system_admin");
  assert.equal(normalizeLegacyAdministratorRole({ enabled: true, role: "system_admin" }), "system_admin");
  assert.equal(normalizeLegacyAdministratorRole({ enabled: true, role: "teacher" }), "teacher");
  assert.equal(normalizeLegacyAdministratorRole({ enabled: false, role: "teacher" }), null);
  assert.equal(normalizeLegacyAdministratorRole({ enabled: true, role: "student" }), null);
  assert.equal(normalizeLegacyAdministratorRole(null), null);
});

test("existing enabled legacy System Admin can manage Raimei without a new System Admin document", async () => {
  const legacyAdmin = makeHarness({ adminDoc: null, legacyAdminDoc: { enabled: true, role: "system_admin" } });
  assert.equal(await assertRaimeiAdminSiteManager(legacyAdmin.deps), ADMIN_UID);
  const rolelessAdmin = makeHarness({ adminDoc: null, legacyAdminDoc: { enabled: true } });
  await assert.rejects(assertRaimeiAdminSiteManager(rolelessAdmin.deps), /管理者権限がありません/);
});

test("explicit legacy teacher is a club manager but never System Admin", async () => {
  const teacher = makeHarness({
    uid: TEACHER_UID,
    adminDoc: { uid: TEACHER_UID, role: "system_admin", enabled: true },
    memberDoc: null,
    legacyAdminDoc: { enabled: true, role: "teacher" }
  });
  assert.equal(await assertRaimeiAdminSiteManager(teacher.deps), TEACHER_UID);
  assert.equal(normalizeLegacyAdministratorRole({ enabled: true, role: "teacher" }), "teacher");
});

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

function makeOperationsHarness({ transactionDocuments = {}, requestList = [] } = {}) {
  const calls = { queries: [], writes: [], added: [], updates: [], batchWrites: [], batchCommits: 0 };
  let nextId = 0;
  const docs = new Map(Object.entries(transactionDocuments));
  const db = { fake: true };
  const deps = {
    db,
    auth: { currentUser: { uid: ADMIN_UID } },
    clubId: "light-music-club",
    doc: (...args) => {
      if (args.length === 1 && args[0]?.kind === "collection") {
        nextId += 1;
        return { path: args[0].path + "/generated-band-" + nextId, id: "generated-band-" + nextId };
      }
      if (args[0]?.path) {
        const path = [args[0].path, ...args.slice(1)].join("/");
        return { path, id: args.at(-1) };
      }
      const path = args.slice(1).join("/");
      return { path, id: args.at(-1) };
    },
    collection: (_dbOrParent, ...segments) => ({
      kind: "collection",
      path: _dbOrParent?.path ? [_dbOrParent.path, ...segments].join("/") : segments.join("/")
    }),
    getDoc: async (ref) => makeSnapshot(docs.get(ref.path) ?? null),
    getDocs: async (spec) => {
      calls.queries.push(spec);
      return { docs: requestList.map((item) => ({ id: item.id, data: () => item.data })) };
    },
    query: (collectionRef, ...constraints) => ({ collectionRef, constraints }),
    where: (...args) => ({ type: "where", args }),
    orderBy: (...args) => ({ type: "orderBy", args }),
    limit: (value) => ({ type: "limit", value }),
    serverTimestamp: () => SERVER_TIMESTAMP,
    addDoc: async (ref, data) => {
      calls.added.push({ ref, data });
      return { id: "created-" + (calls.added.length) };
    },
    updateDoc: async (ref, data) => calls.updates.push({ path: ref.path, data }),
    writeBatch: () => ({
      set: (ref, data) => calls.batchWrites.push({ type: "set", path: ref.path, data }),
      update: (ref, data) => calls.batchWrites.push({ type: "update", path: ref.path, data }),
      commit: async () => { calls.batchCommits += 1; }
    }),
    Timestamp: { fromDate: (date) => ({ date }) },
    runTransaction: async (_db, callback) => {
      const transaction = {
        get: async (ref) => makeSnapshot(docs.get(ref.path) ?? null),
        set: (ref, data) => calls.writes.push({ type: "set", path: ref.path, data }),
        update: (ref, data) => calls.writes.push({ type: "update", path: ref.path, data })
      };
      return await callback(transaction);
    }
  };
  const getDoc = deps.getDoc;
  deps.getDoc = async (ref) => {
    if (ref.path === "system_admins/" + ADMIN_UID) {
      return makeSnapshot({ uid: ADMIN_UID, role: "system_admin", enabled: true });
    }
    if (ref.path === "clubs/light-music-club/members/" + ADMIN_UID) return makeSnapshot(null);
    return getDoc(ref);
  };
  return { deps, calls };
}

test("standalone admin lists the official club history in reverse chronological order", async () => {
  const { deps, calls } = makeOperationsHarness({ requestList: [{ id: "history-1", data: { title: "Spring Live" } }] });
  const records = await listRaimeiClubHistory(deps);
  assert.equal(records[0].id, "history-1");
  assert.equal(records[0].title, "Spring Live");
  assert.equal(calls.queries[0].collectionRef.path, "clubs/light-music-club/history");
  assert.deepEqual(calls.queries[0].constraints[0], { type: "orderBy", args: ["occurredAt", "desc"] });
});

test("only the existing administrator site can append official club history", async () => {
  const { deps, calls } = makeOperationsHarness();
  const result = await createRaimeiClubHistory(deps, {
    category: "live", occurredAt: new Date("2026-06-01T10:00:00.000Z"),
    title: "Spring Live", details: "PA support", source: "Club activity report",
    certainty: "confirmed", validity: "historical", tags: ["live"]
  });
  assert.equal(result.id, "created-1");
  assert.equal(calls.added[0].ref.path, "clubs/light-music-club/history");
  assert.equal(calls.added[0].data.createdByUid, ADMIN_UID);
  assert.equal(calls.added[0].data.createdAt, SERVER_TIMESTAMP);
});

test("club history cannot be appended without a title or valid source", async () => {
  const { deps, calls } = makeOperationsHarness();
  await assert.rejects(createRaimeiClubHistory(deps, {
    category: "live", occurredAt: new Date("2026-06-01T10:00:00.000Z"),
    title: "", details: "Details", source: "Source", certainty: "confirmed", validity: "historical"
  }), /タイトルを入力/);
  assert.equal(calls.added.length, 0);
});

test("standalone admin lists pending band formation requests using the approved schema", async () => {
  const pending = { requestedByUid: USER_UID, name: "New band", proposedMemberUids: [USER_UID], formationWindow: "year1_first_half", status: "pending" };
  const { deps, calls } = makeOperationsHarness({ requestList: [{ id: "request-1", data: pending }] });
  const result = await listRaimeiPendingBandRequests(deps);
  assert.equal(result.length, 1);
  assert.equal(result[0].name, "New band");
  assert.equal(calls.queries[0].collectionRef.path, "clubs/light-music-club/band_requests");
  assert.deepEqual(calls.queries[0].constraints[0].args, ["status", "==", "pending"]);
});


test("formation-window admin API defaults closed and accepts only supported values", async () => {
  const { deps, calls } = makeOperationsHarness({
    transactionDocuments: {
      "clubs/light-music-club": {
        clubId: "light-music-club",
        status: "active",
        bandFormationWindow: "closed"
      }
    }
  });
  const originalGetDoc = deps.getDoc;
  deps.getDoc = async (ref) => {
    if (ref.path === "system_admins/" + ADMIN_UID) return makeSnapshot({ uid: ADMIN_UID, role: "system_admin", enabled: true });
    if (ref.path === "clubs/light-music-club") return makeSnapshot({ bandFormationWindow: "closed" });
    return originalGetDoc(ref);
  };
  assert.equal(await getRaimeiBandFormationWindow(deps), "closed");
  await setRaimeiBandFormationWindow(deps, { formationWindow: "year1_second_half" });
  assert.equal(calls.writes.length, 2);
  const audit = calls.writes.find((write) => write.type === "set");
  const auditRefId = audit.path.split("/").at(-1);
  assert.ok(calls.writes.some((write) => write.type === "update" &&
    write.path === "clubs/light-music-club" &&
    write.data.bandFormationWindow === "year1_second_half" &&
    write.data.bandFormationAuditId === auditRefId));
  assert.equal(audit.data.action, "band_formation_window_changed");
  assert.equal(audit.data.previousValue, "closed");
  assert.equal(audit.data.nextValue, "year1_second_half");
  assert.equal(audit.data.actorUid, ADMIN_UID);
  await assert.rejects(setRaimeiBandFormationWindow(deps, { formationWindow: "year3_only" }), /不正/);
});

test("band approval is blocked if the request period is no longer active", async () => {
  const request = {
    requestedByUid: USER_UID,
    name: "New band",
    description: "Description",
    proposedMemberUids: [USER_UID],
    formationWindow: "year1_first_half",
    status: "pending"
  };
  const { deps, calls } = makeOperationsHarness({
    transactionDocuments: {
      "clubs/light-music-club": { clubId: "light-music-club", status: "active", bandFormationWindow: "closed" },
      "clubs/light-music-club/band_requests/request-1": request,
      ["clubs/light-music-club/members/" + USER_UID]: { uid: USER_UID, status: "active", displayName: "Applicant" }
    }
  });
  await assert.rejects(reviewRaimeiBandRequest(deps, { requestId: "request-1", decision: "approved" }), /期間が異なります/);
  assert.deepEqual(calls.writes, []);
});

test("band formation approval atomically creates the band with master election pending and its approved members", async () => {
  const request = {
    requestedByUid: USER_UID,
    name: "New band",
    description: "Description",
    proposedMemberUids: [USER_UID],
    formationWindow: "year1_first_half",
    status: "pending"
  };
  const { deps, calls } = makeOperationsHarness({
    transactionDocuments: {
      "clubs/light-music-club": { clubId: "light-music-club", status: "active", bandFormationWindow: "year1_first_half" },
      "clubs/light-music-club/band_requests/request-1": request,
      ["clubs/light-music-club/members/" + USER_UID]: { uid: USER_UID, status: "active", displayName: "Applicant" }
    }
  });
  const result = await reviewRaimeiBandRequest(deps, { requestId: "request-1", decision: "approved" });
  assert.equal(result.bandId, "generated-band-1");
  const band = calls.writes.find((write) => write.path.endsWith("/bands/generated-band-1"));
  assert.equal(band.data.masterUid, null);
  assert.equal(band.data.masterElectionStatus, "pending_policy");
  assert.equal(band.data.formationWindow, "year1_first_half");
  assert.equal(calls.writes.filter((write) => write.type === "set" && write.path.includes("/members/")).length, 1);
  const reviewed = calls.writes.find((write) => write.type === "update");
  assert.equal(reviewed.path, "clubs/light-music-club/band_requests/request-1");
  assert.equal(reviewed.data.status, "approved");
  assert.equal(reviewed.data.bandId, result.bandId);
});

test("band formation approval refuses unapproved proposed members without partial writes", async () => {
  const { deps, calls } = makeOperationsHarness({
    transactionDocuments: {
      "clubs/light-music-club": { clubId: "light-music-club", status: "active", bandFormationWindow: "year1_first_half" },
      "clubs/light-music-club/band_requests/request-1": {
        requestedByUid: USER_UID,
        name: "New band",
        proposedMemberUids: [USER_UID],
        formationWindow: "year1_first_half",
        status: "pending"
      },
      ["clubs/light-music-club/members/" + USER_UID]: { uid: USER_UID, status: "pending" }
    }
  });
  await assert.rejects(
    reviewRaimeiBandRequest(deps, { requestId: "request-1", decision: "approved" }),
    /未承認/
  );
  assert.deepEqual(calls.writes, []);
});

test("band join approval atomically links an active club member and blocks overwrite", async () => {
  const { deps, calls } = makeOperationsHarness({
    transactionDocuments: {
      ["clubs/light-music-club/bands/band-1/join_requests/" + USER_UID]: { userUid: USER_UID, status: "pending" },
      "clubs/light-music-club/bands/band-1": { status: "active", masterUid: "master-uid", masterElectionStatus: "elected" },
      ["clubs/light-music-club/members/" + USER_UID]: { status: "active", displayName: "Applicant" }
    }
  });
  await reviewRaimeiBandJoinRequest(deps, { bandId: "band-1", requestUid: USER_UID, decision: "approved" });
  assert.equal(calls.writes.length, 2);
  assert.ok(calls.writes.some((write) => write.type === "set" && write.path === "clubs/light-music-club/bands/band-1/members/" + USER_UID));
  assert.ok(calls.writes.some((write) => write.type === "update" && write.path.endsWith("/join_requests/" + USER_UID)));

  const conflicting = makeOperationsHarness({
    transactionDocuments: {
      ["clubs/light-music-club/bands/band-1/join_requests/" + USER_UID]: { userUid: USER_UID, status: "pending" },
      "clubs/light-music-club/bands/band-1": { status: "active", masterUid: "master-uid", masterElectionStatus: "elected" },
      ["clubs/light-music-club/members/" + USER_UID]: { status: "active", displayName: "Applicant" },
      ["clubs/light-music-club/bands/band-1/members/" + USER_UID]: { uid: USER_UID, status: "active" }
    }
  });
  await assert.rejects(
    reviewRaimeiBandJoinRequest(conflicting.deps, { bandId: "band-1", requestUid: USER_UID, decision: "approved" }),
    /重複登録/
  );
  assert.deepEqual(conflicting.calls.writes, []);
});

test("band join approval is blocked until the initial master policy is resolved, but rejection remains available", async () => {
  const transactionDocuments = {
    ["clubs/light-music-club/bands/band-1/join_requests/" + USER_UID]: { userUid: USER_UID, status: "pending" },
    "clubs/light-music-club/bands/band-1": { status: "active", masterUid: null, masterElectionStatus: "pending_policy" },
    ["clubs/light-music-club/members/" + USER_UID]: { status: "active", displayName: "Applicant" }
  };
  const blocked = makeOperationsHarness({ transactionDocuments });
  await assert.rejects(
    reviewRaimeiBandJoinRequest(blocked.deps, { bandId: "band-1", requestUid: USER_UID, decision: "approved" }),
    /初代バンマスの決定が完了するまで/
  );
  assert.deepEqual(blocked.calls.writes, []);

  const rejected = makeOperationsHarness({ transactionDocuments });
  await reviewRaimeiBandJoinRequest(rejected.deps, {
    bandId: "band-1", requestUid: USER_UID, decision: "rejected"
  });
  assert.equal(rejected.calls.writes.length, 1);
  assert.equal(rejected.calls.writes[0].type, "update");
  assert.equal(rejected.calls.writes[0].data.status, "rejected");
});

test("equipment correction approval updates only the proposed fields and the matching proposal atomically", async () => {
  const { deps, calls } = makeOperationsHarness({
    transactionDocuments: {
      "clubs/light-music-club/bands/band-1/equipment_proposals/proposal-1": {
        equipmentId: "amp-1",
        proposedByUid: USER_UID,
        changes: { location: "Studio B" },
        status: "pending"
      },
      "clubs/light-music-club/bands/band-1/equipment/amp-1": {
        name: "Amp",
        location: "Studio A",
        status: "available",
        createdByUid: USER_UID
      }
    }
  });
  await reviewRaimeiEquipmentCorrectionProposal(deps, {
    bandId: "band-1", proposalId: "proposal-1", decision: "approved"
  });
  assert.equal(calls.writes.length, 2);
  const equipmentWrite = calls.writes.find((write) => write.path.endsWith("/equipment/amp-1"));
  assert.equal(equipmentWrite.data.location, "Studio B");
  assert.equal(equipmentWrite.data.updatedByUid, ADMIN_UID);
  const proposalWrite = calls.writes.find((write) => write.path.endsWith("/equipment_proposals/proposal-1"));
  assert.equal(proposalWrite.data.status, "approved");
  assert.equal(proposalWrite.data.reviewedByUid, ADMIN_UID);
});

test("club knowledge and announcements created from the admin site reuse the canonical validators", async () => {
  const { deps, calls } = makeOperationsHarness();
  await createRaimeiClubKnowledge(deps, {
    title: "PA safety",
    details: "Check the signal path.",
    tags: ["PA", "Safety"],
    source: "Teacher confirmed",
    certainty: "confirmed",
    validity: "current"
  });
  await createRaimeiAnnouncement(deps, {
    title: "Next live",
    body: "Check the schedule.",
    priority: "P1"
  });
  assert.equal(calls.added.length, 2);
  assert.equal(calls.added[0].ref.path, "clubs/light-music-club/knowledge");
  assert.equal(calls.added[0].data.createdByUid, ADMIN_UID);
  assert.equal(calls.added[1].ref.path, "clubs/light-music-club/announcements");
  assert.equal(calls.added[1].data.priority, "P1");
  await assert.rejects(
    createRaimeiAnnouncement(deps, { title: " ", body: "No title", priority: "P9" }),
    /タイトル/
  );
});

test("band equipment create and status update reuse the existing equipment schema and allowed states", async () => {
  const { deps, calls } = makeOperationsHarness();
  await createRaimeiBandEquipment(deps, "band-1", {
    name: "Mixer", category: "PA", manufacturer: "Maker", model: "X1", location: "Studio"
  });
  assert.equal(calls.added[0].ref.path, "clubs/light-music-club/bands/band-1/equipment");
  assert.equal(calls.added[0].data.createdByUid, ADMIN_UID);
  await updateRaimeiBandEquipmentStatus(deps, "band-1", "mixer-1", "maintenance");
  assert.equal(calls.updates[0].path, "clubs/light-music-club/bands/band-1/equipment/mixer-1");
  assert.equal(calls.updates[0].data.status, "maintenance");
  await assert.rejects(
    updateRaimeiBandEquipmentStatus(deps, "band-1", "mixer-1", "broken"),
    /機材状態が不正/
  );
});

test("trouble reports are written with their initial audit update in one batch", async () => {
  const { deps, calls } = makeOperationsHarness();
  await reportRaimeiBandTrouble(deps, "band-1", {
    title: "No signal", description: "Input is silent", equipmentId: "mixer-1", priority: "P1"
  });
  assert.equal(calls.batchCommits, 1);
  assert.equal(calls.batchWrites.length, 2);
  assert.equal(calls.batchWrites[0].path, "clubs/light-music-club/bands/band-1/troubles/generated-band-1");
  assert.equal(calls.batchWrites[0].data.fieldStatus, "open");
  assert.equal(calls.batchWrites[1].path.endsWith("/updates/generated-band-2"), true);
  assert.equal(calls.batchWrites[1].data.action, "reported");
  assert.equal(calls.batchWrites[1].data.actorUid, ADMIN_UID);
});

test("trouble status changes append an audit update and preserve previous values", async () => {
  const { deps, calls } = makeOperationsHarness({
    transactionDocuments: {
      "clubs/light-music-club/bands/band-1/troubles/trouble-1": {
        fieldStatus: "open", investigationStatus: "not_started", title: "No signal"
      }
    }
  });
  await updateRaimeiBandTroubleStatuses(deps, "band-1", "trouble-1", "temporary_restored", "investigating", "Cable replaced");
  assert.equal(calls.batchCommits, 1);
  assert.equal(calls.batchWrites[0].type, "update");
  assert.equal(calls.batchWrites[0].data.fieldStatus, "temporary_restored");
  assert.equal(calls.batchWrites[1].data.action, "status_change");
  assert.equal(calls.batchWrites[1].data.previousFieldStatus, "open");
  assert.equal(calls.batchWrites[1].data.note, "Cable replaced");
  await assert.rejects(
    updateRaimeiBandTroubleStatuses(deps, "band-1", "trouble-1", "invalid", "investigating"),
    /トラブル状態が不正/
  );
});

test("trouble update history is queried in chronological order under the correct band path", async () => {
  const { deps, calls } = makeOperationsHarness();
  await listRaimeiBandTroubleUpdates(deps, "band-1", "trouble-1");
  assert.equal(calls.queries[0].collectionRef.path, "clubs/light-music-club/bands/band-1/troubles/trouble-1/updates");
  assert.deepEqual(calls.queries[0].constraints[0].args, ["createdAt", "asc"]);
});

test("band knowledge and event records use their canonical validation and timestamp conversion", async () => {
  const { deps, calls } = makeOperationsHarness();
  await createRaimeiBandKnowledge(deps, "band-1", {
    title: "Gain staging", details: "Set the input level before the fader.",
    tags: ["PA"], source: "Confirmed during rehearsal", certainty: "confirmed", validity: "current"
  });
  await createRaimeiBandEvent(deps, "band-1", {
    type: "live", title: "Culture festival", occurredAt: "2026-12-20T12:00",
    location: "Gym", summary: "PA support", source: "Stage manager"
  });
  assert.equal(calls.added[0].ref.path, "clubs/light-music-club/bands/band-1/knowledge");
  assert.equal(calls.added[0].data.createdByUid, ADMIN_UID);
  assert.equal(calls.added[1].ref.path, "clubs/light-music-club/bands/band-1/events");
  assert.equal(calls.added[1].data.occurredAt.date instanceof Date, true);
  await assert.rejects(
    createRaimeiBandEvent(deps, "band-1", { title: "Missing source", occurredAt: "2026-12-20T12:00" }),
    /出典/
  );
});

test("active club roster is read as a limited status-filtered list", async () => {
  const { deps, calls } = makeOperationsHarness({
    requestList: [{ id: USER_UID, data: { uid: USER_UID, displayName: "Member", status: "active" } }]
  });
  const members = await listRaimeiActiveClubMembers(deps);
  assert.equal(members.length, 1);
  assert.equal(members[0].uid, USER_UID);
  assert.equal(calls.queries[0].collectionRef.path, "clubs/light-music-club/members");
  assert.deepEqual(calls.queries[0].constraints[0].args, ["status", "==", "active"]);
});

test("timetable remains a read-only chronological mirror", async () => {
  const { deps, calls } = makeOperationsHarness({
    requestList: [{ id: "entry-1", data: { title: "Live", startAt: "2026-12-20T10:00:00Z" } }]
  });
  const entries = await listRaimeiTimetableEntries(deps);
  assert.equal(entries.length, 1);
  assert.equal(calls.queries[0].collectionRef.path, "clubs/light-music-club/timetables");
  assert.deepEqual(calls.queries[0].constraints[0].args, ["startAt", "asc"]);
  assert.equal(calls.writes.length, 0);
  assert.equal(calls.added.length, 0);
});

test("the standalone admin page contains the new-schema membership queue without a student profile gate", () => {
  const html = readFileSync(new URL("../../admin.html", import.meta.url), "utf8");
  assert.match(html, /id="raimeiMembershipAdmin"/);
  assert.match(html, /id="loadRaimeiJoinRequestsBtn"/);
  assert.match(html, /id="raimeiJoinRequestList"/);
  assert.match(html, /id="raimeiClubOperationsAdmin"/);
  assert.match(html, /id="loadRaimeiBandRequestsBtn"/);
  assert.match(html, /id="loadRaimeiBandOperationsBtn"/);
  assert.match(html, /const canApproveBandJoins = band\.masterElectionStatus === "elected"/);
  assert.match(html, /if\(canApproveBandJoins\)/);
  assert.match(html, /初代バンマスの決定が完了するまで、加入申請の承認は停止しています/);
  assert.match(html, /id="createRaimeiKnowledgeBtn"/);
  assert.match(html, /id="createRaimeiAnnouncementBtn"/);
  const gateStart = html.indexOf("async function checkAdminDocument");
  const gateEnd = html.indexOf("function adminSetupHint", gateStart);
  assert.ok(gateStart >= 0 && gateEnd > gateStart, "legacy admin gate must exist");
  const adminGate = html.slice(gateStart, gateEnd);
  assert.match(adminGate, /light_admins/);
  assert.match(adminGate, /system_admins/);
  assert.match(adminGate, /clubs/);
  assert.match(adminGate, /legacyRole==="system_admin"/);
  assert.match(adminGate, /legacyRole==="teacher"/);
  assert.match(adminGate, /member\.status==="active"/);
  assert.match(html, /from "\.\/raimei-app\/src\/admin-site\.js"/);
});

test("the admin page uses the existing Firebase project and limits legacy access to admin grants", () => {
  const html = readFileSync(new URL("../../admin.html", import.meta.url), "utf8");
  const clubPanels = [...html.matchAll(/<div class="card" data-admin-role="club_manager"/g)];
  assert.equal(clubPanels.length, 2);
  assert.match(html, /firebase-config\.js/);
  assert.match(html, /system_admins/);
  assert.match(html, /light-65413/);
  assert.match(html, /light_admins/);
  assert.match(html, /legacyRole/);
  assert.match(html, /AIプロバイダーの秘密鍵はCloudflare Worker側/);
  assert.doesNotMatch(html.split('<script type="module">')[0], /data-admin-role="system_admin"/);
  assert.match(html, /旧Light OSの個人データ・バンド所属は読み込みません/);
  assert.doesNotMatch(html, /light_users|light_avatar_files|light_memories|light_history/);
  assert.doesNotMatch(html, /createUserWithEmailAndPassword|adminCreateBtn|grant:club-manager|fresh-firebase\/bootstrap/);
  assert.match(html, /id="adminConfigWarning"/);
  assert.match(html, /id="adminState"/);
  assert.match(html, /id="systemMessage"/);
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
