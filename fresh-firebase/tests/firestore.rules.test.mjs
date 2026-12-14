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
  deleteDoc,
  doc,
  getDoc,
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
    await setDoc(doc(db, 'clubs/club-a'), { clubId: 'club-a', name: 'Test Club', status: 'active' });
    await setDoc(doc(db, 'clubs/club-a/members/member-uid-0001'), {
      uid: 'member-uid-0001', status: 'active', role: 'member'
    });
    await setDoc(doc(db, 'clubs/club-a/members/teacher-uid-0001'), {
      uid: 'teacher-uid-0001', status: 'active', role: 'teacher'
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

test('a user can resubmit a rejected join request but cannot edit a pending request', async () => {
  const db = env.authenticatedContext('new-user-uid-0005').firestore();
  await env.withSecurityRulesDisabled(async (context) => {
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
    status: 'pending', message: 'Updated request', updatedAt: Timestamp.now()
  }));
  await assertFails(updateDoc(doc(db, 'clubs/club-a/join_requests/member-uid-0001'), {
    status: 'pending', message: 'Tampered', updatedAt: Timestamp.now()
  }));
});

test('a teacher can atomically approve a join request and create active membership', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'clubs/club-a/join_requests/new-user-uid-0006'), {
      userUid: 'new-user-uid-0006', displayName: 'Applicant', status: 'pending',
      message: 'Please approve', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
    });
  });
  const db = env.authenticatedContext('teacher-uid-0001').firestore();
  const batch = writeBatch(db);
  batch.update(doc(db, 'clubs/club-a/join_requests/new-user-uid-0006'), {
    status: 'approved', reviewedByUid: 'teacher-uid-0001',
    reviewedAt: Timestamp.now(), updatedAt: Timestamp.now(), reviewNote: ''
  });
  batch.set(doc(db, 'clubs/club-a/members/new-user-uid-0006'), {
    uid: 'new-user-uid-0006', role: 'member', status: 'active',
    createdByUid: 'teacher-uid-0001', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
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

test('an unregistered user can submit a pending club join request but cannot add themselves as a member', async () => {
  const db = env.authenticatedContext('new-user-uid-0002').firestore();
  await assertSucceeds(setDoc(doc(db, 'clubs/club-a/join_requests/new-user-uid-0002'), {
    userUid: 'new-user-uid-0002', displayName: 'Applicant', status: 'pending',
    message: 'Please add me', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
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


test('club timetable is manager-authored, member-readable and append-only', async () => {
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  const entryRef = doc(teacherDb, 'clubs/club-a/timetables/t1');
  await assertSucceeds(setDoc(entryRef, {
    title: 'PA講習', startAt: Timestamp.fromDate(new Date('2026-12-20T04:00:00Z')),
    endAt: Timestamp.fromDate(new Date('2026-12-20T06:00:00Z')),
    location: '視聴覚室', note: 'ミキサー基礎', createdByUid: 'teacher-uid-0001',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  await assertSucceeds(getDoc(doc(memberDb, 'clubs/club-a/timetables/t1')));
  await assertFails(updateDoc(entryRef, { title: '変更' }));
  await assertFails(setDoc(doc(memberDb, 'clubs/club-a/timetables/forbidden'), {
    title: 'No', startAt: Timestamp.now(), endAt: Timestamp.now(),
    location: '', note: '', createdByUid: 'member-uid-0001',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});


test('a club member can request a band and a teacher can approve it atomically', async () => {
  const applicantDb = env.authenticatedContext('member-uid-0001').firestore();
  await assertSucceeds(setDoc(doc(applicantDb, 'clubs/club-a/band_requests/request-1'), {
    requestedByUid: 'member-uid-0001', name: 'Blue Echo', description: 'Test band',
    proposedMemberUids: ['member-uid-0001'], status: 'pending',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const bandRef = doc(teacherDb, 'clubs/club-a/bands/band-new');
  const memberRef = doc(teacherDb, 'clubs/club-a/bands/band-new/members/member-uid-0001');
  const requestRef = doc(teacherDb, 'clubs/club-a/band_requests/request-1');
  const batch = writeBatch(teacherDb);
  batch.set(bandRef, {
    bandId: 'band-new', name: 'Blue Echo', description: 'Test band',
    status: 'active', createdByUid: 'member-uid-0001', masterUid: null,
    masterElectionStatus: 'open', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  batch.set(memberRef, {
    uid: 'member-uid-0001', displayName: 'Member', role: 'member', status: 'active',
    createdByUid: 'teacher-uid-0001', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  batch.update(requestRef, {
    status: 'approved', reviewedByUid: 'teacher-uid-0001',
    reviewedAt: Timestamp.now(), updatedAt: Timestamp.now(), bandId: 'band-new'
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
    createdByUid: 'member-uid-0001', masterUid: null, masterElectionStatus: 'open',
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});

test('bandmaster election votes are one-per-member and only active band members can vote', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'clubs/club-a/bands/band-vote'), {
      bandId: 'band-vote', name: 'Vote Band', status: 'active', masterUid: null,
      masterElectionStatus: 'open'
    });
    await setDoc(doc(db, 'clubs/club-a/bands/band-vote/members/member-uid-0001'), {
      uid: 'member-uid-0001', role: 'member', status: 'active'
    });
    await setDoc(doc(db, 'clubs/club-a/bands/band-vote/members/teacher-uid-0001'), {
      uid: 'teacher-uid-0001', role: 'member', status: 'active'
    });
  });
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  await assertSucceeds(setDoc(doc(memberDb, 'clubs/club-a/bands/band-vote/bandmaster_votes/member-uid-0001'), {
    voterUid: 'member-uid-0001', candidateUid: 'teacher-uid-0001', createdAt: Timestamp.now()
  }));
  await assertFails(updateDoc(doc(memberDb, 'clubs/club-a/bands/band-vote/bandmaster_votes/member-uid-0001'), {
    candidateUid: 'member-uid-0001'
  }));
  const outsiderDb = env.authenticatedContext('new-user-uid-0999').firestore();
  await assertFails(setDoc(doc(outsiderDb, 'clubs/club-a/bands/band-vote/bandmaster_votes/new-user-uid-0999'), {
    voterUid: 'new-user-uid-0999', candidateUid: 'member-uid-0001', createdAt: Timestamp.now()
  }));
});

test('teacher confirms one elected bandmaster and cannot leave two masters active', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'clubs/club-a/bands/band-master'), {
      bandId: 'band-master', name: 'Master Band', status: 'active',
      masterUid: null, masterElectionStatus: 'open'
    });
    await setDoc(doc(db, 'clubs/club-a/bands/band-master/members/member-uid-0001'), {
      uid: 'member-uid-0001', role: 'member', status: 'active'
    });
    await setDoc(doc(db, 'clubs/club-a/bands/band-master/members/teacher-uid-0001'), {
      uid: 'teacher-uid-0001', role: 'member', status: 'active'
    });
  });
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const batch = writeBatch(teacherDb);
  batch.update(doc(teacherDb, 'clubs/club-a/bands/band-master/members/member-uid-0001'), { role: 'master' });
  batch.update(doc(teacherDb, 'clubs/club-a/bands/band-master'), {
    masterUid: 'member-uid-0001', masterElectionStatus: 'elected', updatedAt: Timestamp.now()
  });
  await assertSucceeds(batch.commit());
  await assertFails(updateDoc(doc(teacherDb, 'clubs/club-a/bands/band-master/members/teacher-uid-0001'), {
    role: 'master'
  }));

  const invalidBatch = writeBatch(teacherDb);
  invalidBatch.update(doc(teacherDb, 'clubs/club-a/bands/band-master/members/teacher-uid-0001'), { role: 'master' });
  invalidBatch.update(doc(teacherDb, 'clubs/club-a/bands/band-master'), {
    masterUid: 'teacher-uid-0001', masterElectionStatus: 'elected', updatedAt: Timestamp.now()
  });
  await assertFails(invalidBatch.commit());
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
    createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const batch = writeBatch(teacherDb);
  batch.set(doc(teacherDb, 'clubs/club-a/bands/band-join/members/member-uid-0001'), {
    uid: 'member-uid-0001', displayName: 'Member', role: 'member', status: 'active',
    createdByUid: 'teacher-uid-0001', createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  batch.update(doc(teacherDb, 'clubs/club-a/bands/band-join/join_requests/member-uid-0001'), {
    status: 'approved', reviewedByUid: 'teacher-uid-0001',
    reviewedAt: Timestamp.now(), updatedAt: Timestamp.now()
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
  await assertSucceeds(updateDoc(requestRef, { status: 'pending', updatedAt: Timestamp.now() }));
  await assertFails(updateDoc(requestRef, { status: 'approved', updatedAt: Timestamp.now() }));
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


test('personal PDF text documents and chunks are owner-only and append-only', async () => {
  const ownerDb = env.authenticatedContext('member-uid-0001').firestore();
  const otherDb = env.authenticatedContext('new-user-uid-0101').firestore();
  const documentRef = doc(ownerDb, 'users/member-uid-0001/documents/pdf-1');
  const batch = writeBatch(ownerDb);
  batch.set(documentRef, {
    title: 'PA manual', originalName: 'manual.pdf', originalSize: 1024,
    mimeType: 'application/pdf', pageCount: 2, textLength: 1200, chunkCount: 1,
    source: 'Personal notes', certainty: 'confirmed', validity: 'current',
    scope: 'personal', ownerUid: 'member-uid-0001', createdByUid: 'member-uid-0001',
    status: 'ready', schemaVersion: 1, createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  batch.set(doc(ownerDb, 'users/member-uid-0001/documents/pdf-1/chunks/0000'), {
    ownerUid: 'member-uid-0001', createdByUid: 'member-uid-0001',
    index: 0, text: 'Extracted PDF text', createdAt: Timestamp.now()
  });
  await assertSucceeds(batch.commit());
  await assertSucceeds(getDoc(documentRef));
  await assertFails(getDoc(doc(otherDb, 'users/member-uid-0001/documents/pdf-1')));
  await assertFails(getDoc(doc(otherDb, 'users/member-uid-0001/documents/pdf-1/chunks/0000')));
  await assertFails(updateDoc(documentRef, { title: 'Overwrite' }));
});

test('band PDF text documents are manager-created, member-readable and immutable', async () => {
  const teacherDb = env.authenticatedContext('teacher-uid-0001').firestore();
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  const documentRef = doc(teacherDb, 'clubs/club-a/bands/band-a/documents/pdf-2');
  const batch = writeBatch(teacherDb);
  batch.set(documentRef, {
    title: 'Mixer manual', originalName: 'mixer.pdf', originalSize: 2048,
    mimeType: 'application/pdf', pageCount: 4, textLength: 5000, chunkCount: 1,
    source: 'Manufacturer manual', certainty: 'confirmed', validity: 'current',
    scope: 'band', bandId: 'band-a', ownerUid: 'teacher-uid-0001', createdByUid: 'teacher-uid-0001',
    status: 'ready', schemaVersion: 1, createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  batch.set(doc(teacherDb, 'clubs/club-a/bands/band-a/documents/pdf-2/chunks/0000'), {
    ownerUid: 'teacher-uid-0001', createdByUid: 'teacher-uid-0001',
    index: 0, text: 'Mixer instructions', createdAt: Timestamp.now()
  });
  await assertSucceeds(batch.commit());
  await assertSucceeds(getDoc(doc(memberDb, 'clubs/club-a/bands/band-a/documents/pdf-2')));
  await assertSucceeds(getDoc(doc(memberDb, 'clubs/club-a/bands/band-a/documents/pdf-2/chunks/0000')));
  await assertFails(updateDoc(documentRef, { title: 'Overwrite' }));
  await assertFails(setDoc(doc(memberDb, 'clubs/club-a/bands/band-a/documents/member-upload'), {
    title: 'No', originalName: 'no.pdf', originalSize: 100, mimeType: 'application/pdf',
    pageCount: 1, textLength: 10, chunkCount: 1, source: 'Member',
    certainty: 'confirmed', validity: 'current', scope: 'band', bandId: 'band-a',
    ownerUid: 'member-uid-0001', createdByUid: 'member-uid-0001',
    status: 'ready', schemaVersion: 1, createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});


test('PDF chunks cannot exceed the parent document chunk count', async () => {
  const db = env.authenticatedContext('member-uid-0001').firestore();
  const parentRef = doc(db, 'users/member-uid-0001/documents/pdf-count');
  const batch = writeBatch(db);
  batch.set(parentRef, {
    title: 'Single chunk', originalName: 'one.pdf', originalSize: 512,
    mimeType: 'application/pdf', pageCount: 1, textLength: 20, chunkCount: 1,
    source: 'Test', certainty: 'confirmed', validity: 'current',
    scope: 'personal', ownerUid: 'member-uid-0001', createdByUid: 'member-uid-0001',
    status: 'ready', schemaVersion: 1, createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  });
  batch.set(doc(db, 'users/member-uid-0001/documents/pdf-count/chunks/0000'), {
    ownerUid: 'member-uid-0001', createdByUid: 'member-uid-0001',
    index: 0, text: 'Valid chunk', createdAt: Timestamp.now()
  });
  await assertSucceeds(batch.commit());
  await assertFails(setDoc(doc(db, 'users/member-uid-0001/documents/pdf-count/chunks/0001'), {
    ownerUid: 'member-uid-0001', createdByUid: 'member-uid-0001',
    index: 1, text: 'Extra chunk', createdAt: Timestamp.now()
  }));
});

test('a club member cannot add PDF text to a band library', async () => {
  const memberDb = env.authenticatedContext('member-uid-0001').firestore();
  await assertFails(setDoc(doc(memberDb, 'clubs/club-a/bands/band-a/documents/not-manager'), {
    title: 'No', originalName: 'no.pdf', originalSize: 100, mimeType: 'application/pdf',
    pageCount: 1, textLength: 10, chunkCount: 1, source: 'Member',
    certainty: 'confirmed', validity: 'current', scope: 'band', bandId: 'band-a',
    ownerUid: 'member-uid-0001', createdByUid: 'member-uid-0001',
    status: 'ready', schemaVersion: 1, createdAt: Timestamp.now(), updatedAt: Timestamp.now()
  }));
});


test('personal PDF owners can delete their own parent and chunks together', async () => {
  const ownerDb = env.authenticatedContext('member-uid-0001').firestore();
  const parentRef = doc(ownerDb, 'users/member-uid-0001/documents/pdf-delete');
  const chunkRef = doc(ownerDb, 'users/member-uid-0001/documents/pdf-delete/chunks/0000');
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'users/member-uid-0001/documents/pdf-delete'), {
      title: 'Delete me', ownerUid: 'member-uid-0001', status: 'ready'
    });
    await setDoc(doc(db, 'users/member-uid-0001/documents/pdf-delete/chunks/0000'), {
      ownerUid: 'member-uid-0001', text: 'private'
    });
  });
  const batch = writeBatch(ownerDb);
  batch.delete(chunkRef);
  batch.delete(parentRef);
  await assertSucceeds(batch.commit());
});


test('users can delete their own personal memories but cannot delete another users memory', async () => {
  const ownerDb = env.authenticatedContext('member-uid-0001').firestore();
  const otherDb = env.authenticatedContext('other-user-uid-0001').firestore();
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users/member-uid-0001/memories/delete-me'), {
      ownerUid: 'member-uid-0001', category: 'note', details: 'Private',
      source: 'Manual', certainty: 'confirmed', validity: 'current', schemaVersion: 1
    });
  });
  await assertFails(deleteDoc(doc(otherDb, 'users/member-uid-0001/memories/delete-me')));
  await assertSucceeds(deleteDoc(doc(ownerDb, 'users/member-uid-0001/memories/delete-me')));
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
