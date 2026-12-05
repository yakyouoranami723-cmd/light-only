import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const SCHEMA_VERSION = 1;
const projectId = String(process.env.FRESH_FIREBASE_PROJECT_ID || '').trim();
const confirmedProjectId = String(process.env.CONFIRM_FRESH_FIREBASE_PROJECT_ID || '').trim();
const initialAdminUid = String(process.env.INITIAL_SYSTEM_ADMIN_UID || '').trim();

function stop(message) {
  console.error('\nBOOTSTRAP STOPPED: ' + message + '\n');
  process.exitCode = 1;
}

if (!projectId || !confirmedProjectId || projectId !== confirmedProjectId) {
  stop('FRESH_FIREBASE_PROJECT_ID and CONFIRM_FRESH_FIREBASE_PROJECT_ID must match exactly.');
} else if (projectId === 'light-65413') {
  stop('The legacy project light-65413 is blocked. Use a newly created project.');
} else if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)) {
  stop('The supplied Firebase project ID is invalid.');
} else if (!initialAdminUid || initialAdminUid.length < 10) {
  stop('INITIAL_SYSTEM_ADMIN_UID must be the UID of the first Email/Password user.');
} else {
  await runBootstrap();
}

async function runBootstrap() {
  try {
    const app = initializeApp({ projectId, credential: applicationDefault() }, 'raimei-fresh-bootstrap-' + projectId);
    const auth = getAuth(app);
    const db = getFirestore(app);

    const firstAdmin = await auth.getUser(initialAdminUid);
    if (firstAdmin.disabled) throw new Error('The initial administrator account is disabled.');
    if (!firstAdmin.providerData.some((provider) => provider.providerId === 'password')) {
      throw new Error('The initial administrator must be an Email/Password Authentication user.');
    }

    const bootstrapRef = db.doc('system/bootstrap');
    const existingMarker = await bootstrapRef.get();
    if (existingMarker.exists) {
      const marker = existingMarker.data() || {};
      if (marker.projectId === projectId && marker.schemaVersion === SCHEMA_VERSION && marker.initialAdminUid === initialAdminUid) {
        console.log('Already initialized: ' + projectId + ', schema v' + SCHEMA_VERSION + '. No writes performed.');
        return;
      }
      throw new Error('A bootstrap marker already exists but does not match. No changes were made.');
    }

    const rootCollections = await db.listCollections();
    if (rootCollections.length > 0) {
      throw new Error('Database is not empty (found: ' + rootCollections.map((c) => c.id).join(', ') + '). Refusing to alter it.');
    }

    const now = FieldValue.serverTimestamp();
    const batch = db.batch();
    batch.create(db.doc('system/config'), {
      schemaVersion: SCHEMA_VERSION,
      assistantModeDefault: 'auto',
      assistantModes: ['auto', 'oto'],
      paidPlanAutoUpgrade: false,
      modelApiKeysInFirestore: false,
      attachmentsEnabled: false,
      relatedMemoryScopeEnabled: false,
      createdAt: now,
      updatedAt: now
    });
    batch.create(db.doc('system/schema'), {
      schemaVersion: SCHEMA_VERSION,
      manifestPath: 'schema/manifest.json',
      initializedAt: now,
      projectId
    });
    batch.create(bootstrapRef, {
      schemaVersion: SCHEMA_VERSION,
      status: 'ready',
      projectId,
      initialAdminUid,
      initializedAt: now
    });
    batch.create(db.doc('system_admins/' + initialAdminUid), {
      uid: initialAdminUid,
      role: 'system_admin',
      enabled: true,
      grantSource: 'first-project-bootstrap',
      createdAt: now
    });

    await batch.commit();
    console.log('Fresh Firebase foundation initialized: ' + projectId + ' (schema v' + SCHEMA_VERSION + ').');
    console.log('Created system config/schema/bootstrap and the first system administrator only.');
    console.log('No legacy accounts, history, conversations, memory, photos or events were imported.');
  } catch (error) {
    stop(error instanceof Error ? error.message : String(error));
  }
}
