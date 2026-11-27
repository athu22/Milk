import { initializeApp, getApps, deleteApp, type FirebaseApp } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';
import type { FirebaseConfig } from '../types/dairy';

const RUNTIME_FIREBASE_CONFIG_KEY = 'greenmeadow_firebase_config_v1';

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;

export function getEnvFirebaseConfig(): FirebaseConfig | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();
  if (!apiKey || !projectId) return null;

  return {
    apiKey,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || `${projectId}.appspot.com`,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '',
  };
}

export function getSavedFirebaseConfig(): FirebaseConfig | null {
  try {
    const raw = localStorage.getItem(RUNTIME_FIREBASE_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseConfig>;
    if (parsed.apiKey && parsed.projectId) {
      return {
        apiKey: parsed.apiKey,
        authDomain: parsed.authDomain || `${parsed.projectId}.firebaseapp.com`,
        projectId: parsed.projectId,
        storageBucket: parsed.storageBucket || `${parsed.projectId}.appspot.com`,
        messagingSenderId: parsed.messagingSenderId || '',
        appId: parsed.appId || '',
      };
    }
  } catch {
    // Ignore malformed stored config
  }
  return null;
}

export function getActiveFirebaseConfig(): { config: FirebaseConfig | null; source: 'env' | 'settings' | 'none' } {
  const envCfg = getEnvFirebaseConfig();
  if (envCfg) return { config: envCfg, source: 'env' };
  const savedCfg = getSavedFirebaseConfig();
  if (savedCfg) return { config: savedCfg, source: 'settings' };
  return { config: null, source: 'none' };
}

export async function saveRuntimeFirebaseConfig(config: FirebaseConfig | null): Promise<void> {
  if (cachedApp) {
    try {
      await deleteApp(cachedApp);
    } catch {
      // Ignore cleanup errors
    }
    cachedApp = null;
    cachedDb = null;
  }

  if (!config) {
    localStorage.removeItem(RUNTIME_FIREBASE_CONFIG_KEY);
    return;
  }
  localStorage.setItem(RUNTIME_FIREBASE_CONFIG_KEY, JSON.stringify(config));
}

export function getFirestoreInstance(): Firestore | null {
  if (cachedDb) return cachedDb;
  const { config } = getActiveFirebaseConfig();
  if (!config) return null;

  try {
    const existing = getApps();
    cachedApp = existing.length > 0 ? existing[0] : initializeApp(config);
    cachedDb = getFirestore(cachedApp);
    return cachedDb;
  } catch {
    return null;
  }
}
