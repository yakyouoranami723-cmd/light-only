import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test, { before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  serverTimestamp,
  updateDoc,
  writeBatch
} from 'firebase/firestore';

const here = path.dirname(fileURLToPath(import.meta.url));
const rules = await readFile(path.join(here, '..', 'firestore.rules'), 'utf8');
let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-raimei-fresh-rules',
    firestore: { rules }
  });
});

after(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'system/config'), { schemaVersion: 1, assistantModeDefault: 'auto' });
    await setDoc(doc(db, 'system_admins/admin-uid-0001'), {
      uid: 'admin-uid-0001', role: 'system_admin', enabled: true
    });
    await setDoc(doc(db, 'clubs/club-a'), { clubId: 'club-a', name: 'Test Club', status: 'active', bandFormationWindow: 'year1_first_half' });
    await setDoc(doc(db, 'clubs/club-a/members/member-uid-0001'), {
      uid: 'member-uid-0001', status: 'active', role: 'member'
    });
    await setDoc(doc(db, 'clubs/club-a/members/teacher-uid-0001'), {
      uid: 'teacher-uid-0001', status: 'active', role: 'teacher'
    });
    await setDoc(doc(db, 'clubs/light-music-club'), {
      clubId: 'light-music-club', name: 'Light Music Club', status: 'active', bandFormationWindow: 'closed'
    });
    await setDoc(doc(db, 'clubs/light-music-club/members/member-uid-0001'), {
      uid: 'member-uid-0001', status: 'active', role: 'member'
    });
    await setDoc(doc(db, 'clubs/club-a/bands/band-a'), { bandId: 'band-a', name: 'Band A', status: 'active' });
    await setDoc(doc(db, 'clubs/club-a/bands/band-a/members/member-uid-0001'), {
      uid: 'member-uid-0001', status: 'active', role: 'member'
    });
    await setDoc(doc(db, 'clubs/club-a/bands/band-a/events/event-a'), {
      title: 'Test live', createdByUid: 'admin-uid-0001'
    });
    await setDoc(doc(db, 'users/member-uid-0001'), {
      uid: 'member-uid-0001', displayName: 'Member', schemaVersion: 1
    });
    await setDoc(doc(db, 'users/member-uid-0001/notifications/n1'), {
      title: 'Test notice', isRead: false, isCompleted: false
    });
  });
});

test('active club members can read published club history but cannot publish, edit or delete it', async () => {
  const managerDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  const historyRef = doc(managerDb, 'clubs/club-a/history/history-1');
  await assertSucceeds(setDoc(historyRef, {
    category: 'live', occurredAt: Timestamp.fromDate(new Date('2026-06-01T10:00:00Z')),
    title: 'Spring Live', details: 'PA support for the club event', source: 'Club report',
    certainty: 'confirmed', validity: 'historical', tags: ['live', 'PA'],
    relatedBandId: null, createdByUid: 'teacher-uid-0001', createdAt: serverTimestamp()
  }));
  await assertSucceeds(getDoc(doc(memberDb, 'clubs/club-a/history/history-1')));
  await assertFails(setDoc(doc(memberDb, 'clubs/club-a/history/member-write'), {
    category: 'live', occurredAt: serverTimestamp(), title: 'Member write', details: 'Not permitted',
    source: 'Member', certainty: 'confirmed', validity: 'historical', tags: [],
    relatedBandId: null, createdByUid: 'member-uid-0001', createdAt: serverTimestamp()
  }));
  await assertFails(updateDoc(historyRef, { title: 'Unreviewed edit' }));
  await assertFails(deleteDoc(historyRef));
});

test('active band members can propose equipment corrections, but managers must finalize the matching update atomically', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'clubs/club-a/bands/band-a/equipment/mixer-1'), {
      name: 'Main Mixer', category: 'PA', manufacturer: 'Example', model: 'M-8',
      location: 'Locker A', notes: '', status: 'available',
      createdByUid: 'teacher-uid-0001', updatedByUid: 'teacher-uid-0001',
      createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
  });
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  const proposalRef = doc(memberDb, 'clubs/club-a/bands/band-a/equipment_proposals/p1');
  await assertSucceeds(setDoc(proposalRef, {
    equipmentId: 'mixer-1', changes: { location: 'Locker B' }, comment: 'Relocated after rehearsal',
    proposedByUid: 'member-uid-0001', status: 'pending',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));

  const selfApproval = writeBatch(memberDb);
  selfApproval.update(proposalRef, {
    status: 'approved', reviewedByUid: 'member-uid-0001',
    reviewedAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  selfApproval.update(doc(memberDb, 'clubs/club-a/bands/band-a/equipment/mixer-1'), {
    location: 'Locker B', updatedByUid: 'member-uid-0001', updatedAt: Timestamp.now()
  });
  await assertFails(selfApproval.commit());

  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const mismatchTime = Timestamp.now();
  const mismatchedApproval = writeBatch(teacherDb);
  mismatchedApproval.update(doc(teacherDb, 'clubs/club-a/bands/band-a/equipment_proposals/p1'), {
    status: 'approved', reviewedByUid: 'teacher-uid-0001',
    reviewedAt: mismatchTime, updatedAt: mismatchTime
  });
  mismatchedApproval.update(doc(teacherDb, 'clubs/club-a/bands/band-a/equipment/mixer-1'), {
    location: 'Wrong Locker', updatedByUid: 'teacher-uid-0001', updatedAt: mismatchTime
  });
  await assertFails(mismatchedApproval.commit());

  const now = Timestamp.now();
  const validApproval = writeBatch(teacherDb);
  validApproval.update(doc(teacherDb, 'clubs/club-a/bands/band-a/equipment_proposals/p1'), {
    status: 'approved', reviewedByUid: 'teacher-uid-0001',
    reviewedAt: now, updatedAt: now
  });
  validApproval.update(doc(teacherDb, 'clubs/club-a/bands/band-a/equipment/mixer-1'), {
    location: 'Locker B', updatedByUid: 'teacher-uid-0001', updatedAt: now
  });
  await assertSucceeds(validApproval.commit());
  await assertSucceeds(getDoc(doc(memberDb, 'clubs/club-a/bands/band-a/equipment/mixer-1')));
});

test('a manager can reject an equipment correction proposal without changing the equipment record', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'clubs/club-a/bands/band-a/equipment/mixer-1'), {
      name: 'Main Mixer', category: 'PA', manufacturer: 'Example', model: 'M-8',
      location: 'Locker A', notes: '', status: 'available',
      createdByUid: 'teacher-uid-0001', updatedByUid: 'teacher-uid-0001',
      createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
  });
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  const proposalRef = doc(memberDb, 'clubs/club-a/bands/band-a/equipment_proposals/p2');
  await assertSucceeds(setDoc(proposalRef, {
    equipmentId: 'mixer-1', changes: { notes: 'Check connector' }, comment: '',
    proposedByUid: 'member-uid-0001', status: 'pending',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  await assertSucceeds(updateDoc(doc(teacherDb, 'clubs/club-a/bands/band-a/equipment_proposals/p2'), {
    status: 'rejected', reviewedByUid: 'teacher-uid-0001',
    reviewedAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});

test('unauthenticated visitors cannot read system config or user profiles', async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, 'system/config')));
  await assertFails(getDoc(doc(db, 'users/member-uid-0001')));
});

test('a user can create their own minimal profile', async () => {
  const db = env.authenticatedContext('new-user-uid-0001').firestore();
  await assertSucceeds(setDoc(doc(db, 'users/new-user-uid-0001'), {
    uid: 'new-user-uid-0001', displayName: 'New User', schemaVersion: 1,
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});

test('a user cannot read or overwrite another user profile', async () => {
  const db = env.authenticatedContext('other-user-uid-0001').firestore();
  await assertFails(getDoc(doc(db, 'users/member-uid-0001')));
  await assertFails(setDoc(doc(db, 'users/member-uid-0001'), {
    uid: 'member-uid-0001', displayName: 'Overwritten', schemaVersion: 1
  }));
});

test('profile role escalation is denied', async () => {
  const db = env.authenticatedContext('member-uid-0001').firestore();
  await assertFails(updateDoc(doc(db, 'users/member-uid-0001'), {
    role: 'system_admin'
  }));
});

test('a user can create a private conversation and immutable messages', async () => {
  const db = env.authenticatedContext('member-uid-0001').firestore();
  await assertSucceeds(setDoc(doc(db, 'users/member-uid-0001/conversations/c1'), {
    ownerUid: 'member-uid-0001', mode: 'auto', title: 'Private chat', status: 'active',
    schemaVersion: 1, createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertSucceeds(setDoc(doc(db, 'users/member-uid-0001/conversations/c1/messages/m1'), {
    role: 'user', text: 'Hello', createdAt: Timestamp.now()
  }));
  await assertFails(updateDoc(doc(db, 'users/member-uid-0001/conversations/c1/messages/m1'), {
    text: 'Edited'
  }));
});

test('another user cannot read a private conversation', async () => {
  const db = env.authenticatedContext('other-user-uid-0001').firestore();
  await assertFails(getDoc(doc(db, 'users/member-uid-0001/conversations/c1')));
});

test('personal memories are owner-only', async () => {
  const ownerDb = env.authenticatedContext('member-uid-0001').firestore();
  const otherDb = env.authenticatedContext('other-user-uid-0001').firestore();
  await assertSucceeds(setDoc(doc(ownerDb, 'users/member-uid-0001/memories/m1'), {
    ownerUid: 'member-uid-0001', category: 'learning', details: 'Private note', source: 'Manual entry',
    certainty: 'confirmed', validity: 'current', schemaVersion: 1,
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(getDoc(doc(otherDb, 'users/member-uid-0001/memories/m1')));
});

test('personal memories enforce bounded details and provenance', async () => {
  const db = env.authenticatedContext('member-uid-0001').firestore();
  await assertFails(setDoc(doc(db, 'users/member-uid-0001/memories/no-source'), {
    ownerUid: 'member-uid-0001', category: 'note', details: 'Missing source',
    certainty: 'confirmed', validity: 'current', schemaVersion: 1,
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(setDoc(doc(db, 'users/member-uid-0001/memories/too-long'), {
    ownerUid: 'member-uid-0001', category: 'note', details: 'x'.repeat(4001), source: 'Manual',
    certainty: 'confirmed', validity: 'current', schemaVersion: 1,
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});


test('active suppression events require an atomic pointer and restoration requires the matching pointer transition', async () => {
  const ownerDb = env.authenticatedContext('member-uid-0001').firestore();
  const otherDb = env.authenticatedContext('other-user-uid-0001').firestore();
  await assertSucceeds(setDoc(doc(ownerDb, 'users/member-uid-0001/memories/m1'), {
    ownerUid: 'member-uid-0001', category: 'note', details: 'Private note', source: 'Manual',
    certainty: 'confirmed', validity: 'current', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));

  const ref = doc(ownerDb, 'users/member-uid-0001/memory_suppressions/s1');
  const state = doc(ownerDb, 'users/member-uid-0001/memory_suppression_state/m1');
  const create = writeBatch(ownerDb);
  create.set(ref, {
    ownerUid: 'member-uid-0001', targetMemoryId: 'm1', targetSchemaVersion: 1,
    reasonCode: 'user_request', status: 'active', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  create.set(state, {
    ownerUid: 'member-uid-0001', targetMemoryId: 'm1',
    activeSuppressionId: 's1', status: 'active', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  await assertSucceeds(create.commit());
  await assertSucceeds(getDoc(ref));
  await assertFails(getDoc(doc(otherDb, 'users/member-uid-0001/memory_suppressions/s1')));
  await assertFails(getDoc(doc(otherDb, 'users/member-uid-0001/memory_suppression_state/m1')));

  await assertFails(setDoc(doc(ownerDb, 'users/member-uid-0001/memory_suppressions/event-without-pointer'), {
    ownerUid: 'member-uid-0001', targetMemoryId: 'm1', targetSchemaVersion: 1,
    reasonCode: 'user_request', status: 'active', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
  await assertFails(updateDoc(ref, {
    status: 'restored', restoredAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));

  const restore = writeBatch(ownerDb);
  restore.update(ref, {
    status: 'restored', restoredAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  restore.update(state, {
    status: 'restored', activeSuppressionId: null, updatedAt: serverTimestamp()
  });
  await assertSucceeds(restore.commit());
  await assertFails(updateDoc(ref, {
    status: 'active', updatedAt: serverTimestamp()
  }));
  await assertFails(deleteDoc(ref));
});


test('memory suppression state atomically permits one active event per memory', async () => {
  const owner = env.authenticatedContext('member-uid-0001').firestore();
  const other = env.authenticatedContext('other-user-uid-0001').firestore();
  const event1 = doc(owner, 'users/member-uid-0001/memory_suppressions/event-1');
  const state = doc(owner, 'users/member-uid-0001/memory_suppression_state/m1');

  // Neither side of an active suppression pair may be created independently.
  await assertFails(setDoc(event1, {
    ownerUid: 'member-uid-0001', targetMemoryId: 'm1', targetSchemaVersion: 1,
    reasonCode: 'user_request', status: 'active', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
  await assertFails(setDoc(state, {
    ownerUid: 'member-uid-0001', targetMemoryId: 'm1',
    activeSuppressionId: 'event-1', status: 'active', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));

  const create = writeBatch(owner);
  create.set(event1, {
    ownerUid: 'member-uid-0001', targetMemoryId: 'm1', targetSchemaVersion: 1,
    reasonCode: 'user_request', status: 'active', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  create.set(state, {
    ownerUid: 'member-uid-0001', targetMemoryId: 'm1',
    activeSuppressionId: 'event-1', status: 'active', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  await assertSucceeds(create.commit());
  await assertSucceeds(getDoc(state));
  await assertFails(getDoc(doc(other, 'users/member-uid-0001/memory_suppression_state/m1')));

  // Restore must also update both sides atomically.
  await assertFails(updateDoc(event1, {
    status: 'restored', restoredAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
  await assertFails(updateDoc(state, {
    status: 'restored', activeSuppressionId: null, updatedAt: serverTimestamp()
  }));

  const event2 = doc(owner, 'users/member-uid-0001/memory_suppressions/event-2');
  const replaceWithoutRestore = writeBatch(owner);
  replaceWithoutRestore.set(event2, {
    ownerUid: 'member-uid-0001', targetMemoryId: 'm1', targetSchemaVersion: 1,
    reasonCode: 'user_request', status: 'active', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  replaceWithoutRestore.update(state, {
    status: 'active', activeSuppressionId: 'event-2', updatedAt: serverTimestamp()
  });
  await assertFails(replaceWithoutRestore.commit());

  const restore = writeBatch(owner);
  restore.update(event1, {
    status: 'restored', restoredAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  restore.update(state, {
    status: 'restored', activeSuppressionId: null, updatedAt: serverTimestamp()
  });
  await assertSucceeds(restore.commit());

  const resuppress = writeBatch(owner);
  resuppress.set(event2, {
    ownerUid: 'member-uid-0001', targetMemoryId: 'm1', targetSchemaVersion: 1,
    reasonCode: 'user_request', status: 'active', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  resuppress.update(state, {
    status: 'active', activeSuppressionId: 'event-2', updatedAt: serverTimestamp()
  });
  await assertSucceeds(resuppress.commit());

  const duplicateEvent = doc(owner, 'users/member-uid-0001/memory_suppressions/event-3');
  const replaceActivePointer = writeBatch(owner);
  replaceActivePointer.set(duplicateEvent, {
    ownerUid: 'member-uid-0001', targetMemoryId: 'm1', targetSchemaVersion: 1,
    reasonCode: 'user_request', status: 'active', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  replaceActivePointer.update(state, {
    status: 'active', activeSuppressionId: 'event-3', updatedAt: serverTimestamp()
  });
  await assertFails(replaceActivePointer.commit());

  const forged = doc(owner, 'users/member-uid-0001/memory_suppression_state/missing-event');
  await assertFails(setDoc(forged, {
    ownerUid: 'member-uid-0001', targetMemoryId: 'missing-event',
    activeSuppressionId: 'not-created', status: 'active', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
  await assertFails(deleteDoc(state));
  await assertFails(setDoc(doc(owner, 'users/member-uid-0001/memory_suppression_state/standalone-restored'), {
    ownerUid: 'member-uid-0001', targetMemoryId: 'standalone-restored',
    activeSuppressionId: null, status: 'restored', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
});

test('legacy active suppression without a state pointer can be restored without creating one', async () => {
  const uid = 'legacy-suppression-owner';
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users/' + uid + '/memory_suppressions/legacy-event'), {
      ownerUid: uid, targetMemoryId: 'legacy-memory', targetSchemaVersion: 1,
      reasonCode: 'user_request', status: 'active', schemaVersion: 1,
      createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
  });
  const owner = env.authenticatedContext(uid).firestore();
  await assertSucceeds(updateDoc(doc(owner, 'users/' + uid + '/memory_suppressions/legacy-event'), {
    status: 'restored', restoredAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
  const legacyPointer = await assertSucceeds(getDoc(doc(owner, 'users/' + uid + '/memory_suppression_state/legacy-memory')));
  assert.equal(legacyPointer.exists(), false);
});

test('memory suppression rejects extra personal content and preserves orphaned tombstones', async () => {
  const ownerDb = env.authenticatedContext('member-uid-0001').firestore();
  const otherDb = env.authenticatedContext('other-user-uid-0001').firestore();
  const orphan = doc(ownerDb, 'users/member-uid-0001/memory_suppressions/orphan');
  const orphanState = doc(ownerDb, 'users/member-uid-0001/memory_suppression_state/deleted-memory-id');
  const orphanBatch = writeBatch(ownerDb);
  orphanBatch.set(orphan, {
    ownerUid: 'member-uid-0001', targetMemoryId: 'deleted-memory-id', targetSchemaVersion: 2,
    reasonCode: 'user_request', status: 'active', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  orphanBatch.set(orphanState, {
    ownerUid: 'member-uid-0001', targetMemoryId: 'deleted-memory-id',
    activeSuppressionId: 'orphan', status: 'active', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  await assertSucceeds(orphanBatch.commit());

  const leaked = writeBatch(ownerDb);
  leaked.set(doc(ownerDb, 'users/member-uid-0001/memory_suppressions/leak'), {
    ownerUid: 'member-uid-0001', targetMemoryId: 'private-id', targetSchemaVersion: 1,
    reasonCode: 'user_request', status: 'active', schemaVersion: 1,
    details: 'private memory content', createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  leaked.set(doc(ownerDb, 'users/member-uid-0001/memory_suppression_state/private-id'), {
    ownerUid: 'member-uid-0001', targetMemoryId: 'private-id',
    activeSuppressionId: 'leak', status: 'active', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  await assertFails(leaked.commit());
  await assertFails(setDoc(doc(otherDb, 'users/member-uid-0001/memory_suppressions/foreign'), {
    ownerUid: 'member-uid-0001', targetMemoryId: 'memory-id', targetSchemaVersion: 1,
    reasonCode: 'user_request', status: 'active', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
});


test('a user can resubmit a rejected join request but cannot edit a pending request', async () => {
  const db = env.authenticatedContext('new-user-uid-0005').firestore();
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users/new-user-uid-0005'), {
      uid: 'new-user-uid-0005', displayName: 'Applicant', schemaVersion: 1
    });
    await setDoc(doc(context.firestore(), 'clubs/club-a/join_requests/new-user-uid-0005'), {
      userUid: 'new-user-uid-0005', displayName: 'Applicant', status: 'rejected',
      message: 'First request', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
    await setDoc(doc(context.firestore(), 'clubs/club-a/join_requests/member-uid-0001'), {
      userUid: 'member-uid-0001', displayName: 'Member', status: 'pending',
      message: 'Pending request', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
  });
  await assertSucceeds(updateDoc(doc(db, 'clubs/club-a/join_requests/new-user-uid-0005'), {
    status: 'pending', message: 'Updated request', updatedAt: serverTimestamp()
  }));
  await assertFails(updateDoc(doc(db, 'clubs/club-a/join_requests/member-uid-0001'), {
    status: 'pending', message: 'Tampered', updatedAt: Timestamp.now()
  }));
});

test('a teacher can atomically approve a join request and create active membership', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'users/new-user-uid-0006'), {
      uid: 'new-user-uid-0006', displayName: 'Applicant', schemaVersion: 1
    });
    await setDoc(doc(db, 'clubs/club-a/join_requests/new-user-uid-0006'), {
      userUid: 'new-user-uid-0006', displayName: 'Applicant', status: 'pending',
      message: 'Please approve', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
  });
  const db = env.authenticatedContext('teacher-uid-0001').firestore();
  const batch = writeBatch(db);
  batch.update(doc(db, 'clubs/club-a/join_requests/new-user-uid-0006'), {
    status: 'approved', reviewedByUid: 'teacher-uid-0001',
    reviewedAt: serverTimestamp(), updatedAt: serverTimestamp(), reviewNote: ''
  });
  batch.set(doc(db, 'clubs/club-a/members/new-user-uid-0006'), {
    uid: 'new-user-uid-0006', displayName: 'Applicant', role: 'member', status: 'active',
    createdByUid: 'teacher-uid-0001', createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  await assertSucceeds(batch.commit());
  await assertSucceeds(getDoc(doc(db, 'clubs/club-a/members/new-user-uid-0006')));
});

test('an ordinary club member cannot approve another member', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'clubs/club-a/join_requests/new-user-uid-0007'), {
      userUid: 'new-user-uid-0007', displayName: 'Applicant', status: 'pending',
      message: 'Please approve', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
  });
  const db = env.authenticatedContext('member-uid-0001').firestore();
  await assertFails(updateDoc(doc(db, 'clubs/club-a/join_requests/new-user-uid-0007'), {
    status: 'approved', reviewedByUid: 'member-uid-0001', reviewedAt: Timestamp.now()
  }));
});

test('a registered user can submit a pending club join request but cannot add themselves as a member', async () => {
  const db = env.authenticatedContext('new-user-uid-0002').firestore();
  await assertSucceeds(setDoc(doc(db, 'users/new-user-uid-0002'), {
    uid: 'new-user-uid-0002', displayName: 'Applicant', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
  await assertSucceeds(setDoc(doc(db, 'clubs/club-a/join_requests/new-user-uid-0002'), {
    userUid: 'new-user-uid-0002', displayName: 'Applicant', status: 'pending',
    message: 'Please add me', createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
  await assertFails(setDoc(doc(db, 'clubs/club-a/members/new-user-uid-0002'), {
    uid: 'new-user-uid-0002', role: 'club_admin', status: 'active'
  }));
});

test('an active club member can read the club and band they belong to', async () => {
  const db = env.authenticatedContext('member-uid-0001').firestore();
  await assertSucceeds(getDoc(doc(db, 'clubs/club-a')));
  await assertSucceeds(getDoc(doc(db, 'clubs/club-a/bands/band-a/events/event-a')));
});

test('a user outside the band cannot read band events', async () => {
  const db = env.authenticatedContext('new-user-uid-0003').firestore();
  await assertFails(getDoc(doc(db, 'clubs/club-a/bands/band-a/events/event-a')));
});

test('an active band member can report a trouble with an immutable report event', async () => {
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  const otherDb = env.authenticatedContext('new-user-uid-0004').firestore();
  const troubleRef = doc(memberDb, 'clubs/club-a/bands/band-a/troubles/new-trouble');
  const eventRef = doc(memberDb, 'clubs/club-a/bands/band-a/troubles/new-trouble/updates/report-1');
  const reportBatch = writeBatch(memberDb);
  reportBatch.set(troubleRef, {
    title: 'Input issue', description: 'No signal from mixer',
    equipmentId: '', priority: 'P2',
    fieldStatus: 'open', investigationStatus: 'not_started',
    reporterUid: 'member-uid-0001', createdByUid: 'member-uid-0001',
    updatedByUid: 'member-uid-0001', initialUpdateId: 'report-1', lastUpdateId: 'report-1',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  reportBatch.set(eventRef, {
    action: 'reported', actorUid: 'member-uid-0001', createdByUid: 'member-uid-0001',
    previousFieldStatus: null, fieldStatus: 'open',
    previousInvestigationStatus: null, investigationStatus: 'not_started',
    note: 'No signal from mixer', createdAt: Timestamp.now()
  });
  await assertSucceeds(reportBatch.commit());
  await assertSucceeds(getDoc(eventRef));
  await assertSucceeds(updateDoc(troubleRef, { description: 'Input cable checked', updatedAt: Timestamp.now() }));
  await assertFails(updateDoc(troubleRef, { fieldStatus: 'restored', updatedAt: Timestamp.now() }));
  await assertFails(updateDoc(eventRef, { note: 'edited' }));
  await assertFails(setDoc(doc(otherDb, 'clubs/club-a/bands/band-a/troubles/forged-trouble'), {
    title: 'Forged', description: 'Forged report', equipmentId: '', priority: 'P2',
    fieldStatus: 'open', investigationStatus: 'not_started',
    reporterUid: 'new-user-uid-0004', createdByUid: 'new-user-uid-0004',
    updatedByUid: 'new-user-uid-0004', initialUpdateId: 'bad', lastUpdateId: 'bad',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});

test('band managers update independent trouble states with an immutable audit event', async () => {
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  const troubleRef = doc(teacherDb, 'clubs/club-a/bands/band-a/troubles/t1');
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'clubs/club-a/bands/band-a/troubles/t1'), {
      title: 'Sound issue', description: 'No output', equipmentId: 'mixer-1',
      priority: 'P1', fieldStatus: 'open', investigationStatus: 'not_started',
      reporterUid: 'member-uid-0001', createdByUid: 'member-uid-0001',
      updatedByUid: 'member-uid-0001', initialUpdateId: 'report-0', lastUpdateId: 'report-0',
      createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
    await setDoc(doc(db, 'clubs/club-a/bands/band-a/troubles/t1/updates/report-0'), {
      action: 'reported', actorUid: 'member-uid-0001', createdByUid: 'member-uid-0001',
      previousFieldStatus: null, fieldStatus: 'open',
      previousInvestigationStatus: null, investigationStatus: 'not_started',
      note: 'Initial report', createdAt: Timestamp.now()
    });
  });
  await assertSucceeds(getDoc(troubleRef));
  const logRef = doc(teacherDb, 'clubs/club-a/bands/band-a/troubles/t1/updates/status-1');
  const batch = writeBatch(teacherDb);
  batch.update(troubleRef, {
    fieldStatus: 'restored', investigationStatus: 'investigating',
    updatedByUid: 'teacher-uid-0001', lastUpdateId: 'status-1', updatedAt: Timestamp.now()
  });
  batch.set(logRef, {
    action: 'status_change', actorUid: 'teacher-uid-0001', createdByUid: 'teacher-uid-0001',
    previousFieldStatus: 'open', fieldStatus: 'restored',
    previousInvestigationStatus: 'not_started', investigationStatus: 'investigating',
    note: 'Temporary repair completed; root cause still under investigation.',
    createdAt: Timestamp.now()
  });
  await assertSucceeds(batch.commit());
  await assertSucceeds(getDoc(doc(memberDb, 'clubs/club-a/bands/band-a/troubles/t1/updates/status-1')));
  const saved = await getDoc(troubleRef);
  assert.equal(saved.data().fieldStatus, 'restored');
  assert.equal(saved.data().investigationStatus, 'investigating');

  await assertFails(updateDoc(troubleRef, {
    investigationStatus: 'done', updatedByUid: 'teacher-uid-0001', updatedAt: Timestamp.now()
  }));
  await assertFails(updateDoc(logRef, { note: 'rewritten' }));
});

test('band equipment is managed by teachers and readable by active band members', async () => {
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  const equipmentRef = doc(teacherDb, 'clubs/club-a/bands/band-a/equipment/mixer-1');
  await assertSucceeds(setDoc(equipmentRef, {
    name: 'Main Mixer', category: 'PA', manufacturer: 'Example', model: 'MX-8',
    location: 'Audio room', notes: '', status: 'available',
    createdByUid: 'teacher-uid-0001', updatedByUid: 'teacher-uid-0001',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertSucceeds(getDoc(doc(memberDb, 'clubs/club-a/bands/band-a/equipment/mixer-1')));
  await assertSucceeds(getDoc(equipmentRef));
  await assertSucceeds(updateDoc(equipmentRef, {
    status: 'maintenance', updatedByUid: 'teacher-uid-0001', updatedAt: Timestamp.now()
  }));
  await assertFails(updateDoc(doc(memberDb, 'clubs/club-a/bands/band-a/equipment/mixer-1'), {
    status: 'retired', updatedByUid: 'member-uid-0001', updatedAt: Timestamp.now()
  }));
  await assertFails(setDoc(doc(memberDb, 'clubs/club-a/bands/band-a/equipment/forged'), {
    name: 'Fake', category: 'PA', manufacturer: '', model: '', location: '', notes: '',
    status: 'available', createdByUid: 'member-uid-0001', updatedByUid: 'member-uid-0001',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});

test('system administrator grants cannot be changed by clients', async () => {
  const db = env.authenticatedContext('admin-uid-0001').firestore();
  await assertFails(updateDoc(doc(db, 'system_admins/admin-uid-0001'), { enabled: false }));
  await assertFails(setDoc(doc(db, 'system_admins/attacker-uid-0001'), {
    uid: 'attacker-uid-0001', role: 'system_admin', enabled: true
  }));
});

test('notification read and completion states are independent and owner-only', async () => {
  const db = env.authenticatedContext('member-uid-0001').firestore();
  const otherDb = env.authenticatedContext('other-user-uid-0001').firestore();
  const noticeRef = doc(db, 'users/member-uid-0001/notifications/n1');
  await assertSucceeds(updateDoc(noticeRef, { isRead: true, readAt: serverTimestamp() }));
  await assertSucceeds(updateDoc(noticeRef, { isCompleted: true, completedAt: serverTimestamp() }));
  await assertFails(updateDoc(noticeRef, { isRead: false, readAt: serverTimestamp() }));
  await assertFails(updateDoc(noticeRef, { isCompleted: false, completedAt: serverTimestamp() }));
  const notice = await getDoc(noticeRef);
  assert.equal(notice.data().isRead, true);
  assert.equal(notice.data().isCompleted, true);
  await assertFails(getDoc(doc(otherDb, 'users/member-uid-0001/notifications/n1')));
  await assertFails(setDoc(doc(db, 'users/member-uid-0001/notifications/fake'), {
    title: 'Fake notice', isRead: false, isCompleted: false
  }));
});


test('conversation messages are private to their owner and immutable', async () => {
  const ownerDb = env.authenticatedContext('member-uid-0001').firestore();
  const otherDb = env.authenticatedContext('other-user-uid-0001').firestore();
  await assertSucceeds(setDoc(doc(ownerDb, 'users/member-uid-0001/conversations/private-1'), {
    ownerUid: 'member-uid-0001', mode: 'auto', title: 'Private', summary: '',
    status: 'active', schemaVersion: 1, createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertSucceeds(setDoc(doc(ownerDb, 'users/member-uid-0001/conversations/private-1/messages/m1'), {
    role: 'user', text: 'Private message', createdAt: Timestamp.now()
  }));
  await assertFails(getDoc(doc(otherDb, 'users/member-uid-0001/conversations/private-1/messages/m1')));
  await assertFails(updateDoc(doc(ownerDb, 'users/member-uid-0001/conversations/private-1/messages/m1'), {
    text: 'Changed after sending'
  }));
});

test('conversation messages reject invalid roles and oversized payloads', async () => {
  const db = env.authenticatedContext('member-uid-0001').firestore();
  await assertSucceeds(setDoc(doc(db, 'users/member-uid-0001/conversations/c2'), {
    ownerUid: 'member-uid-0001', mode: 'oto', title: 'Test', summary: '',
    status: 'active', schemaVersion: 1, createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(setDoc(doc(db, 'users/member-uid-0001/conversations/c2/messages/bad-role'), {
    role: 'system', text: 'No', createdAt: Timestamp.now()
  }));
  await assertFails(setDoc(doc(db, 'users/member-uid-0001/conversations/c2/messages/assistant-from-client'), {
    role: 'assistant', text: 'Forged assistant response', createdAt: Timestamp.now()
  }));
  await assertFails(setDoc(doc(db, 'users/member-uid-0001/conversations/missing/messages/orphan'), {
    role: 'user', text: 'Orphan message', createdAt: Timestamp.now()
  }));
  await assertFails(setDoc(doc(db, 'users/member-uid-0001/conversations/c2/messages/too-long'), {
    role: 'user', text: 'x'.repeat(20001), createdAt: Timestamp.now()
  }));
  await assertFails(setDoc(doc(db, 'users/member-uid-0001/conversations/c2/messages/extra-field'), {
    role: 'user', text: 'No extra fields', admin: true, createdAt: Timestamp.now()
  }));
});

test('conversation mode cannot be escalated to an unsupported value', async () => {
  const db = env.authenticatedContext('member-uid-0001').firestore();
  await assertSucceeds(setDoc(doc(db, 'users/member-uid-0001/conversations/c3'), {
    ownerUid: 'member-uid-0001', mode: 'auto', title: 'Test', summary: '',
    status: 'active', schemaVersion: 1, createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(updateDoc(doc(db, 'users/member-uid-0001/conversations/c3'), {
    mode: 'system'
  }));
});


test('club knowledge is append-only and preserves provenance', async () => {
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  const knowledgeRef = doc(teacherDb, 'clubs/club-a/knowledge/k1');
  await assertSucceeds(setDoc(knowledgeRef, {
    title: 'PA基礎', details: '信号経路の基本', tags: ['PA', '基礎'],
    source: '講習会', certainty: 'confirmed', validity: 'current',
    searchTokens: ['pa', '基礎', '信号', '号経', '経路'],
    createdByUid: 'teacher-uid-0001', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertSucceeds(getDoc(doc(memberDb, 'clubs/club-a/knowledge/k1')));
  await assertFails(updateDoc(knowledgeRef, { details: '書き換え' }));
  await assertFails(setDoc(doc(teacherDb, 'clubs/club-a/knowledge/no-source'), {
    title: 'No source', details: 'Missing provenance', tags: [],
    certainty: 'confirmed', validity: 'current', createdByUid: 'teacher-uid-0001',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(setDoc(doc(teacherDb, 'clubs/club-a/knowledge/blank-source'), {
    title: 'Blank source', details: 'Missing provenance', tags: [], source: '',
    certainty: 'confirmed', validity: 'current', createdByUid: 'teacher-uid-0001',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});

test('ordinary club members cannot append shared knowledge', async () => {
  const db = env.authenticatedContext('member-uid-0001').firestore();
  await assertFails(setDoc(doc(db, 'clubs/club-a/knowledge/forbidden'), {
    title: 'No', details: 'Member write', tags: [], source: 'Manual',
    certainty: 'confirmed', validity: 'current', createdByUid: 'member-uid-0001',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});


test('club announcements are manager-authored, readable by members and immutable', async () => {
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  const announcementRef = doc(teacherDb, 'clubs/club-a/announcements/a1');
  await assertSucceeds(setDoc(announcementRef, {
    title: 'ライブ前日確認', body: '集合時間を確認してください。',
    priority: 'P1', createdByUid: 'teacher-uid-0001',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertSucceeds(getDoc(doc(memberDb, 'clubs/club-a/announcements/a1')));
  await assertFails(updateDoc(announcementRef, { body: '書き換え' }));
  await assertFails(setDoc(doc(memberDb, 'clubs/club-a/announcements/forbidden'), {
    title: 'No', body: 'Member write', priority: 'P2', createdByUid: 'member-uid-0001',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(setDoc(doc(teacherDb, 'clubs/club-a/announcements/invalid-priority'), {
    title: 'No', body: 'Bad priority', priority: 'P9', createdByUid: 'teacher-uid-0001',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});


test('club timetable is read-only and mirrors the teacher-managed source of truth', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'clubs/club-a/timetables/t1'), {
      title: 'PA講習', startAt: Timestamp.fromDate(new Date('2026-12-20T04:00:00Z')),
      endAt: Timestamp.fromDate(new Date('2026-12-20T06:00:00Z')),
      location: '視聴覚室', note: 'ミキサー基礎', createdByUid: 'teacher-uid-0001',
      createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
  });
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  const entryRef = doc(teacherDb, 'clubs/club-a/timetables/t1');
  await assertSucceeds(getDoc(doc(memberDb, 'clubs/club-a/timetables/t1')));
  await assertFails(setDoc(doc(teacherDb, 'clubs/club-a/timetables/new'), {
    title: 'Unauthorized source edit', startAt: Timestamp.now(), endAt: Timestamp.now(),
    location: '', note: '', createdByUid: 'teacher-uid-0001',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(updateDoc(entryRef, { title: '変更' }));
  await assertFails(setDoc(doc(memberDb, 'clubs/club-a/timetables/forbidden'), {
    title: 'No', startAt: Timestamp.now(), endAt: Timestamp.now(),
    location: '', note: '', createdByUid: 'member-uid-0001',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});




test('band formation period changes require a manager-authored append-only audit in the same batch', async () => {
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  const clubRef = doc(teacherDb, 'clubs/club-a');
  const auditRef = doc(teacherDb, 'clubs/club-a/audit_logs/window-1');

  const missingAudit = writeBatch(teacherDb);
  missingAudit.update(clubRef, {
    bandFormationWindow: 'year1_second_half', updatedAt: serverTimestamp()
  });
  await assertFails(missingAudit.commit());

  const validChange = writeBatch(teacherDb);
  validChange.update(clubRef, {
    bandFormationWindow: 'year1_second_half',
    bandFormationAuditId: 'window-1',
    updatedAt: serverTimestamp()
  });
  validChange.set(auditRef, {
    actorUid: 'teacher-uid-0001',
    action: 'band_formation_window_changed',
    previousValue: 'year1_first_half',
    nextValue: 'year1_second_half',
    createdAt: serverTimestamp()
  });
  await assertSucceeds(validChange.commit());
  await assertFails(updateDoc(auditRef, { nextValue: 'year2_plus' }));
  await assertFails(deleteDoc(auditRef));

  const forged = writeBatch(memberDb);
  forged.update(doc(memberDb, 'clubs/club-a'), {
    bandFormationWindow: 'year2_plus', updatedAt: serverTimestamp()
  });
  forged.set(doc(memberDb, 'clubs/club-a/audit_logs/forged'), {
    actorUid: 'member-uid-0001',
    action: 'band_formation_window_changed',
    previousValue: 'year1_second_half',
    nextValue: 'year2_plus',
    createdAt: serverTimestamp()
  });
  await assertFails(forged.commit());

  const orphan = writeBatch(teacherDb);
  orphan.set(doc(teacherDb, 'clubs/club-a/audit_logs/orphan'), {
    actorUid: 'teacher-uid-0001',
    action: 'band_formation_window_changed',
    previousValue: 'year1_second_half',
    nextValue: 'year2_plus',
    createdAt: serverTimestamp()
  });
  await assertFails(orphan.commit());
});

test('band requests require the exact currently-open teacher-controlled formation period', async () => {
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  await assertFails(setDoc(doc(memberDb, 'clubs/club-a/band_requests/wrong-window'), {
    requestedByUid: 'member-uid-0001', name: 'Wrong Window', description: '',
    proposedMemberUids: ['member-uid-0001'], formationWindow: 'year1_second_half',
    status: 'pending', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await env.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), 'clubs/club-a'), { bandFormationWindow: 'closed' });
  });
  await assertFails(setDoc(doc(memberDb, 'clubs/club-a/band_requests/closed-window'), {
    requestedByUid: 'member-uid-0001', name: 'Closed', description: '',
    proposedMemberUids: ['member-uid-0001'], formationWindow: 'year1_first_half',
    status: 'pending', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});

test('a club member can request a band and a teacher can approve it atomically', async () => {
  const applicantDb = env.authenticatedContext('member-uid-0001').firestore();
  await assertSucceeds(setDoc(doc(applicantDb, 'clubs/club-a/band_requests/request-1'), {
    requestedByUid: 'member-uid-0001', name: 'Blue Echo', description: 'Test band',
    proposedMemberUids: ['member-uid-0001'], formationWindow: 'year1_first_half', status: 'pending',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const bandRef = doc(teacherDb, 'clubs/club-a/bands/band-new');
  const memberRef = doc(teacherDb, 'clubs/club-a/bands/band-new/members/member-uid-0001');
  const requestRef = doc(teacherDb, 'clubs/club-a/band_requests/request-1');
  const batch = writeBatch(teacherDb);
  batch.set(bandRef, {
    bandId: 'band-new', name: 'Blue Echo', description: 'Test band',
    status: 'active', createdByUid: 'member-uid-0001', masterUid: null,
    masterElectionStatus: 'pending_policy', formationWindow: 'year1_first_half', sourceRequestId: 'request-1',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  batch.set(memberRef, {
    uid: 'member-uid-0001', displayName: 'Member', role: 'member', status: 'active',
    createdByUid: 'teacher-uid-0001', sourceRequestId: 'request-1',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  batch.update(requestRef, {
    status: 'approved', reviewedByUid: 'teacher-uid-0001',
    reviewedAt: serverTimestamp(), updatedAt: serverTimestamp(), bandId: 'band-new'
  });
  await assertSucceeds(batch.commit());
  await assertSucceeds(getDoc(doc(applicantDb, 'clubs/club-a/bands/band-new/members/member-uid-0001')));
});

test('ordinary club members cannot approve band requests or create bands directly', async () => {
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'clubs/club-a/band_requests/r2'), {
      requestedByUid: 'member-uid-0001', name: 'Band', description: '',
      proposedMemberUids: ['member-uid-0001'], status: 'pending',
      createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
  });
  await assertFails(updateDoc(doc(memberDb, 'clubs/club-a/band_requests/r2'), {
    status: 'approved', reviewedByUid: 'member-uid-0001',
    reviewedAt: Timestamp.now(), updatedAt: Timestamp.now(), bandId: 'band-forged'
  }));
  await assertFails(setDoc(doc(memberDb, 'clubs/club-a/bands/band-forged'), {
    bandId: 'band-forged', name: 'Forged', description: '', status: 'active',
    createdByUid: 'member-uid-0001', masterUid: null, masterElectionStatus: 'pending_policy',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});

test('bandmaster voting is denied while the club policy is undecided', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'clubs/club-a/bands/band-vote'), {
      bandId: 'band-vote', name: 'Vote Band', status: 'active', masterUid: null,
      masterElectionStatus: 'pending_policy'
    });
    await setDoc(doc(db, 'clubs/club-a/bands/band-vote/members/member-uid-0001'), {
      uid: 'member-uid-0001', role: 'member', status: 'active'
    });
    await setDoc(doc(db, 'clubs/club-a/bands/band-vote/members/teacher-uid-0001'), {
      uid: 'teacher-uid-0001', role: 'member', status: 'active'
    });
  });
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  await assertFails(setDoc(doc(memberDb, 'clubs/club-a/bands/band-vote/bandmaster_votes/member-uid-0001'), {
    voterUid: 'member-uid-0001', candidateUid: 'teacher-uid-0001', createdAt: Timestamp.now()
  }));
});

test('club managers cannot assign a bandmaster or elevate a member before policy approval', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'clubs/club-a/bands/band-master'), {
      bandId: 'band-master', name: 'Master Band', status: 'active',
      masterUid: null, masterElectionStatus: 'pending_policy'
    });
    await setDoc(doc(db, 'clubs/club-a/bands/band-master/members/member-uid-0001'), {
      uid: 'member-uid-0001', role: 'member', status: 'active'
    });
  });
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const batch = writeBatch(teacherDb);
  batch.update(doc(teacherDb, 'clubs/club-a/bands/band-master/members/member-uid-0001'), { role: 'master' });
  batch.update(doc(teacherDb, 'clubs/club-a/bands/band-master'), {
    masterUid: 'member-uid-0001', masterElectionStatus: 'elected', updatedAt: Timestamp.now()
  });
  await assertFails(batch.commit());
  await assertFails(updateDoc(doc(teacherDb, 'clubs/club-a/bands/band-master'), {
    masterUid: 'member-uid-0001', masterElectionStatus: 'elected', updatedAt: Timestamp.now()
  }));
});

test('a stale band join request cannot be approved while the initial master policy is pending, but can be rejected', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'clubs/club-a/bands/band-pending-policy'), {
      bandId: 'band-pending-policy', name: 'Pending Policy', status: 'active',
      masterUid: null, masterElectionStatus: 'pending_policy'
    });
    await setDoc(doc(db, 'clubs/club-a/bands/band-pending-policy/join_requests/teacher-uid-0001'), {
      userUid: 'teacher-uid-0001', status: 'pending',
      createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
  });

  const managerDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const requestRef = doc(managerDb, 'clubs/club-a/bands/band-pending-policy/join_requests/teacher-uid-0001');
  const memberRef = doc(managerDb, 'clubs/club-a/bands/band-pending-policy/members/teacher-uid-0001');
  const approval = writeBatch(managerDb);
  approval.update(requestRef, {
    status: 'approved', reviewedByUid: 'teacher-uid-0001',
    reviewedAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  approval.set(memberRef, {
    uid: 'teacher-uid-0001', displayName: 'Teacher',
    role: 'member', status: 'active', createdByUid: 'teacher-uid-0001',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  await assertFails(approval.commit());

  await assertSucceeds(updateDoc(requestRef, {
    status: 'rejected', reviewedByUid: 'teacher-uid-0001',
    reviewedAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
  const unchangedMember = await assertSucceeds(getDoc(memberRef));
  assert.equal(unchangedMember.exists(), false);
});

test('an elected band with an empty master UID cannot receive a new join request', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'clubs/club-a/bands/band-empty-master'), {
      bandId: 'band-empty-master', name: 'Empty Master', status: 'active',
      masterUid: '', masterElectionStatus: 'elected'
    });
  });
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  await assertFails(setDoc(doc(memberDb, 'clubs/club-a/bands/band-empty-master/join_requests/member-uid-0001'), {
    userUid: 'member-uid-0001', status: 'pending',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});

test('a club member can request band membership and a band authority can approve', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'clubs/club-a/bands/band-join'), {
      bandId: 'band-join', name: 'Join Band', status: 'active', masterUid: 'teacher-uid-0001', masterElectionStatus: 'elected'
    });
    await setDoc(doc(db, 'clubs/club-a/bands/band-join/members/teacher-uid-0001'), {
      uid: 'teacher-uid-0001', role: 'master', status: 'active'
    });
  });
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  await assertSucceeds(setDoc(doc(memberDb, 'clubs/club-a/bands/band-join/join_requests/member-uid-0001'), {
    userUid: 'member-uid-0001', status: 'pending',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const batch = writeBatch(teacherDb);
  batch.set(doc(teacherDb, 'clubs/club-a/bands/band-join/members/member-uid-0001'), {
    uid: 'member-uid-0001', displayName: 'Member', role: 'member', status: 'active',
    createdByUid: 'teacher-uid-0001', createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  batch.update(doc(teacherDb, 'clubs/club-a/bands/band-join/join_requests/member-uid-0001'), {
    status: 'approved', reviewedByUid: 'teacher-uid-0001',
    reviewedAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  await assertSucceeds(batch.commit());
});

test('a user can resubmit a rejected band join request but cannot approve it', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'clubs/club-a/bands/band-resubmit/join_requests/member-uid-0001'), {
      userUid: 'member-uid-0001', status: 'rejected',
      createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
  });
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  const requestRef = doc(memberDb, 'clubs/club-a/bands/band-resubmit/join_requests/member-uid-0001');
  await assertSucceeds(updateDoc(requestRef, { status: 'pending', updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(requestRef, { status: 'approved', updatedAt: serverTimestamp() }));
});


test('a user cannot append new messages to an archived conversation', async () => {
  const db = env.authenticatedContext('member-uid-0001').firestore();
  await assertSucceeds(setDoc(doc(db, 'users/member-uid-0001/conversations/archived-1'), {
    ownerUid: 'member-uid-0001', mode: 'auto', title: 'Archived', summary: '',
    status: 'archived', schemaVersion: 1, createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(setDoc(doc(db, 'users/member-uid-0001/conversations/archived-1/messages/new-message'), {
    role: 'user', text: 'No new message', createdAt: Timestamp.now()
  }));
});


test('band events are manager-authored, source-backed and append-only', async () => {
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  const eventRef = doc(teacherDb, 'clubs/club-a/bands/band-a/events/live-1');
  await assertSucceeds(setDoc(eventRef, {
    type: 'live', title: 'Winter Live',
    occurredAt: Timestamp.fromDate(new Date('2026-12-24T08:00:00Z')),
    location: 'Gym', summary: 'Band performance', source: 'Teacher confirmed',
    createdByUid: 'teacher-uid-0001', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertSucceeds(getDoc(doc(memberDb, 'clubs/club-a/bands/band-a/events/live-1')));
  await assertFails(updateDoc(eventRef, { summary: 'Changed' }));
  await assertFails(setDoc(doc(memberDb, 'clubs/club-a/bands/band-a/events/forged'), {
    type: 'live', title: 'Forged', occurredAt: Timestamp.now(),
    location: '', summary: 'No', source: 'Member',
    createdByUid: 'member-uid-0001', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(setDoc(doc(teacherDb, 'clubs/club-a/bands/band-a/events/no-source'), {
    type: 'live', title: 'No source', occurredAt: Timestamp.now(),
    location: '', summary: '', source: '',
    createdByUid: 'teacher-uid-0001', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});


test('band knowledge is readable by active members and append-only for managers', async () => {
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  const recordRef = doc(teacherDb, 'clubs/club-a/bands/band-a/knowledge/k1');
  await assertSucceeds(setDoc(recordRef, {
    title: 'PA routing', details: 'Signal path overview', tags: ['PA', 'Mixer'],
    source: 'Training notes', certainty: 'confirmed', validity: 'current',
    createdByUid: 'teacher-uid-0001', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertSucceeds(getDoc(doc(memberDb, 'clubs/club-a/bands/band-a/knowledge/k1')));
  await assertFails(updateDoc(recordRef, { details: 'Overwritten' }));
  await assertFails(setDoc(doc(memberDb, 'clubs/club-a/bands/band-a/knowledge/forged'), {
    title: 'No', details: 'Member write', tags: [], source: 'Member',
    certainty: 'confirmed', validity: 'current', createdByUid: 'member-uid-0001',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(setDoc(doc(teacherDb, 'clubs/club-a/bands/band-a/knowledge/no-source'), {
    title: 'No source', details: 'Missing provenance', tags: [], source: '',
    certainty: 'confirmed', validity: 'current', createdByUid: 'teacher-uid-0001',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});


test('personal and band Firestore PDF paths reject text-only records while visual storage is unavailable', async () => {
  const ownerDb = env.authenticatedContext('member-uid-0001').firestore();
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const personalRef = doc(ownerDb, 'users/member-uid-0001/documents/text-only');
  const personalChunk = doc(ownerDb, 'users/member-uid-0001/documents/text-only/chunks/0000');
  const bandRef = doc(teacherDb, 'clubs/club-a/bands/band-a/documents/text-only');
  const bandChunk = doc(teacherDb, 'clubs/club-a/bands/band-a/documents/text-only/chunks/0000');

  await assertFails(setDoc(personalRef, {
    title: 'Text only manual', originalName: 'manual.pdf', originalSize: 1024,
    mimeType: 'application/pdf', pageCount: 2, textLength: 100, chunkCount: 1,
    source: 'Legacy extraction', certainty: 'confirmed', validity: 'current',
    scope: 'personal', ownerUid: 'member-uid-0001', createdByUid: 'member-uid-0001',
    status: 'ready', schemaVersion: 1, createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(setDoc(personalChunk, {
    ownerUid: 'member-uid-0001', createdByUid: 'member-uid-0001',
    index: 0, text: 'Only extracted text', createdAt: Timestamp.now()
  }));
  await assertFails(getDoc(personalRef));
  await assertFails(setDoc(bandRef, {
    title: 'Text only band manual', originalName: 'band.pdf', originalSize: 2048,
    mimeType: 'application/pdf', pageCount: 4, textLength: 200, chunkCount: 1,
    source: 'Legacy extraction', certainty: 'confirmed', validity: 'current',
    scope: 'band', bandId: 'band-a', ownerUid: 'teacher-uid-0001', createdByUid: 'teacher-uid-0001',
    status: 'ready', schemaVersion: 1, createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertFails(setDoc(bandChunk, {
    ownerUid: 'teacher-uid-0001', createdByUid: 'teacher-uid-0001',
    index: 0, text: 'Only extracted text', createdAt: Timestamp.now()
  }));
  await assertFails(getDoc(bandRef));
});
test('physical deletion of personal memories is denied even to the owner', async () => {
  const ownerDb = env.authenticatedContext('member-uid-0001').firestore();
  const otherDb = env.authenticatedContext('other-user-uid-0001').firestore();
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users/member-uid-0001/memories/delete-me'), {
      ownerUid: 'member-uid-0001', category: 'note', details: 'Private',
      source: 'Manual', certainty: 'confirmed', validity: 'current', schemaVersion: 1
    });
  });
  await assertFails(deleteDoc(doc(otherDb, 'users/member-uid-0001/memories/delete-me')));
  await assertFails(deleteDoc(doc(ownerDb, 'users/member-uid-0001/memories/delete-me')));
});


test('restored conversation transcripts are owner-only immutable archives, not live chat messages', async () => {
  const ownerDb = env.authenticatedContext('member-uid-0001').firestore();
  const otherDb = env.authenticatedContext('new-user-uid-0201').firestore();
  const archiveRef = doc(ownerDb, 'users/member-uid-0001/conversation_archives/archive-1');
  const messageRef = doc(ownerDb, 'users/member-uid-0001/conversation_archives/archive-1/messages/message-1');
  const batch = writeBatch(ownerDb);
  batch.set(archiveRef, {
    ownerUid: 'member-uid-0001', sourceConversationId: 'old-conversation',
    title: 'Restored conversation', mode: 'auto', sourceStatus: 'archived',
    messageCount: 1, status: 'read_only_archive', schemaVersion: 1,
    createdAt: Timestamp.now(), importedAt: Timestamp.now()
  });
  batch.set(messageRef, {
    ownerUid: 'member-uid-0001', role: 'assistant', text: 'Archived response',
    sourceMessageId: 'old-message', index: 0,
    createdAt: Timestamp.now(), importedAt: Timestamp.now()
  });
  await assertSucceeds(batch.commit());
  await assertSucceeds(getDoc(messageRef));
  await assertFails(getDoc(doc(otherDb, 'users/member-uid-0001/conversation_archives/archive-1')));
  await assertFails(updateDoc(messageRef, { text: 'Modified response' }));
  await assertFails(updateDoc(archiveRef, { status: 'active' }));
});

test('encrypted Firestore backup vault chunks are owner-only and deletable as a group', async () => {
  const ownerDb = env.authenticatedContext('member-uid-0001').firestore();
  const otherDb = env.authenticatedContext('new-user-uid-0202').firestore();
  const backupRef = doc(ownerDb, 'users/member-uid-0001/backups/backup-1');
  const chunkRef = doc(ownerDb, 'users/member-uid-0001/backups/backup-1/chunks/000');
  const batch = writeBatch(ownerDb);
  batch.set(backupRef, {
    ownerUid: 'member-uid-0001', format: 'raimei-personal-backup', version: 1,
    cipher: 'AES-256-GCM', kdf: 'PBKDF2-SHA-256', iterations: 600000,
    encryptedBytes: 3, chunkCount: 1, status: 'ready', createdAt: Timestamp.now()
  });
  batch.set(chunkRef, {
    ownerUid: 'member-uid-0001', index: 0, data: 'abc', createdAt: Timestamp.now()
  });
  await assertSucceeds(batch.commit());
  await assertSucceeds(getDoc(chunkRef));
  await assertFails(getDoc(doc(otherDb, 'users/member-uid-0001/backups/backup-1')));
  await assertFails(updateDoc(backupRef, { status: 'changed' }));
  await assertFails(setDoc(doc(otherDb, 'users/member-uid-0001/backups/forged'), {
    ownerUid: 'new-user-uid-0202', format: 'raimei-personal-backup', version: 1,
    cipher: 'AES-256-GCM', kdf: 'PBKDF2-SHA-256', iterations: 600000,
    encryptedBytes: 3, chunkCount: 1, status: 'ready', createdAt: Timestamp.now()
  }));
  const deletion = writeBatch(ownerDb);
  deletion.delete(chunkRef);
  deletion.delete(backupRef);
  await assertSucceeds(deletion.commit());
});

test('personal memory schema v2 accepts separate provenance, assertion, certainty, validity and priority fields', async () => {
  const owner = env.authenticatedContext('memory-v2-owner-uid').firestore();
  const other = env.authenticatedContext('memory-v2-other-uid').firestore();
  const memoryRef = doc(owner, 'users/memory-v2-owner-uid/memories/v2-m1');
  await assertSucceeds(setDoc(memoryRef, {
    ownerUid: 'memory-v2-owner-uid',
    createdByUid: 'memory-v2-owner-uid',
    scopeType: 'personal',
    scopeId: 'memory-v2-owner-uid',
    privacy: 'private',
    classificationStatus: 'classified',
    category: 'learning',
    details: 'PA gain staging study note',
    source: '本人が入力した学習ノート',
    sourceType: 'manual_entry',
    sourceUid: 'memory-v2-owner-uid',
    sourceId: 'manual-page-8',
    assertionType: 'user_statement',
    certainty: 'user_stated',
    validity: 'current',
    memoryType: 'fact',
    memoryPriority: 5,
    referencePriority: 'context-dependent',
    temporary: false,
    reviewAfterYears: 2,
    tags: ['PA', '基礎'],
    schemaVersion: 2,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  }));
  await assertSucceeds(getDoc(memoryRef));
  await assertFails(getDoc(doc(other, 'users/memory-v2-owner-uid/memories/v2-m1')));
  await assertFails(deleteDoc(memoryRef));
});

test('personal memory v2 rejects scope escalation, false certainty, invalid priority and unexpected fields', async () => {
  const owner = env.authenticatedContext('memory-v2-owner-uid').firestore();
  const base = {
    ownerUid: 'memory-v2-owner-uid', createdByUid: 'memory-v2-owner-uid',
    scopeType: 'personal', scopeId: 'memory-v2-owner-uid',
    privacy: 'private', classificationStatus: 'classified',
    category: 'note', details: 'Synthetic v2 memory', source: 'Manual',
    sourceType: 'manual_entry', sourceUid: 'memory-v2-owner-uid', sourceId: '',
    assertionType: 'user_statement', certainty: 'user_stated', validity: 'current',
    memoryType: 'fact', memoryPriority: 5, referencePriority: 'context-dependent',
    temporary: false, reviewAfterYears: 2, tags: [],
    schemaVersion: 2, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  };
  const invalidCases = [
    { id: 'public-scope', patch: { privacy: 'non-private' } },
    { id: 'shared-scope', patch: { scopeType: 'club', scopeId: 'club' } },
    { id: 'other-owner', patch: { createdByUid: 'attacker-uid' } },
    { id: 'invalid-certainty', patch: { certainty: 'certain' } },
    { id: 'bad-validity', patch: { validity: 'both' } },
    { id: 'bad-priority', patch: { memoryPriority: 11 } },
    { id: 'bad-review', patch: { reviewAfterYears: 3 } },
    { id: 'bad-reference-priority', patch: { referencePriority: 7 } },
    { id: 'extra-access-field', patch: { adminVisible: true } }
  ];
  for (const item of invalidCases) {
    await assertFails(setDoc(doc(owner, 'users/memory-v2-owner-uid/memories/' + item.id), {
      ...base, ...item.patch
    }));
  }
});


test('active club members can read Raimei avatar metadata and chunks, but cannot upload or change settings', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'raimei_avatar_config/main'), {
      betaEnabled: false, liveDayEnabled: false, updatedAt: 1766650000000,
      updatedBy: 'admin-uid-0001'
    });
    await setDoc(doc(db, 'raimei_avatar_files/light'), {
      role: 'light', name: 'light.vrm', extension: 'vrm',
      mimeType: 'model/gltf-binary', size: 1024, chunkCount: 1,
      enabled: true, updatedAt: 1766650000000, updatedBy: 'admin-uid-0001'
    });
    await setDoc(doc(db, 'raimei_avatar_files/light/chunks/0'), {
      index: 0, data: 'AAECAw==', createdAt: 1766650000000
    });
  });

  const member = env.authenticatedContext('member-uid-0001').firestore();
  const outsider = env.authenticatedContext('outsider-uid').firestore();
  const admin = env.authenticatedContext('admin-uid-0001').firestore();
  await assertSucceeds(getDoc(doc(member, 'raimei_avatar_files/light')));
  await assertSucceeds(getDoc(doc(member, 'raimei_avatar_files/light/chunks/0')));
  await assertSucceeds(getDoc(doc(member, 'raimei_avatar_config/main')));
  await assertFails(getDoc(doc(outsider, 'raimei_avatar_files/light')));
  await assertFails(getDoc(doc(outsider, 'raimei_avatar_config/main')));
  await assertFails(setDoc(doc(member, 'raimei_avatar_files/oto'), {
    role: 'oto', name: 'student.glb', extension: 'glb', mimeType: 'model/gltf-binary',
    size: 1024, chunkCount: 1, enabled: true, updatedAt: serverTimestamp(),
    updatedBy: 'member-uid-0001'
  }));
  await assertSucceeds(setDoc(doc(admin, 'raimei_avatar_config/main'), {
    betaEnabled: false, liveDayEnabled: false, updatedAt: 1766650001000,
    updatedBy: 'admin-uid-0001'
  }));
});


test('legacy administrator grants are self-readable only and legacy data stays inaccessible', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'light_admins/legacy-teacher-uid'), {
      enabled: true, role: 'teacher'
    });
    await setDoc(doc(db, 'light_admins/legacy-system-admin-uid'), {
      enabled: true, role: 'system_admin'
    });
    await setDoc(doc(db, 'light_admins/legacy-roleless-uid'), {
      enabled: true
    });
    await setDoc(doc(db, 'light_users/old-user-key'), {
      displayName: 'Legacy data remains stored but outside Raimei access'
    });
  });

  const legacyTeacher = env.authenticatedContext('legacy-teacher-uid').firestore();
  const legacySystemAdmin = env.authenticatedContext('legacy-system-admin-uid').firestore();
  const legacyRoleless = env.authenticatedContext('legacy-roleless-uid').firestore();
  const outsider = env.authenticatedContext('outsider-uid').firestore();

  await assertSucceeds(getDoc(doc(legacyTeacher, 'light_admins/legacy-teacher-uid')));
  await assertSucceeds(getDoc(doc(legacyRoleless, 'light_admins/legacy-roleless-uid')));
  await assertFails(getDoc(doc(legacyRoleless, 'clubs/light-music-club')));
  await assertFails(getDoc(doc(legacyRoleless, 'system_admins/another-admin-uid')));
  await assertFails(getDoc(doc(outsider, 'light_admins/legacy-teacher-uid')));
  await assertFails(updateDoc(doc(legacyTeacher, 'light_admins/legacy-teacher-uid'), { role: 'system_admin' }));
  await assertFails(setDoc(doc(legacyTeacher, 'light_admins/forged-admin'), { enabled: true, role: 'system_admin' }));
  await assertFails(getDoc(doc(legacyTeacher, 'light_users/old-user-key')));
  await assertSucceeds(getDoc(doc(legacySystemAdmin, 'system_admins/another-admin-uid')));
  await assertFails(getDoc(doc(legacyTeacher, 'system_admins/another-admin-uid')));
});

test('legacy teachers can manage club-scoped records without receiving system-admin authority', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'light_admins/legacy-teacher-uid'), {
      enabled: true, role: 'teacher'
    });
  });
  const legacyTeacher = env.authenticatedContext('legacy-teacher-uid').firestore();

  await assertSucceeds(getDoc(doc(legacyTeacher, 'clubs/light-music-club')));
  await assertSucceeds(getDocs(collection(legacyTeacher, 'clubs/light-music-club/members')));
  await assertSucceeds(getDocs(collection(legacyTeacher, 'clubs/light-music-club/bands')));
  await assertFails(getDoc(doc(legacyTeacher, 'clubs/club-a')));
  await assertFails(getDoc(doc(legacyTeacher, 'system_admins/another-admin-uid')));
  await assertFails(setDoc(doc(legacyTeacher, 'system/config'), { forged: true }));
});

test('club membership is created only by atomic approval and only with the ordinary member role', async () => {
  const applicantUid = 'join-applicant-uid-0001';
  const managerUid = 'teacher-uid-0001';
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'users/' + applicantUid), {
      uid: applicantUid, displayName: 'Applicant', schemaVersion: 1
    });
    await setDoc(doc(db, 'clubs/club-a/join_requests/' + applicantUid), {
      userUid: applicantUid, displayName: 'Applicant', status: 'pending',
      message: '', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
  });

  const managerDb = env.authenticatedContext(managerUid).firestore();
  const requestRef = doc(managerDb, 'clubs/club-a/join_requests/' + applicantUid);
  const memberRef = doc(managerDb, 'clubs/club-a/members/' + applicantUid);

  await assertFails(setDoc(doc(managerDb, 'clubs/club-a/members/arbitrary-member'), {
    uid: 'arbitrary-member', displayName: 'Forged', role: 'teacher', status: 'active',
    createdByUid: managerUid, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));

  await assertFails(updateDoc(requestRef, {
    status: 'approved', reviewedByUid: managerUid, reviewedAt: serverTimestamp(),
    reviewNote: '', updatedAt: serverTimestamp()
  }));

  const elevatedBatch = writeBatch(managerDb);
  elevatedBatch.update(requestRef, {
    status: 'approved', reviewedByUid: managerUid, reviewedAt: serverTimestamp(),
    reviewNote: '', updatedAt: serverTimestamp()
  });
  elevatedBatch.set(memberRef, {
    uid: applicantUid, displayName: 'Applicant', role: 'teacher', status: 'active',
    createdByUid: managerUid, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  await assertFails(elevatedBatch.commit());

  const approval = writeBatch(managerDb);
  approval.update(requestRef, {
    status: 'approved', reviewedByUid: managerUid, reviewedAt: serverTimestamp(),
    reviewNote: '', updatedAt: serverTimestamp()
  });
  approval.set(memberRef, {
    uid: applicantUid, displayName: 'Applicant', role: 'member', status: 'active',
    createdByUid: managerUid, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  await assertSucceeds(approval.commit());
  await assertSucceeds(getDoc(memberRef));
  await assertFails(updateDoc(memberRef, { role: 'club_admin' }));
  await assertFails(deleteDoc(memberRef));
});

test('join requests require an existing profile and an active club', async () => {
  const applicantUid = 'join-applicant-uid-0002';
  const applicant = env.authenticatedContext(applicantUid).firestore();
  const requestRef = doc(applicant, 'clubs/club-a/join_requests/' + applicantUid);

  await assertFails(setDoc(requestRef, {
    userUid: applicantUid, displayName: 'Applicant', status: 'pending', message: '',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));

  await assertSucceeds(setDoc(doc(applicant, 'users/' + applicantUid), {
    uid: applicantUid, displayName: 'Applicant', schemaVersion: 1,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));

  await assertSucceeds(setDoc(requestRef, {
    userUid: applicantUid, displayName: 'Applicant', status: 'pending', message: '',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));

  await assertFails(setDoc(doc(applicant, 'clubs/nonexistent-club/join_requests/' + applicantUid), {
    userUid: applicantUid, displayName: 'Applicant', status: 'pending', message: '',
    createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  }));
});


test('band formation requests and approvals require server timestamps and one atomic result', async () => {
  const applicant = env.authenticatedContext('member-uid-0001').firestore();
  const requestRef = doc(applicant, 'clubs/club-a/band_requests/request-valid');

  await assertFails(setDoc(doc(applicant, 'clubs/club-a/band_requests/request-no-time'), {
    requestedByUid: 'member-uid-0001',
    name: 'New Band',
    description: '',
    proposedMemberUids: ['member-uid-0001'],
    formationWindow: 'year1_first_half',
    status: 'pending',
    updatedAt: serverTimestamp()
  }));

  await assertSucceeds(setDoc(requestRef, {
    requestedByUid: 'member-uid-0001',
    name: 'New Band',
    description: '',
    proposedMemberUids: ['member-uid-0001'],
    formationWindow: 'year1_first_half',
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  }));

  const manager = env.authenticatedContext('teacher-uid-0001').firestore();
  await assertFails(updateDoc(doc(manager, 'clubs/club-a/band_requests/request-valid'), {
    status: 'rejected',
    reviewedByUid: 'teacher-uid-0001',
    updatedAt: serverTimestamp()
  }));
  await assertSucceeds(updateDoc(doc(manager, 'clubs/club-a/band_requests/request-valid'), {
    status: 'rejected',
    reviewedByUid: 'teacher-uid-0001',
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  }));
});

test('band join requests are blocked until a master is elected and must use server timestamps', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'clubs/club-a/bands/band-pending-master'), {
      bandId: 'band-pending-master',
      status: 'active',
      masterUid: null,
      masterElectionStatus: 'pending_policy'
    });
    await setDoc(doc(db, 'clubs/club-a/bands/band-elected-master'), {
      bandId: 'band-elected-master',
      status: 'active',
      masterUid: 'teacher-uid-0001',
      masterElectionStatus: 'elected'
    });
    await setDoc(doc(db, 'clubs/club-a/members/band-join-applicant'), {
      uid: 'band-join-applicant',
      displayName: 'Join Applicant',
      role: 'member',
      status: 'active'
    });
  });
  const applicant = env.authenticatedContext('band-join-applicant').firestore();
  const pendingMasterRequest = doc(applicant,
    'clubs/club-a/bands/band-pending-master/join_requests/band-join-applicant');
  const electedMasterRequest = doc(applicant,
    'clubs/club-a/bands/band-elected-master/join_requests/band-join-applicant');

  await assertFails(setDoc(pendingMasterRequest, {
    userUid: 'band-join-applicant',
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  }));

  await assertFails(setDoc(electedMasterRequest, {
    userUid: 'band-join-applicant',
    status: 'pending',
    updatedAt: serverTimestamp()
  }));

  await assertSucceeds(setDoc(electedMasterRequest, {
    userUid: 'band-join-applicant',
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  }));

  const manager = env.authenticatedContext('teacher-uid-0001').firestore();
  const missingReviewTime = writeBatch(manager);
  missingReviewTime.update(doc(manager, 'clubs/club-a/bands/band-elected-master/join_requests/band-join-applicant'), {
    status: 'rejected',
    reviewedByUid: 'teacher-uid-0001',
    updatedAt: serverTimestamp()
  });
  await assertFails(missingReviewTime.commit());

  const missingUpdatedMember = writeBatch(manager);
  missingUpdatedMember.update(doc(manager, 'clubs/club-a/bands/band-elected-master/join_requests/band-join-applicant'), {
    status: 'approved',
    reviewedByUid: 'teacher-uid-0001',
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  missingUpdatedMember.set(doc(manager,
    'clubs/club-a/bands/band-elected-master/members/band-join-applicant'), {
    uid: 'band-join-applicant',
    displayName: 'Join Applicant',
    role: 'member',
    status: 'active',
    createdByUid: 'teacher-uid-0001',
    createdAt: serverTimestamp()
  });
  await assertFails(missingUpdatedMember.commit());

  const approval = writeBatch(manager);
  approval.update(doc(manager, 'clubs/club-a/bands/band-elected-master/join_requests/band-join-applicant'), {
    status: 'approved',
    reviewedByUid: 'teacher-uid-0001',
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  approval.set(doc(manager,
    'clubs/club-a/bands/band-elected-master/members/band-join-applicant'), {
    uid: 'band-join-applicant',
    displayName: 'Join Applicant',
    role: 'member',
    status: 'active',
    createdByUid: 'teacher-uid-0001',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  await assertSucceeds(approval.commit());
});


test('active club and band membership requires both path UID and stored UID to match the caller', async () => {
  const forgedUid = 'forged-membership-uid-0001';
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'clubs/club-a/members/' + forgedUid), {
      uid: 'another-user-uid', status: 'active', role: 'member'
    });
    await setDoc(doc(db, 'clubs/club-a/bands/band-a/members/' + 'member-uid-0001'), {
      uid: 'another-user-uid', status: 'active', role: 'master'
    });
  });
  const forgedClubMember = env.authenticatedContext(forgedUid).firestore();
  const forgedBandMember = env.authenticatedContext('member-uid-0001').firestore();
  await assertFails(getDoc(doc(forgedClubMember, 'clubs/club-a')));
  await assertFails(getDocs(collection(forgedClubMember, 'clubs/club-a/bands')));
  await assertFails(getDoc(doc(forgedBandMember, 'clubs/club-a/bands/band-a/events/event-a')));
  await assertSucceeds(getDoc(doc(forgedBandMember, 'clubs/club-a')));
});

test('first band-formation window can be opened on an existing club document without a window field', async () => {
  const teacherUid = 'teacher-uid-0001';
  const clubId = 'club-without-formation-window';
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'clubs/' + clubId), {
      clubId, name: 'Existing club', status: 'active'
    });
    await setDoc(doc(db, 'clubs/' + clubId + '/members/' + teacherUid), {
      uid: teacherUid, status: 'active', role: 'teacher'
    });
  });
  const teacherDb = env.authenticatedContext(teacherUid).firestore();
  const change = writeBatch(teacherDb);
  change.update(doc(teacherDb, 'clubs/' + clubId), {
    bandFormationWindow: 'year1_first_half',
    bandFormationAuditId: 'initial-window',
    updatedAt: serverTimestamp()
  });
  change.set(doc(teacherDb, 'clubs/' + clubId + '/audit_logs/initial-window'), {
    actorUid: teacherUid,
    action: 'band_formation_window_changed',
    previousValue: 'closed',
    nextValue: 'year1_first_half',
    createdAt: serverTimestamp()
  });
  await assertSucceeds(change.commit());
});


test('a system administrator cannot create an additional club root through the client', async () => {
  const adminDb = env.authenticatedContext('admin-uid-0001').firestore();
  await assertFails(setDoc(doc(adminDb, 'clubs/unapproved-club'), {
    clubId: 'unapproved-club', name: 'Unapproved Club', status: 'active',
    bandFormationWindow: 'closed'
  }));
});

test('system-admin grants require the stored UID to match the document path and caller', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'system_admins/mismatched-admin-uid'), {
      uid: 'another-user-uid', role: 'system_admin', enabled: true
    });
    await setDoc(doc(db, 'system_admins/missing-admin-uid'), {
      role: 'system_admin', enabled: true
    });
  });
  const mismatched = env.authenticatedContext('mismatched-admin-uid').firestore();
  const missing = env.authenticatedContext('missing-admin-uid').firestore();
  await assertFails(getDoc(doc(mismatched, 'clubs/club-a')));
  await assertFails(getDoc(doc(missing, 'clubs/club-a')));
});
