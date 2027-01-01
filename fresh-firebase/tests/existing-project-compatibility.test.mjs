import test, { before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment
} from "@firebase/rules-unit-testing";
import {
  Timestamp,
  serverTimestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  writeBatch
} from "firebase/firestore";
import { composeExistingProjectRules } from "../../existing-project-rules/compose.mjs";
import { loadPrivateLegacyRulesInput } from "../../existing-project-rules/private-rules-input.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../..");
const providedLegacyRulesPath = process.env.RAIMEI_LEGACY_RULES_PATH;
const syntheticLegacyRulesPath = path.join(repoRoot, "existing-project-rules/tests/fixtures/light-legacy-baseline.rules");
const privateBaseRequired = process.env.RAIMEI_REQUIRE_PRIVATE_BASE === "1";
const privateLegacyRulesInput = privateBaseRequired
  ? await loadPrivateLegacyRulesInput({
      providedPath: providedLegacyRulesPath,
      syntheticFixturePath: syntheticLegacyRulesPath
    })
  : null;
const legacyRulesPath = privateLegacyRulesInput?.path ?? (providedLegacyRulesPath
  ? path.resolve(providedLegacyRulesPath)
  : syntheticLegacyRulesPath);
const [baseRules, overlayRules] = await Promise.all([
  readFile(legacyRulesPath, "utf8"),
  readFile(path.join(repoRoot, "existing-project-rules/firestore.rules.overlay"), "utf8")
]);
const combinedRules = composeExistingProjectRules(baseRules, overlayRules);
test("additive Rules composer permits only the approved avatar light_* namespace", () => {
  assert.match(overlayRules, /match \/light_avatar_config\//);
  assert.match(overlayRules, /match \/light_avatar_files\//);
  assert.doesNotMatch(
    overlayRules,
    /match\s+\/light_(?!avatar_(?:config|files)\b)[A-Za-z0-9_-]+/
  );
  assert.ok(combinedRules.includes("match /light_avatar_files/{role}"));
});
let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-raimei-fresh-rules",
    firestore: { rules: combinedRules }
  });
});

after(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "light_admins/legacy-admin-uid"), { enabled: true, role: "developer" });
    await setDoc(doc(db, "light_admins/roleless-admin-uid"), { enabled: true });
    await setDoc(doc(db, "light_admins/legacy-teacher-admin-uid"), { enabled: true, role: "teacher" });
    await setDoc(doc(db, "system_admins/legacy-teacher-admin-uid"), {
      uid: "legacy-teacher-admin-uid", role: "system_admin", enabled: true
    });
    await setDoc(doc(db, "system_admins/root-system-admin-uid"), {
      uid: "root-system-admin-uid", role: "system_admin", enabled: true
    });
    await setDoc(doc(db, "light_admins/legacy-developer-admin-uid"), { enabled: true, role: "developer" });
    await setDoc(doc(db, "light_admins/disabled-admin-uid"), { enabled: false });

    await setDoc(doc(db, "light_users/legacy-user-key"), {
      authUid: "legacy-user-uid", displayName: "Legacy"
    });
    await setDoc(doc(db, "light_users/other-user-key"), {
      authUid: "other-user-uid", displayName: "Other"
    });
    await setDoc(doc(db, "light_memories/legacy-user-key"), {
      reflections: ["legacy memory"]
    });
    await setDoc(doc(db, "light_band_members/band-old_legacy-user-uid"), {
      bandId: "band-old", uid: "legacy-user-uid", status: "active"
    });
    await setDoc(doc(db, "light_memory_files/legacy-club-note"), {
      scopeType: "club", scopeId: "club", ownerUid: "someone-else",
      title: "Legacy shared record", adminVisible: false
    });
    await setDoc(doc(db, "light_memory_files/legacy-band-note"), {
      scopeType: "band", scopeId: "band-old", bandId: "band-old",
      ownerUid: "someone-else", title: "Legacy band record", adminVisible: false
    });

    await setDoc(doc(db, "light_history/club-history-1"), {
      scopeType: "club", title: "Club rehearsal note", summary: "Shared club record"
    });

    await setDoc(doc(db, "clubs/club-a"), {
      clubId: "club-a", name: "Test Club", status: "active",
      bandFormationWindow: "year1_first_half"
    });
    await setDoc(doc(db, "clubs/club-a/members/teacher-uid"), {
      uid: "teacher-uid", status: "active", role: "teacher"
    });
    await setDoc(doc(db, "clubs/club-a/members/member-uid"), {
      uid: "member-uid", status: "active", role: "member"
    });
    await setDoc(doc(db, "clubs/light-music-club"), {
      clubId: "light-music-club", name: "Light Music Club", status: "active",
      bandFormationWindow: "closed"
    });
    await setDoc(doc(db, "clubs/light-music-club/members/member-uid"), {
      uid: "member-uid", status: "active", role: "member"
    });
    await setDoc(doc(db, "clubs/club-a/members/new-band-joiner-uid"), {
      uid: "new-band-joiner-uid", status: "active", role: "member"
    });
    await setDoc(doc(db, "clubs/club-a/members/pending-band-applicant-uid"), {
      uid: "pending-band-applicant-uid", status: "active", role: "member"
    });
    await setDoc(doc(db, "clubs/club-a/knowledge/known-note"), {
      title: "PA basics", details: "Signal flow", tags: ["PA"],
      source: "Synthetic fixture", certainty: "confirmed", validity: "current",
      createdByUid: "teacher-uid", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
    await setDoc(doc(db, "clubs/club-a/bands/band-a"), {
      bandId: "band-a", name: "Band A", status: "active",
      masterUid: "member-uid", masterElectionStatus: "elected",
      formationWindow: "year1_first_half"
    });
    await setDoc(doc(db, "clubs/club-a/bands/band-a/members/member-uid"), {
      uid: "member-uid", status: "active", role: "master"
    });
    await setDoc(doc(db, "clubs/club-a/bands/band-a/members/new-band-joiner-uid"), {
      uid: "new-band-joiner-uid", status: "active", role: "member"
    });
    await setDoc(doc(db, "clubs/club-a/bands/band-a/equipment/mixer-1"), {
      name: "Main Mixer", category: "PA", manufacturer: "Example", model: "M-8",
      location: "Locker A", notes: "", status: "available",
      createdByUid: "teacher-uid", updatedByUid: "teacher-uid",
      createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
    await setDoc(doc(db, "clubs/club-a/bands/band-a/knowledge/band-note"), {
      title: "Stage setup", details: "Synthetic band note", tags: ["stage"],
      source: "Synthetic fixture", certainty: "confirmed", validity: "current",
      createdByUid: "teacher-uid", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
  });
});

test("existing-project overlay allows members to read published club history but not write it", async () => {
  const managerDb = env.authenticatedContext("legacy-teacher-admin-uid").firestore();
  const memberDb = env.authenticatedContext("member-uid").firestore();
  const historyRef = doc(managerDb, "clubs/club-a/history/history-1");
  await assertSucceeds(setDoc(historyRef, {
    category: "live", occurredAt: Timestamp.fromDate(new Date("2026-06-01T10:00:00Z")),
    title: "Spring Live", details: "PA support", source: "Club report",
    certainty: "confirmed", validity: "historical", tags: ["live"],
    relatedBandId: null, createdByUid: "legacy-teacher-admin-uid", createdAt: serverTimestamp()
  }));
  await assertSucceeds(getDoc(doc(memberDb, "clubs/club-a/history/history-1")));
  await assertFails(setDoc(doc(memberDb, "clubs/club-a/history/member-write"), {
    category: "live", occurredAt: serverTimestamp(), title: "No", details: "No", source: "Member",
    certainty: "confirmed", validity: "historical", tags: [], relatedBandId: null,
    createdByUid: "member-uid", createdAt: serverTimestamp()
  }));
  await assertFails(updateDoc(historyRef, { title: "Unreviewed edit" }));
  await assertFails(deleteDoc(historyRef));
});

test("composer retains the legacy catch-all and inserts only additive paths", () => {
  const baseLegacyCatchAll = baseRules.indexOf("match /{document=**}");
  const combinedLegacyCatchAll = combinedRules.indexOf("match /{document=**}");
  const addedRules = combinedRules.indexOf("match /users/{uid}");
  const finalBrace = combinedRules.lastIndexOf("\n}");
  assert.ok(baseLegacyCatchAll >= 0);
  assert.ok(combinedLegacyCatchAll >= 0);
  assert.ok(addedRules < combinedLegacyCatchAll, "the additive Raimei rules must be inserted before the legacy catch-all");
  assert.ok(finalBrace > combinedLegacyCatchAll);
  assert.equal(combinedRules.indexOf("match /{document=**}", combinedLegacyCatchAll + 1), -1);
  assert.match(combinedRules, /function isAdmin\(\)/);
  assert.match(combinedRules, /function raimeiSystemAdmin\(\)/);
});

test("legacy developer grants retain system administrator access only with an explicit role", async () => {
  const developer = env.authenticatedContext("legacy-developer-admin-uid").firestore();
  const explicitAdmin = env.authenticatedContext("legacy-admin-uid").firestore();
  const roleless = env.authenticatedContext("roleless-admin-uid").firestore();
  await assertSucceeds(getDocs(collection(developer, "system_admins")));
  await assertSucceeds(getDocs(collection(explicitAdmin, "system_admins")));
  await assertFails(getDocs(collection(roleless, "system_admins")));
  await assertFails(getDocs(collection(roleless, "clubs/club-a/join_requests")));
});

test("explicit legacy teacher status overrides stale system-admin documents", async () => {
  const teacher = env.authenticatedContext("legacy-teacher-admin-uid").firestore();
  await assertFails(getDoc(doc(teacher, "system_admins/root-system-admin-uid")));
  await assertFails(getDocs(collection(teacher, "system_admins")));
  await assertSucceeds(getDoc(doc(teacher, "clubs/club-a")));
});

test("legacy teachers cannot read private member profiles or personal memories but can read non-private club history", async () => {
  const teacher = env.authenticatedContext("legacy-teacher-admin-uid").firestore();
  const developer = env.authenticatedContext("legacy-developer-admin-uid").firestore();

  await assertFails(getDoc(doc(teacher, "light_users/legacy-user-key")));
  await assertFails(getDoc(doc(teacher, "light_memories/legacy-user-key")));
  await assertSucceeds(getDoc(doc(teacher, "light_history/club-history-1")));

  await assertSucceeds(getDoc(doc(developer, "light_users/legacy-user-key")));
  await assertSucceeds(getDoc(doc(developer, "light_memories/legacy-user-key")));
});

test("legacy teacher grants are club managers, not system administrators", async () => {
  const teacher = env.authenticatedContext("legacy-teacher-admin-uid").firestore();
  const developer = env.authenticatedContext("legacy-admin-uid").firestore();

  await assertSucceeds(getDoc(doc(teacher, "clubs/club-a/knowledge/known-note")));
  await assertFails(getDocs(collection(teacher, "system_admins")));

  await assertSucceeds(getDocs(collection(developer, "system_admins")));
  await assertSucceeds(getDoc(doc(developer, "clubs/club-a/knowledge/known-note")));
});

test("legacy light_users and light_memories retain their existing owner boundary", async () => {
  const owner = env.authenticatedContext("legacy-user-uid").firestore();
  const other = env.authenticatedContext("other-user-uid").firestore();
  await assertSucceeds(getDoc(doc(owner, "light_users/legacy-user-key")));
  await assertFails(getDoc(doc(other, "light_users/legacy-user-key")));
  await assertSucceeds(getDoc(doc(owner, "light_memories/legacy-user-key")));
  await assertFails(getDoc(doc(other, "light_memories/legacy-user-key")));
});

test("legacy club and band scope behavior remains separate from new club membership", async () => {
  const legacy = env.authenticatedContext("legacy-user-uid").firestore();
  await assertSucceeds(getDoc(doc(legacy, "light_memory_files/legacy-club-note")));
  await assertSucceeds(getDoc(doc(legacy, "light_memory_files/legacy-band-note")));
  await assertFails(getDoc(doc(legacy, "clubs/club-a/knowledge/known-note")));
  const ownMembership = await assertSucceeds(
    getDoc(doc(legacy, "clubs/club-a/members/legacy-user-uid"))
  );
  assert.equal(ownMembership.exists(), false, "legacy band membership must not become new club membership");
});

test("legacy membership documents remain self-owned and do not grant new club access", async () => {
  const owner = env.authenticatedContext("legacy-user-uid").firestore();
  const other = env.authenticatedContext("other-user-uid").firestore();
  await assertSucceeds(getDoc(doc(owner, "light_band_members/band-old_legacy-user-uid")));
  await assertFails(getDoc(doc(other, "light_band_members/band-old_legacy-user-uid")));
  await assertFails(getDoc(doc(owner, "clubs/club-a/knowledge/known-note")));
});

test("club managers cannot create membership without approving that user's request atomically", async () => {
  const teacher = env.authenticatedContext("teacher-uid").firestore();
  await assertFails(setDoc(doc(teacher, "clubs/club-a/members/arbitrary-user"), {
    uid: "arbitrary-user", displayName: "Forged", role: "member", status: "active",
    createdByUid: "teacher-uid", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));

  const applicant = env.authenticatedContext("applicant-uid").firestore();
  const requestRef = doc(applicant, "clubs/club-a/join_requests/applicant-uid");
  await assertSucceeds(setDoc(requestRef, {
    userUid: "applicant-uid", displayName: "Applicant", status: "pending",
    message: "", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));

  const elevated = writeBatch(teacher);
  elevated.update(doc(teacher, "clubs/club-a/join_requests/applicant-uid"), {
    status: "approved", reviewedByUid: "teacher-uid",
    reviewedAt: Timestamp.now(), reviewNote: "", updatedAt: Timestamp.now()
  });
  elevated.set(doc(teacher, "clubs/club-a/members/applicant-uid"), {
    uid: "applicant-uid", displayName: "Applicant", role: "teacher", status: "active",
    createdByUid: "teacher-uid", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  await assertFails(elevated.commit());

  const valid = writeBatch(teacher);
  valid.update(doc(teacher, "clubs/club-a/join_requests/applicant-uid"), {
    status: "approved", reviewedByUid: "teacher-uid",
    reviewedAt: Timestamp.now(), reviewNote: "", updatedAt: Timestamp.now()
  });
  valid.set(doc(teacher, "clubs/club-a/members/applicant-uid"), {
    uid: "applicant-uid", displayName: "Applicant", role: "member", status: "active",
    createdByUid: "teacher-uid", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  await assertSucceeds(valid.commit());
});

test("a band manager cannot create arbitrary band members or bands outside approved requests", async () => {
  const teacher = env.authenticatedContext("teacher-uid").firestore();
  await assertFails(setDoc(doc(teacher, "clubs/club-a/bands/band-a/members/teacher-uid"), {
    uid: "teacher-uid", displayName: "Teacher", role: "member", status: "active",
    createdByUid: "teacher-uid", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(setDoc(doc(teacher, "clubs/club-a/bands/unrequested-band"), {
    bandId: "unrequested-band", name: "Forged", description: "", status: "active",
    createdByUid: "teacher-uid", masterUid: null, masterElectionStatus: "open",
    sourceRequestId: "missing-request", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});

test("a stale band join request cannot be approved while the initial master policy is pending, but can be rejected", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await updateDoc(doc(db, "clubs/club-a/bands/band-a"), {
      masterUid: null,
      masterElectionStatus: "pending_policy"
    });
    await setDoc(doc(db, "clubs/club-a/members/stale-applicant-uid"), {
      uid: "stale-applicant-uid", status: "active", role: "member"
    });
    await setDoc(doc(db, "clubs/club-a/bands/band-a/join_requests/stale-applicant-uid"), {
      userUid: "stale-applicant-uid",
      status: "pending",
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now()
    });
  });

  const manager = env.authenticatedContext("teacher-uid").firestore();
  const requestRef = doc(manager, "clubs/club-a/bands/band-a/join_requests/stale-applicant-uid");
  const memberRef = doc(manager, "clubs/club-a/bands/band-a/members/stale-applicant-uid");
  const approval = writeBatch(manager);
  approval.update(requestRef, {
    status: "approved", reviewedByUid: "teacher-uid",
    reviewedAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  approval.set(memberRef, {
    uid: "stale-applicant-uid", displayName: "Stale Applicant",
    role: "member", status: "active", createdByUid: "teacher-uid",
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  await assertFails(approval.commit());

  await assertSucceeds(updateDoc(requestRef, {
    status: "rejected", reviewedByUid: "teacher-uid",
    reviewedAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  const unchangedMember = await assertSucceeds(getDoc(memberRef));
  assert.equal(unchangedMember.exists(), false);
});

test("an elected band with an empty master UID cannot receive a new join request", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "clubs/club-a/bands/band-empty-master"), {
      bandId: "band-empty-master", name: "Empty Master", status: "active",
      masterUid: "", masterElectionStatus: "elected", formationWindow: "year1_first_half"
    });
  });
  const applicant = env.authenticatedContext("pending-band-applicant-uid").firestore();
  await assertFails(setDoc(doc(applicant, "clubs/club-a/bands/band-empty-master/join_requests/pending-band-applicant-uid"), {
    userUid: "pending-band-applicant-uid", status: "pending",
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});

test("only an active bandmaster or club manager can atomically approve a band join", async () => {
  const applicant = env.authenticatedContext("pending-band-applicant-uid").firestore();
  const requestRef = doc(applicant, "clubs/club-a/bands/band-a/join_requests/pending-band-applicant-uid");
  await assertSucceeds(setDoc(requestRef, {
    userUid: "pending-band-applicant-uid", status: "pending",
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));

  const selfApproval = writeBatch(applicant);
  selfApproval.update(requestRef, {
    status: "approved", reviewedByUid: "pending-band-applicant-uid",
    reviewedAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  selfApproval.set(doc(applicant, "clubs/club-a/bands/band-a/members/pending-band-applicant-uid"), {
    uid: "pending-band-applicant-uid", displayName: "Joiner", role: "member", status: "active",
    createdByUid: "pending-band-applicant-uid", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  await assertFails(selfApproval.commit());

  const master = env.authenticatedContext("member-uid").firestore();
  const masterRequest = doc(master, "clubs/club-a/bands/band-a/join_requests/pending-band-applicant-uid");
  const masterApproval = writeBatch(master);
  masterApproval.update(masterRequest, {
    status: "approved", reviewedByUid: "member-uid",
    reviewedAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  masterApproval.set(doc(master, "clubs/club-a/bands/band-a/members/pending-band-applicant-uid"), {
    uid: "pending-band-applicant-uid", displayName: "Joiner", role: "member", status: "active",
    createdByUid: "member-uid", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  await assertSucceeds(masterApproval.commit());

  const normalMember = env.authenticatedContext("pending-band-applicant-uid").firestore();
  await assertSucceeds(getDoc(doc(normalMember, "clubs/club-a/bands/band-a/members/pending-band-applicant-uid")));
});

test("band members can propose equipment corrections and existing bandmasters finalize them atomically", async () => {
  const proposer = env.authenticatedContext("new-band-joiner-uid").firestore();
  const proposalRef = doc(proposer, "clubs/club-a/bands/band-a/equipment_proposals/p1");
  await assertSucceeds(setDoc(proposalRef, {
    equipmentId: "mixer-1", changes: { location: "Locker B" },
    comment: "Moved after rehearsal", proposedByUid: "new-band-joiner-uid",
    status: "pending", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));

  const selfApproval = writeBatch(proposer);
  selfApproval.update(proposalRef, {
    status: "approved", reviewedByUid: "new-band-joiner-uid",
    reviewedAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  selfApproval.update(doc(proposer, "clubs/club-a/bands/band-a/equipment/mixer-1"), {
    location: "Locker B", updatedByUid: "new-band-joiner-uid", updatedAt: Timestamp.now()
  });
  await assertFails(selfApproval.commit());

  const master = env.authenticatedContext("member-uid").firestore();
  const now = Timestamp.now();
  const approval = writeBatch(master);
  approval.update(doc(master, "clubs/club-a/bands/band-a/equipment_proposals/p1"), {
    status: "approved", reviewedByUid: "member-uid",
    reviewedAt: now, updatedAt: now
  });
  approval.update(doc(master, "clubs/club-a/bands/band-a/equipment/mixer-1"), {
    location: "Locker B", updatedByUid: "member-uid", updatedAt: now
  });
  await assertSucceeds(approval.commit());
});

test("equipment correction proposals are unreadable and immutable to outsiders and ordinary members", async () => {
  const proposer = env.authenticatedContext("new-band-joiner-uid").firestore();
  const proposalRef = doc(proposer, "clubs/club-a/bands/band-a/equipment_proposals/private-p1");
  await assertSucceeds(setDoc(proposalRef, {
    equipmentId: "mixer-1", changes: { location: "Locker C" },
    comment: "Synthetic proposal", proposedByUid: "new-band-joiner-uid",
    status: "pending", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));

  const outsider = env.authenticatedContext("outsider-uid").firestore();
  await assertFails(getDoc(doc(outsider, "clubs/club-a/bands/band-a/equipment_proposals/private-p1")));

  await assertFails(updateDoc(proposalRef, {
    status: "rejected", reviewedByUid: "new-band-joiner-uid",
    reviewedAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(deleteDoc(proposalRef));
});

test("equipment proposals cannot be approved without the matching equipment write, while rejection needs no equipment mutation", async () => {
  const proposer = env.authenticatedContext("new-band-joiner-uid").firestore();
  const proposalRef = doc(proposer, "clubs/club-a/bands/band-a/equipment_proposals/p-no-mutation");
  await assertSucceeds(setDoc(proposalRef, {
    equipmentId: "mixer-1", changes: { location: "Locker B" },
    comment: "Move to locker B", proposedByUid: "new-band-joiner-uid",
    status: "pending", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));

  const master = env.authenticatedContext("member-uid").firestore();
  const withoutEquipmentWriteAt = Timestamp.now();
  const withoutEquipmentWrite = writeBatch(master);
  withoutEquipmentWrite.update(doc(master, "clubs/club-a/bands/band-a/equipment_proposals/p-no-mutation"), {
    status: "approved", reviewedByUid: "member-uid",
    reviewedAt: withoutEquipmentWriteAt, updatedAt: withoutEquipmentWriteAt
  });
  await assertFails(withoutEquipmentWrite.commit());

  const mismatchedAt = Timestamp.now();
  const mismatched = writeBatch(master);
  mismatched.update(doc(master, "clubs/club-a/bands/band-a/equipment_proposals/p-no-mutation"), {
    status: "approved", reviewedByUid: "member-uid",
    reviewedAt: mismatchedAt, updatedAt: mismatchedAt
  });
  mismatched.update(doc(master, "clubs/club-a/bands/band-a/equipment/mixer-1"), {
    location: "Locker D", updatedByUid: "member-uid", updatedAt: mismatchedAt
  });
  await assertFails(mismatched.commit());

  const rejectedAt = Timestamp.now();
  const rejection = writeBatch(master);
  rejection.update(doc(master, "clubs/club-a/bands/band-a/equipment_proposals/p-no-mutation"), {
    status: "rejected", reviewedByUid: "member-uid",
    reviewedAt: rejectedAt, updatedAt: rejectedAt
  });
  await assertSucceeds(rejection.commit());
});

test("club teachers can atomically approve multiple validated equipment corrections", async () => {
  const proposer = env.authenticatedContext("new-band-joiner-uid").firestore();
  const proposalRef = doc(proposer, "clubs/club-a/bands/band-a/equipment_proposals/p-multi");
  await assertSucceeds(setDoc(proposalRef, {
    equipmentId: "mixer-1",
    changes: { location: "Locker C", notes: "Checked after rehearsal", status: "maintenance" },
    comment: "Update several verified fields", proposedByUid: "new-band-joiner-uid",
    status: "pending", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));

  const teacher = env.authenticatedContext("teacher-uid").firestore();
  const approvedAt = Timestamp.now();
  const approval = writeBatch(teacher);
  approval.update(doc(teacher, "clubs/club-a/bands/band-a/equipment_proposals/p-multi"), {
    status: "approved", reviewedByUid: "teacher-uid",
    reviewedAt: approvedAt, updatedAt: approvedAt
  });
  approval.update(doc(teacher, "clubs/club-a/bands/band-a/equipment/mixer-1"), {
    location: "Locker C",
    notes: "Checked after rehearsal",
    status: "maintenance",
    updatedByUid: "teacher-uid",
    updatedAt: approvedAt
  });
  await assertSucceeds(approval.commit());

  const equipment = await getDoc(doc(proposer, "clubs/club-a/bands/band-a/equipment/mixer-1"));
  assert.equal(equipment.data()?.location, "Locker C");
  assert.equal(equipment.data()?.notes, "Checked after rehearsal");
  assert.equal(equipment.data()?.status, "maintenance");
});

test("club members without active band membership cannot create equipment correction proposals", async () => {
  const clubOnlyMember = env.authenticatedContext("pending-band-applicant-uid").firestore();
  await assertFails(setDoc(
    doc(clubOnlyMember, "clubs/club-a/bands/band-a/equipment_proposals/club-only"),
    {
      equipmentId: "mixer-1", changes: { location: "Locker C" },
      comment: "Club membership alone is not band membership",
      proposedByUid: "pending-band-applicant-uid",
      status: "pending", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    }
  ));
});

test("equipment proposal creation rejects missing targets, invalid fields and forged review states", async () => {
  const proposer = env.authenticatedContext("new-band-joiner-uid").firestore();
  const collectionPath = "clubs/club-a/bands/band-a/equipment_proposals";
  const validRecord = {
    equipmentId: "mixer-1", changes: { location: "Locker C" },
    comment: "Synthetic correction", proposedByUid: "new-band-joiner-uid",
    status: "pending", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  };

  await assertFails(setDoc(doc(proposer, collectionPath + "/missing-target"), {
    ...validRecord, equipmentId: "not-in-the-equipment-register"
  }));
  await assertFails(setDoc(doc(proposer, collectionPath + "/invalid-status"), {
    ...validRecord, changes: { status: "unrecognized" }
  }));
  await assertFails(setDoc(doc(proposer, collectionPath + "/unexpected-field"), {
    ...validRecord, changes: { admin: true }
  }));
  await assertFails(setDoc(doc(proposer, collectionPath + "/forged-review"), {
    ...validRecord, status: "approved"
  }));
});

test("the existing timetable mirror is readable but no client can write to it", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "clubs/club-a/timetables/mirror"), {
      title: "Read-only", startAt: Timestamp.now(), endAt: Timestamp.fromMillis(Date.now() + 3600000),
      location: "", note: "", createdByUid: "teacher-uid",
      createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
  });
  const member = env.authenticatedContext("member-uid").firestore();
  const teacher = env.authenticatedContext("teacher-uid").firestore();
  await assertSucceeds(getDoc(doc(member, "clubs/club-a/timetables/mirror")));
  await assertFails(setDoc(doc(teacher, "clubs/club-a/timetables/new"), {
    title: "Must not write", startAt: Timestamp.now(), endAt: Timestamp.fromMillis(Date.now() + 3600000),
    location: "", note: "", createdByUid: "teacher-uid",
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});

test("enabled legacy administrators inherit new manager authority; disabled admins do not", async () => {
  const enabled = env.authenticatedContext("legacy-admin-uid").firestore();
  const disabled = env.authenticatedContext("disabled-admin-uid").firestore();
  await assertSucceeds(getDocs(collection(enabled, "clubs/club-a/join_requests")));
  await assertSucceeds(setDoc(doc(enabled, "clubs/club-a/knowledge/legacy-admin-note"), {
    title: "Admin-authored", details: "Allowed by enabled legacy admin grant",
    tags: [], source: "Synthetic test", certainty: "confirmed", validity: "current",
    searchTokens: ["admin", "authored", "legacy"],
    createdByUid: "legacy-admin-uid", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(getDocs(collection(disabled, "clubs/club-a/join_requests")));
  await assertFails(setDoc(doc(disabled, "clubs/club-a/knowledge/disabled-admin-note"), {
    title: "Denied", details: "Disabled admin", tags: [], source: "Synthetic test",
    certainty: "confirmed", validity: "current", searchTokens: ["disabled", "admin"], createdByUid: "disabled-admin-uid",
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});

test("new profiles are UID-owner-only and reject client role escalation", async () => {
  const owner = env.authenticatedContext("new-user-uid").firestore();
  const other = env.authenticatedContext("other-user-uid").firestore();
  const profile = doc(owner, "users/new-user-uid");
  await assertSucceeds(setDoc(profile, {
    uid: "new-user-uid", displayName: "New user", schemaVersion: 1,
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertSucceeds(getDoc(profile));
  await assertFails(getDoc(doc(other, "users/new-user-uid")));
  await assertFails(updateDoc(profile, { role: "system_admin" }));
});

test("personal conversation accepts user messages but never client-created assistant messages", async () => {
  const owner = env.authenticatedContext("new-user-uid").firestore();
  const other = env.authenticatedContext("other-user-uid").firestore();
  const conversation = doc(owner, "users/new-user-uid/conversations/c1");
  await assertSucceeds(setDoc(conversation, {
    ownerUid: "new-user-uid", mode: "auto", title: "Test", summary: "",
    status: "active", schemaVersion: 1, createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertSucceeds(setDoc(doc(owner, "users/new-user-uid/conversations/c1/messages/m1"), {
    role: "user", text: "Hello", createdAt: Timestamp.now()
  }));
  await assertFails(setDoc(doc(owner, "users/new-user-uid/conversations/c1/messages/fake-assistant"), {
    role: "assistant", text: "Forged response", createdAt: Timestamp.now()
  }));
  await assertFails(getDoc(doc(other, "users/new-user-uid/conversations/c1")));
});

test("personal memories stay owner-only and deletable only by the owner", async () => {
  const owner = env.authenticatedContext("memory-owner-uid").firestore();
  const other = env.authenticatedContext("other-user-uid").firestore();
  const memory = doc(owner, "users/memory-owner-uid/memories/m1");
  await assertSucceeds(setDoc(memory, {
    ownerUid: "memory-owner-uid", category: "note", details: "Private",
    source: "Manual", certainty: "confirmed", validity: "current", schemaVersion: 1,
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(getDoc(doc(other, "users/memory-owner-uid/memories/m1")));
  await assertFails(deleteDoc(memory));
});

test("club join requests are pending-only and cannot be submitted for another UID", async () => {
  const applicant = env.authenticatedContext("applicant-uid").firestore();
  const ownRequest = doc(applicant, "clubs/club-a/join_requests/applicant-uid");
  await assertSucceeds(setDoc(ownRequest, {
    userUid: "applicant-uid", displayName: "Applicant", status: "pending",
    message: "Please approve", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(updateDoc(ownRequest, { status: "approved" }));
  await assertFails(setDoc(doc(applicant, "clubs/club-a/join_requests/someone-else"), {
    userUid: "someone-else", displayName: "Forged", status: "pending",
    message: "", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});

test("only a club manager can atomically approve a pending member", async () => {
  const applicant = env.authenticatedContext("applicant-uid").firestore();
  const teacher = env.authenticatedContext("teacher-uid").firestore();
  await assertSucceeds(setDoc(doc(applicant, "clubs/club-a/join_requests/applicant-uid"), {
    userUid: "applicant-uid", displayName: "Applicant", status: "pending",
    message: "", createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  const batch = writeBatch(teacher);
  batch.update(doc(teacher, "clubs/club-a/join_requests/applicant-uid"), {
    status: "approved", reviewedByUid: "teacher-uid",
    reviewedAt: Timestamp.now(), reviewNote: "", updatedAt: Timestamp.now()
  });
  batch.set(doc(teacher, "clubs/club-a/members/applicant-uid"), {
    uid: "applicant-uid", displayName: "Applicant", role: "member",
    status: "active", createdByUid: "teacher-uid",
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  await assertSucceeds(batch.commit());
  await assertSucceeds(getDoc(doc(applicant, "clubs/club-a/members/applicant-uid")));
});


test("owner-scoped active suppression requires a matching pointer and restores atomically in the additive overlay", async () => {
  const owner = env.authenticatedContext("memory-v2-owner-uid").firestore();
  const other = env.authenticatedContext("other-user-uid").firestore();
  const ref = doc(owner, "users/memory-v2-owner-uid/memory_suppressions/s1");
  const state = doc(owner, "users/memory-v2-owner-uid/memory_suppression_state/deleted-target-id");
  const create = writeBatch(owner);
  create.set(ref, {
    ownerUid: "memory-v2-owner-uid", targetMemoryId: "deleted-target-id",
    targetSchemaVersion: 2, reasonCode: "user_request", status: "active",
    schemaVersion: 1, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  create.set(state, {
    ownerUid: "memory-v2-owner-uid", targetMemoryId: "deleted-target-id",
    activeSuppressionId: "s1", status: "active", schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  await assertSucceeds(create.commit());
  await assertSucceeds(getDoc(ref));
  await assertFails(getDoc(doc(other, "users/memory-v2-owner-uid/memory_suppressions/s1")));
  await assertFails(setDoc(doc(owner, "users/memory-v2-owner-uid/memory_suppressions/bypass"), {
    ownerUid: "memory-v2-owner-uid", targetMemoryId: "another-target",
    targetSchemaVersion: 2, reasonCode: "user_request", status: "active",
    schemaVersion: 1, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
  await assertFails(updateDoc(ref, {
    status: "restored", restoredAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
  const restore = writeBatch(owner);
  restore.update(ref, {
    status: "restored", restoredAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  restore.update(state, {
    status: "restored", activeSuppressionId: null, updatedAt: serverTimestamp()
  });
  await assertSucceeds(restore.commit());
  await assertFails(deleteDoc(ref));
  const leak = writeBatch(owner);
  leak.set(doc(owner, "users/memory-v2-owner-uid/memory_suppressions/leak"), {
    ownerUid: "memory-v2-owner-uid", targetMemoryId: "m1",
    targetSchemaVersion: 1, reasonCode: "user_request", status: "active",
    details: "must not store memory text", schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  leak.set(doc(owner, "users/memory-v2-owner-uid/memory_suppression_state/m1"), {
    ownerUid: "memory-v2-owner-uid", targetMemoryId: "m1",
    activeSuppressionId: "leak", status: "active", schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  await assertFails(leak.commit());
});


test("suppression state is owner-only and must point to an active event in the same batch", async () => {
  const owner = env.authenticatedContext("memory-state-owner-uid").firestore();
  const outsider = env.authenticatedContext("other-user-uid").firestore();
  const event = doc(owner, "users/memory-state-owner-uid/memory_suppressions/event-1");
  const state = doc(owner, "users/memory-state-owner-uid/memory_suppression_state/m1");

  await assertFails(setDoc(event, {
    ownerUid: "memory-state-owner-uid", targetMemoryId: "m1", targetSchemaVersion: 2,
    reasonCode: "user_request", status: "active", schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
  await assertFails(setDoc(state, {
    ownerUid: "memory-state-owner-uid", targetMemoryId: "m1",
    activeSuppressionId: "event-1", status: "active", schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));

  const create = writeBatch(owner);
  create.set(event, {
    ownerUid: "memory-state-owner-uid", targetMemoryId: "m1", targetSchemaVersion: 2,
    reasonCode: "user_request", status: "active", schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  create.set(state, {
    ownerUid: "memory-state-owner-uid", targetMemoryId: "m1",
    activeSuppressionId: "event-1", status: "active", schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  await assertSucceeds(create.commit());
  await assertFails(getDoc(doc(outsider, "users/memory-state-owner-uid/memory_suppression_state/m1")));

  await assertFails(updateDoc(event, {
    status: "restored", restoredAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
  await assertFails(updateDoc(state, {
    status: "restored", activeSuppressionId: null, updatedAt: serverTimestamp()
  }));
  const restore = writeBatch(owner);
  restore.update(event, {
    status: "restored", restoredAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  restore.update(state, {
    status: "restored", activeSuppressionId: null, updatedAt: serverTimestamp()
  });
  await assertSucceeds(restore.commit());

  // A new suppression is valid after the previous event and pointer were restored.
  const event2 = doc(owner, "users/memory-state-owner-uid/memory_suppressions/event-2");
  const resuppressAfterRestore = writeBatch(owner);
  resuppressAfterRestore.set(event2, {
    ownerUid: "memory-state-owner-uid", targetMemoryId: "m1", targetSchemaVersion: 2,
    reasonCode: "user_request", status: "active", schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  resuppressAfterRestore.update(state, {
    status: "active", activeSuppressionId: "event-2", updatedAt: serverTimestamp()
  });
  await assertSucceeds(resuppressAfterRestore.commit());

  // Replacing event-2 while it remains active, without restoring it atomically, is denied.
  const event3 = doc(owner, "users/memory-state-owner-uid/memory_suppressions/event-3");
  const swapBeforeRestore = writeBatch(owner);
  swapBeforeRestore.set(event3, {
    ownerUid: "memory-state-owner-uid", targetMemoryId: "m1", targetSchemaVersion: 2,
    reasonCode: "user_request", status: "active", schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  swapBeforeRestore.update(state, {
    status: "active", activeSuppressionId: "event-3", updatedAt: serverTimestamp()
  });
  await assertFails(swapBeforeRestore.commit());

  const wrongPointer = doc(owner, "users/memory-state-owner-uid/memory_suppression_state/m2");
  await assertFails(setDoc(wrongPointer, {
    ownerUid: "memory-state-owner-uid", targetMemoryId: "m2",
    activeSuppressionId: "event-1", status: "active", schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
  await assertFails(deleteDoc(state));
  await assertFails(setDoc(doc(owner, "users/memory-state-owner-uid/memory_suppression_state/standalone-restored"), {
    ownerUid: "memory-state-owner-uid", targetMemoryId: "standalone-restored",
    activeSuppressionId: null, status: "restored", schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
});

test("active club and band members can read scoped knowledge but outsiders cannot", async () => {
  const member = env.authenticatedContext("member-uid").firestore();
  const outsider = env.authenticatedContext("outsider-uid").firestore();
  await assertSucceeds(getDoc(doc(member, "clubs/club-a/knowledge/known-note")));
  await assertFails(getDoc(doc(outsider, "clubs/club-a/knowledge/known-note")));
  await assertSucceeds(getDoc(doc(member, "clubs/club-a/bands/band-a/knowledge/band-note")));
  await assertFails(getDoc(doc(outsider, "clubs/club-a/bands/band-a/knowledge/band-note")));
});

test("personal memory schema v2 is owner-only and cannot create shared or externally visible records", async () => {
  const owner = env.authenticatedContext("memory-v2-owner-uid").firestore();
  const other = env.authenticatedContext("other-user-uid").firestore();
  const ref = doc(owner, "users/memory-v2-owner-uid/memories/v2-private");
  await assertSucceeds(setDoc(ref, {
    ownerUid: "memory-v2-owner-uid", createdByUid: "memory-v2-owner-uid",
    scopeType: "personal", scopeId: "memory-v2-owner-uid",
    privacy: "private", classificationStatus: "classified",
    category: "learning", details: "Synthetic private v2 note",
    source: "Manual entry", sourceType: "manual_entry",
    sourceUid: "memory-v2-owner-uid", sourceId: "source-doc-1",
    assertionType: "user_statement", certainty: "user_stated",
    validity: "current", memoryType: "fact", memoryPriority: 5,
    referencePriority: "context-dependent", temporary: false,
    reviewAfterYears: 2, tags: ["synthetic"], schemaVersion: 2,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
  await assertSucceeds(getDoc(ref));
  await assertFails(getDoc(doc(other, "users/memory-v2-owner-uid/memories/v2-private")));
  await assertFails(deleteDoc(ref));
  await assertFails(setDoc(doc(owner, "users/memory-v2-owner-uid/memories/v2-shared"), {
    ownerUid: "memory-v2-owner-uid", createdByUid: "memory-v2-owner-uid",
    scopeType: "club", scopeId: "club", privacy: "non-private",
    classificationStatus: "classified", category: "learning",
    details: "Must not be promoted by changing schema fields",
    source: "Manual entry", sourceType: "manual_entry",
    sourceUid: "memory-v2-owner-uid", sourceId: "",
    assertionType: "user_statement", certainty: "user_stated",
    validity: "current", memoryType: "fact", memoryPriority: 5,
    referencePriority: "context-dependent", temporary: false,
    reviewAfterYears: 2, tags: [], schemaVersion: 2,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
});


test("active members can read existing Admin avatar files; only System Admin can change them", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "light_avatar_config/main"), {
      betaEnabled: false, liveDayEnabled: false, updatedAt: 1766650000000,
      updatedBy: "root-system-admin-uid"
    });
    await setDoc(doc(db, "light_avatar_files/oto"), {
      role: "oto", name: "oto.glb", extension: "glb",
      mimeType: "model/gltf-binary", size: 1024, chunkCount: 1,
      enabled: true, updatedAt: 1766650000000, updatedBy: "root-system-admin-uid"
    });
    await setDoc(doc(db, "light_avatar_files/oto/chunks/0"), {
      index: 0, data: "AAECAw==", createdAt: 1766650000000
    });
  });
  const member = env.authenticatedContext("member-uid").firestore();
  const outsider = env.authenticatedContext("outsider-avatar-uid").firestore();
  const root = env.authenticatedContext("root-system-admin-uid").firestore();
  await assertSucceeds(getDoc(doc(member, "light_avatar_files/oto")));
  await assertSucceeds(getDoc(doc(member, "light_avatar_files/oto/chunks/0")));
  await assertSucceeds(getDoc(doc(member, "light_avatar_config/main")));
  await assertFails(getDoc(doc(outsider, "light_avatar_files/oto")));
  await assertFails(getDoc(doc(outsider, "light_avatar_config/main")));
  await assertFails(setDoc(doc(member, "light_avatar_config/main"), {
    betaEnabled: true, liveDayEnabled: false, updatedAt: serverTimestamp(),
    updatedBy: "member-uid"
  }));
  await assertSucceeds(setDoc(doc(root, "light_avatar_config/main"), {
    betaEnabled: false, liveDayEnabled: false, updatedAt: 1766650001000,
    updatedBy: "root-system-admin-uid"
  }));
});


test("existing-project band formation requests require an open matching formation window", async () => {
  const member = env.authenticatedContext("member-uid").firestore();
  const valid = {
    requestedByUid: "member-uid",
    name: "Window Band",
    description: "Formation-window test",
    proposedMemberUids: ["member-uid"],
    formationWindow: "year1_first_half",
    status: "pending",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  await assertSucceeds(setDoc(doc(member, "clubs/club-a/band_requests/window-valid"), valid));
  await assertFails(setDoc(doc(member, "clubs/club-a/band_requests/window-mismatch"), {
    ...valid, formationWindow: "year2_plus"
  }));
  await assertFails(setDoc(doc(member, "clubs/light-music-club/band_requests/window-closed"), {
    ...valid, formationWindow: "year1_first_half"
  }));
});

test("existing-project band approval must create a band in the exact requested formation window", async () => {
  const member = env.authenticatedContext("member-uid").firestore();
  const requestRef = doc(member, "clubs/club-a/band_requests/atomic-window");
  await assertSucceeds(setDoc(requestRef, {
    requestedByUid: "member-uid",
    name: "Atomic Window Band",
    description: "Band request",
    proposedMemberUids: ["member-uid"],
    formationWindow: "year1_first_half",
    status: "pending",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  }));

  const manager = env.authenticatedContext("legacy-teacher-admin-uid").firestore();
  const bandRef = doc(manager, "clubs/club-a/bands/atomic-window-band");
  const makeApproval = (formationWindow) => {
    const batch = writeBatch(manager);
    batch.update(doc(manager, "clubs/club-a/band_requests/atomic-window"), {
      status: "approved",
      reviewedByUid: "legacy-teacher-admin-uid",
      reviewedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      bandId: "atomic-window-band"
    });
    batch.set(bandRef, {
      bandId: "atomic-window-band",
      name: "Atomic Window Band",
      description: "Band request",
      status: "active",
      createdByUid: "member-uid",
      masterUid: null,
      masterElectionStatus: "pending_policy",
      formationWindow,
      sourceRequestId: "atomic-window",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    return batch;
  };
  await assertFails(makeApproval("year2_plus").commit());
  const stillPending = await assertSucceeds(getDoc(doc(manager, "clubs/club-a/band_requests/atomic-window")));
  assert.equal(stillPending.data().status, "pending");
  await assertSucceeds(makeApproval("year1_first_half").commit());
});

test("formation-window changes require a matching append-only manager audit in the same atomic write", async () => {
  const manager = env.authenticatedContext("legacy-teacher-admin-uid").firestore();
  const clubRef = doc(manager, "clubs/club-a");
  await assertFails(updateDoc(clubRef, {
    bandFormationWindow: "year1_second_half",
    bandFormationAuditId: "missing-audit",
    updatedAt: serverTimestamp()
  }));

  const batch = writeBatch(manager);
  batch.update(clubRef, {
    bandFormationWindow: "year1_second_half",
    bandFormationAuditId: "window-transition",
    updatedAt: serverTimestamp()
  });
  batch.set(doc(manager, "clubs/club-a/audit_logs/window-transition"), {
    actorUid: "legacy-teacher-admin-uid",
    action: "band_formation_window_changed",
    previousValue: "year1_first_half",
    nextValue: "year1_second_half",
    createdAt: serverTimestamp()
  });
  await assertSucceeds(batch.commit());

  await assertFails(updateDoc(doc(manager, "clubs/club-a/audit_logs/window-transition"), {
    nextValue: "year2_plus"
  }));
  await assertFails(deleteDoc(doc(manager, "clubs/club-a/audit_logs/window-transition")));
});

test("first formation-window initialization treats a missing field as closed and still requires an audit", async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "clubs/club-without-window"), {
      clubId: "club-without-window", name: "No Window", status: "active"
    });
  });
  const manager = env.authenticatedContext("legacy-teacher-admin-uid").firestore();
  const batch = writeBatch(manager);
  batch.update(doc(manager, "clubs/club-without-window"), {
    bandFormationWindow: "year1_first_half",
    bandFormationAuditId: "initial-window",
    updatedAt: serverTimestamp()
  });
  batch.set(doc(manager, "clubs/club-without-window/audit_logs/initial-window"), {
    actorUid: "legacy-teacher-admin-uid",
    action: "band_formation_window_changed",
    previousValue: "closed",
    nextValue: "year1_first_half",
    createdAt: serverTimestamp()
  });
  await assertSucceeds(batch.commit());
});
