import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const projectId = String(process.env.FRESH_FIREBASE_PROJECT_ID || '').trim();
const confirmedProjectId = String(process.env.CONFIRM_FRESH_FIREBASE_PROJECT_ID || '').trim();
const adminUid = String(process.env.INITIAL_SYSTEM_ADMIN_UID || '').trim();
const clubId = String(process.env.INITIAL_CLUB_ID || '').trim();
const clubName = String(process.env.INITIAL_CLUB_NAME || '').trim();

if (!projectId || projectId !== confirmedProjectId || projectId === 'light-65413') {
  throw new Error('Set matching project confirmations for a new Firebase project.');
}
if (!adminUid || !/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(clubId) || !clubName || clubName.length > 100) {
  throw new Error('Set INITIAL_SYSTEM_ADMIN_UID, INITIAL_CLUB_ID and INITIAL_CLUB_NAME.');
}

const app = initializeApp({ projectId, credential: applicationDefault() }, 'raimei-create-club-' + projectId);
const auth = getAuth(app);
const db = getFirestore(app);
const authUser = await auth.getUser(adminUid);
if (authUser.disabled) throw new Error('The initial system administrator is disabled.');

const adminSnap = await db.doc('system_admins/' + adminUid).get();
if (!adminSnap.exists || adminSnap.data()?.enabled !== true || adminSnap.data()?.role !== 'system_admin') {
  throw new Error('This UID is not an enabled system administrator in the fresh project.');
}

const clubRef = db.doc('clubs/' + clubId);
const existing = await clubRef.get();
if (existing.exists) throw new Error('clubs/' + clubId + ' already exists. No overwrite is allowed.');

const now = FieldValue.serverTimestamp();
const batch = db.batch();
batch.create(clubRef, {
  clubId, name: clubName, status: 'active', createdByUid: adminUid,
  createdAt: now, updatedAt: now, schemaVersion: 1
});
batch.create(db.doc('clubs/' + clubId + '/members/' + adminUid), {
  uid: adminUid, role: 'teacher', status: 'active', createdByUid: adminUid,
  createdAt: now, updatedAt: now
});
await batch.commit();
console.log('Created initial club ' + clubId + ' with the first administrator as teacher.');
