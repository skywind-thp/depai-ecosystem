import fs from 'node:fs';
import path from 'node:path';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

export function loadFirebaseConfig(rootDir, { logger = console } = {}) {
  try {
    const configPath = path.join(rootDir, 'firebase-applet-config.json');
    return JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch (error) {
    logger.warn(
      'Firebase web configuration is unavailable:',
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
}

export function initFirebaseAdmin(firebaseConfig, { logger = console } = {}) {
  let adminDb = null;
  let adminAuth = null;

  try {
    if (firebaseConfig?.projectId && firebaseConfig?.firestoreDatabaseId) {
      const firebaseApp = getApps().length
        ? getApp()
        : initializeApp({ projectId: firebaseConfig.projectId });
      adminDb = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
      adminAuth = getAuth(firebaseApp);
    }
  } catch (error) {
    logger.error(
      'Firebase Admin initialization failed:',
      error instanceof Error ? error.message : String(error),
    );
  }

  return { adminDb, adminAuth };
}
