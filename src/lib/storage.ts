import type {
  AppWorkspaceData,
  BackupSnapshot,
  TeacherProfile,
} from '../types/raport';
import { safeJsonReviver } from '../utils/backup';

const DB_NAME = 'raportku_offline_db';
const DB_VERSION = 1;
const STORE_PROFILES = 'profiles';
const STORE_WORKSPACES = 'workspaces';
const STORE_SNAPSHOTS = 'snapshots';

const LS_PROFILES_KEY = 'raportku_profiles_v1';
const LS_WORKSPACE_PREFIX = 'raportku_ws_v1_';
const LS_SNAPSHOT_PREFIX = 'raportku_snap_v1_';
const LS_DARK_MODE_KEY = 'raportku_dark_mode_v1';
const LS_ACTIVE_PROFILE_KEY = 'raportku_active_profile_v1';

const MAX_SNAPSHOTS_PER_PROFILE = 5;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PROFILES)) {
          db.createObjectStore(STORE_PROFILES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_WORKSPACES)) {
          db.createObjectStore(STORE_WORKSPACES, { keyPath: 'profileId' });
        }
        if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
          const snapStore = db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'id' });
          snapStore.createIndex('profileId', 'profileId', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function getDarkModePreference(): boolean {
  try {
    return localStorage.getItem(LS_DARK_MODE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setDarkModePreference(isDark: boolean): void {
  try {
    localStorage.setItem(LS_DARK_MODE_KEY, String(isDark));
  } catch {
    // ignore storage errors
  }
}

export function getLastActiveProfileId(): string | null {
  try {
    return localStorage.getItem(LS_ACTIVE_PROFILE_KEY);
  } catch {
    return null;
  }
}

export function setLastActiveProfileId(profileId: string | null): void {
  try {
    if (profileId) {
      localStorage.setItem(LS_ACTIVE_PROFILE_KEY, profileId);
    } else {
      localStorage.removeItem(LS_ACTIVE_PROFILE_KEY);
    }
  } catch {
    // ignore
  }
}

export async function listProfiles(): Promise<TeacherProfile[]> {
  const db = await openDb();
  if (db) {
    try {
      const items = await new Promise<TeacherProfile[]>((resolve, reject) => {
        const tx = db.transaction(STORE_PROFILES, 'readonly');
        const req = tx.objectStore(STORE_PROFILES).getAll();
        req.onsuccess = () => resolve((req.result as TeacherProfile[]) ?? []);
        req.onerror = () => reject(req.error);
      });
      db.close();
      if (items.length > 0) {
        return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      }
    } catch {
      db.close();
    }
  }

  try {
    const raw = localStorage.getItem(LS_PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw, safeJsonReviver) as TeacherProfile[];
    return Array.isArray(parsed)
      ? parsed.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      : [];
  } catch {
    return [];
  }
}

export async function saveProfile(profile: TeacherProfile): Promise<void> {
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_PROFILES, 'readwrite');
        tx.objectStore(STORE_PROFILES).put(profile);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      db.close();
    }
  }

  try {
    const existing = await listProfilesFromLocalStorage();
    const next = [profile, ...existing.filter((p) => p.id !== profile.id)];
    localStorage.setItem(LS_PROFILES_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors on fallback
  }
}

function listProfilesFromLocalStorage(): TeacherProfile[] {
  try {
    const raw = localStorage.getItem(LS_PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw, safeJsonReviver);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function deleteProfile(profileId: string): Promise<void> {
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([STORE_PROFILES, STORE_WORKSPACES], 'readwrite');
        tx.objectStore(STORE_PROFILES).delete(profileId);
        tx.objectStore(STORE_WORKSPACES).delete(profileId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      db.close();
    }
  }

  try {
    const existing = listProfilesFromLocalStorage().filter((p) => p.id !== profileId);
    localStorage.setItem(LS_PROFILES_KEY, JSON.stringify(existing));
    localStorage.removeItem(`${LS_WORKSPACE_PREFIX}${profileId}`);
    localStorage.removeItem(`${LS_SNAPSHOT_PREFIX}${profileId}`);
  } catch {
    // ignore
  }
}

export async function loadWorkspace(profileId: string): Promise<AppWorkspaceData | null> {
  const db = await openDb();
  if (db) {
    try {
      const record = await new Promise<{ profileId: string; data: AppWorkspaceData } | undefined>(
        (resolve, reject) => {
          const tx = db.transaction(STORE_WORKSPACES, 'readonly');
          const req = tx.objectStore(STORE_WORKSPACES).get(profileId);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        },
      );
      db.close();
      if (record?.data) return record.data;
    } catch {
      db.close();
    }
  }

  try {
    const raw = localStorage.getItem(`${LS_WORKSPACE_PREFIX}${profileId}`);
    if (!raw) return null;
    return JSON.parse(raw, safeJsonReviver) as AppWorkspaceData;
  } catch {
    return null;
  }
}

export async function saveWorkspace(profileId: string, data: AppWorkspaceData): Promise<void> {
  const payload = { ...data, updatedAt: new Date().toISOString() };
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_WORKSPACES, 'readwrite');
        tx.objectStore(STORE_WORKSPACES).put({ profileId, data: payload });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return;
    } catch {
      db.close();
    }
  }

  try {
    localStorage.setItem(`${LS_WORKSPACE_PREFIX}${profileId}`, JSON.stringify(payload));
  } catch {
    throw new Error('Penyimpanan browser penuh. Ekspor backup JSON dan hapus foto berukuran besar.');
  }
}

export async function listSnapshots(profileId: string): Promise<BackupSnapshot[]> {
  const db = await openDb();
  if (db) {
    try {
      const items = await new Promise<BackupSnapshot[]>((resolve, reject) => {
        const tx = db.transaction(STORE_SNAPSHOTS, 'readonly');
        const idx = tx.objectStore(STORE_SNAPSHOTS).index('profileId');
        const req = idx.getAll(profileId);
        req.onsuccess = () => resolve((req.result as BackupSnapshot[]) ?? []);
        req.onerror = () => reject(req.error);
      });
      db.close();
      return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch {
      db.close();
    }
  }

  try {
    const raw = localStorage.getItem(`${LS_SNAPSHOT_PREFIX}${profileId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw, safeJsonReviver) as BackupSnapshot[];
    return Array.isArray(parsed)
      ? parsed.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : [];
  } catch {
    return [];
  }
}

export async function createSnapshot(
  profileId: string,
  data: AppWorkspaceData,
  label = 'Auto-Backup Lokal',
): Promise<BackupSnapshot> {
  const snapshot: BackupSnapshot = {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    profileId,
    createdAt: new Date().toISOString(),
    label,
    studentCount: data.students.length,
    data,
  };

  const existing = await listSnapshots(profileId);
  const toDelete = existing.slice(MAX_SNAPSHOTS_PER_PROFILE - 1);

  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
        const store = tx.objectStore(STORE_SNAPSHOTS);
        store.put(snapshot);
        for (const old of toDelete) {
          store.delete(old.id);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return snapshot;
    } catch {
      db.close();
    }
  }

  try {
    const next = [snapshot, ...existing].slice(0, MAX_SNAPSHOTS_PER_PROFILE);
    localStorage.setItem(`${LS_SNAPSHOT_PREFIX}${profileId}`, JSON.stringify(next));
  } catch {
    // ignore snapshot quota errors
  }
  return snapshot;
}
