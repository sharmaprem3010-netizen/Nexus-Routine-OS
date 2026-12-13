import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { firestoreDb, handleFirestoreError, OperationType } from '../firebase';
import { db, clearAllLocalWorkspaceData } from '../db';
import type {
  RoutineProfile,
  RoutineBlock,
  Task,
  Habit,
  HabitLog,
  Note,
  Goal,
  CalendarEvent,
  HealthLog,
} from '../types';

export type SyncableTable =
  | 'routines'
  | 'blocks'
  | 'tasks'
  | 'habits'
  | 'habitLogs'
  | 'notes'
  | 'goals'
  | 'events'
  | 'healthLogs';

const SYNC_TABLES: SyncableTable[] = [
  'routines',
  'blocks',
  'tasks',
  'habits',
  'habitLogs',
  'notes',
  'goals',
  'events',
  'healthLogs',
];

const ACTIVE_UID_KEY = 'routineos_active_uid';
const ONBOARDING_KEY = 'routineos_onboarding_done';

export function sanitizeDocId(rawId: string): string {
  const cleaned = String(rawId || 'item')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned.length > 0 ? cleaned : `id_${Date.now()}`;
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const s = typeof val === 'string' ? val : fallback;
  return s.slice(0, maxLen);
}

function clampNum(val: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function clampStringArray(val: unknown, maxItems: number, maxItemLen = 128): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .slice(0, maxItems)
    .map((v) => v.slice(0, maxItemLen));
}

function clampNumberArray(val: unknown, maxItems: number): number[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((v) => Number(v))
    .filter((n) => Number.isFinite(n))
    .slice(0, maxItems);
}

// Track known cloud document IDs per table so we use setDoc (create) vs updateDoc (update) cleanly
const knownCloudIds = new Map<SyncableTable, Set<string>>();
let isHydratingFromCloud = false;
let activeSyncUid: string | null = null;
let hooksRegistered = false;
const pendingUpserts = new Map<string, { table: SyncableTable; id: string; record: unknown }>();
const pendingDeletes = new Map<string, { table: SyncableTable; id: string }>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let syncStatusListeners = new Set<(status: 'idle' | 'syncing' | 'synced' | 'error', time?: string) => void>();

export function onCloudSyncStatus(
  cb: (status: 'idle' | 'syncing' | 'synced' | 'error', time?: string) => void
): () => void {
  syncStatusListeners.add(cb);
  return () => {
    syncStatusListeners.delete(cb);
  };
}

function emitSyncStatus(status: 'idle' | 'syncing' | 'synced' | 'error') {
  const time = status === 'synced' ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : undefined;
  syncStatusListeners.forEach((cb) => cb(status, time));
}

function getKnownSet(table: SyncableTable): Set<string> {
  let set = knownCloudIds.get(table);
  if (!set) {
    set = new Set<string>();
    knownCloudIds.set(table, set);
  }
  return set;
}

function buildEntityPayload(
  table: SyncableTable,
  uid: string,
  rawRecord: Record<string, unknown>,
  isCreate: boolean
): { docId: string; payload: Record<string, unknown> } {
  const docId = sanitizeDocId(String(rawRecord.id || `item_${Date.now()}`));
  const baseTimestamps = isCreate
    ? { createdAt: serverTimestamp(), updatedAt: serverTimestamp() }
    : { updatedAt: serverTimestamp() };

  switch (table) {
    case 'routines': {
      const r = rawRecord as unknown as RoutineProfile;
      const fields: Record<string, unknown> = {
        name: clampStr(r.name, 100, 'My Routine').trim() || 'My Routine',
        description: clampStr(r.description, 300, ''),
        color: clampStr(r.color, 32, '#6366f1'),
        isDefault: Boolean(r.isDefault),
        ...baseTimestamps,
      };
      if (isCreate) {
        fields.id = docId;
        fields.userId = uid;
      }
      return { docId, payload: fields };
    }
    case 'blocks': {
      const b = rawRecord as unknown as RoutineBlock;
      const validTypes = ['wake-up', 'study', 'college/work', 'exercise', 'meals', 'entertainment', 'sleep', 'buffer'];
      const validPriorities = ['low', 'medium', 'high'];
      const fields: Record<string, unknown> = {
        profileId: sanitizeDocId(b.profileId || 'personal'),
        title: clampStr(b.title, 150, 'Focus Block').trim() || 'Focus Block',
        type: validTypes.includes(b.type) ? b.type : 'buffer',
        startTime: clampStr(b.startTime, 10, '09:00'),
        endTime: clampStr(b.endTime, 10, '10:00'),
        daysOfWeek: clampNumberArray(b.daysOfWeek, 7),
        priority: validPriorities.includes(b.priority) ? b.priority : 'medium',
        isFlexible: Boolean(b.isFlexible),
        color: clampStr(b.color, 32, ''),
        ...baseTimestamps,
      };
      if (isCreate) {
        fields.id = docId;
        fields.userId = uid;
      }
      return { docId, payload: fields };
    }
    case 'tasks': {
      const t = rawRecord as unknown as Task;
      const validPriorities = ['low', 'medium', 'high'];
      const validStatuses = ['todo', 'doing', 'done'];
      const fields: Record<string, unknown> = {
        title: clampStr(t.title, 200, 'Untitled Task').trim() || 'Untitled Task',
        notes: clampStr(t.notes, 2000, ''),
        priority: validPriorities.includes(t.priority) ? t.priority : 'medium',
        status: validStatuses.includes(t.status) ? t.status : 'todo',
        category: clampStr(t.category, 60, 'General'),
        deadline: clampStr(t.deadline, 40, ''),
        estimatedMinutes: clampNum(t.estimatedMinutes, 0, 10000, 30),
        actualMinutes: clampNum(t.actualMinutes, 0, 10000, 0),
        ...baseTimestamps,
      };
      if (isCreate) {
        fields.id = docId;
        fields.userId = uid;
      }
      return { docId, payload: fields };
    }
    case 'habits': {
      const h = rawRecord as unknown as Habit;
      const validTypes = ['boolean', 'count'];
      const fields: Record<string, unknown> = {
        name: clampStr(h.name, 120, 'Daily Habit').trim() || 'Daily Habit',
        category: clampStr(h.category, 60, 'Personal'),
        type: validTypes.includes(h.type) ? h.type : 'boolean',
        targetCount: clampNum(h.targetCount, 1, 100, 1),
        unit: clampStr(h.unit, 32, ''),
        streak: clampNum(h.streak, 0, 10000, 0),
        bestStreak: clampNum(h.bestStreak, 0, 10000, 0),
        ...baseTimestamps,
      };
      if (isCreate) {
        fields.id = docId;
        fields.userId = uid;
      }
      return { docId, payload: fields };
    }
    case 'habitLogs': {
      const l = rawRecord as unknown as HabitLog;
      const fields: Record<string, unknown> = {
        date: clampStr(l.date, 20, new Date().toISOString().split('T')[0]),
        completed: Boolean(l.completed),
        count: clampNum(l.count, 0, 1000, 0),
        ...baseTimestamps,
      };
      if (isCreate) {
        fields.id = docId;
        fields.userId = uid;
        fields.habitId = sanitizeDocId(l.habitId || 'habit');
      }
      return { docId, payload: fields };
    }
    case 'notes': {
      const n = rawRecord as unknown as Note;
      const validTypes = ['markdown', 'checklist', 'mindmap'];
      const validScopes = ['semester', 'other'];
      const fields: Record<string, unknown> = {
        title: clampStr(n.title, 200, 'Untitled Note').trim() || 'Untitled Note',
        content: clampStr(n.content, 50000, ''),
        type: validTypes.includes(n.type) ? n.type : 'markdown',
        noteScope: n.noteScope && validScopes.includes(n.noteScope) ? n.noteScope : 'other',
        academicYear: clampStr(n.academicYear, 40, ''),
        semester: clampStr(n.semester, 40, ''),
        subjectName: clampStr(n.subjectName, 120, ''),
        tags: clampStringArray(n.tags, 10),
        pinned: Boolean(n.pinned),
        archived: Boolean(n.archived),
        ...baseTimestamps,
      };
      if (isCreate) {
        fields.id = docId;
        fields.userId = uid;
      }
      return { docId, payload: fields };
    }
    case 'goals': {
      const g = rawRecord as unknown as Goal;
      const validCats = ['study', 'career', 'health', 'finance', 'personal'];
      const validLevels = ['yearly', 'quarterly', 'monthly', 'weekly'];
      const fields: Record<string, unknown> = {
        title: clampStr(g.title, 200, 'Personal Goal').trim() || 'Personal Goal',
        description: clampStr(g.description, 1500, ''),
        category: validCats.includes(g.category) ? g.category : 'personal',
        level: validLevels.includes(g.level) ? g.level : 'monthly',
        targetDate: clampStr(g.targetDate, 40, ''),
        progressPercentage: clampNum(g.progressPercentage, 0, 100, 0),
        linkedTaskIds: clampStringArray(g.linkedTaskIds, 50),
        ...baseTimestamps,
      };
      if (isCreate) {
        fields.id = docId;
        fields.userId = uid;
      }
      return { docId, payload: fields };
    }
    case 'events': {
      const e = rawRecord as unknown as CalendarEvent;
      const validCats = ['routine', 'exam', 'deadline', 'personal', 'meeting'];
      const fields: Record<string, unknown> = {
        title: clampStr(e.title, 200, 'Event').trim() || 'Event',
        startDate: clampStr(e.startDate, 40, new Date().toISOString()),
        endDate: clampStr(e.endDate, 40, new Date().toISOString()),
        category: validCats.includes(e.category) ? e.category : 'personal',
        color: clampStr(e.color, 32, '#6366f1'),
        ...baseTimestamps,
      };
      if (isCreate) {
        fields.id = docId;
        fields.userId = uid;
      }
      return { docId, payload: fields };
    }
    case 'healthLogs': {
      const hl = rawRecord as unknown as HealthLog;
      const validQuality = ['poor', 'fair', 'good', 'excellent'];
      const fields: Record<string, unknown> = {
        date: clampStr(hl.date, 20, new Date().toISOString().split('T')[0]),
        sleepHours: clampNum(hl.sleepHours, 0, 24, 0),
        sleepQuality: validQuality.includes(hl.sleepQuality) ? hl.sleepQuality : 'good',
        waterOz: clampNum(hl.waterOz, 0, 500, 0),
        exerciseMinutes: clampNum(hl.exerciseMinutes, 0, 1440, 0),
        workoutType: clampStr(hl.workoutType, 80, ''),
        mealsLogged: clampStringArray(hl.mealsLogged, 20),
        ...baseTimestamps,
      };
      if (isCreate) {
        fields.id = docId;
        fields.userId = uid;
      }
      return { docId, payload: fields };
    }
  }
}

async function upsertSingleDoc(uid: string, table: SyncableTable, record: Record<string, unknown>) {
  const known = getKnownSet(table);
  const docId = sanitizeDocId(String(record.id || `item_${Date.now()}`));
  const docPath = `users/${uid}/${table}/${docId}`;
  const ref = doc(firestoreDb, 'users', uid, table, docId);

  try {
    if (known.has(docId)) {
      const { payload } = buildEntityPayload(table, uid, record, false);
      await updateDoc(ref, payload);
    } else {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const { payload } = buildEntityPayload(table, uid, record, false);
        await updateDoc(ref, payload);
      } else {
        const { payload } = buildEntityPayload(table, uid, record, true);
        await setDoc(ref, payload);
      }
      known.add(docId);
    }
  } catch (err) {
    handleFirestoreError(err, known.has(docId) ? OperationType.UPDATE : OperationType.CREATE, docPath);
  }
}

async function deleteSingleDoc(uid: string, table: SyncableTable, rawId: string) {
  const docId = sanitizeDocId(rawId);
  const docPath = `users/${uid}/${table}/${docId}`;
  const ref = doc(firestoreDb, 'users', uid, table, docId);
  try {
    await deleteDoc(ref);
    getKnownSet(table).delete(docId);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

async function flushPendingQueue() {
  if (!activeSyncUid) return;
  const uid = activeSyncUid;
  const upserts = Array.from(pendingUpserts.values());
  const deletes = Array.from(pendingDeletes.values());
  pendingUpserts.clear();
  pendingDeletes.clear();

  if (upserts.length === 0 && deletes.length === 0) return;

  emitSyncStatus('syncing');
  try {
    for (const item of upserts) {
      await upsertSingleDoc(uid, item.table, item.record as Record<string, unknown>);
    }
    for (const item of deletes) {
      await deleteSingleDoc(uid, item.table, item.id);
    }
    emitSyncStatus('synced');
  } catch (err) {
    console.error('[CloudSync] Flush error:', err);
    emitSyncStatus('error');
  }
}

function scheduleFlush() {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushPendingQueue().catch(() => {});
  }, 1500);
}

function registerDexieSyncHooks() {
  if (hooksRegistered) return;
  hooksRegistered = true;

  SYNC_TABLES.forEach((tableName) => {
    const table = db[tableName];
    table.hook('creating', (_primKey, obj) => {
      if (isHydratingFromCloud || !activeSyncUid) return;
      const rec = obj as unknown as Record<string, unknown>;
      const id = String(rec.id || '');
      if (!id) return;
      const key = `${tableName}:${id}`;
      pendingDeletes.delete(key);
      pendingUpserts.set(key, { table: tableName, id, record: { ...rec } });
      scheduleFlush();
    });

    table.hook('updating', (modifications, _primKey, obj) => {
      if (isHydratingFromCloud || !activeSyncUid) return;
      const merged = { ...(obj as unknown as Record<string, unknown>), ...(modifications as Record<string, unknown>) };
      const id = String(merged.id || '');
      if (!id) return;
      const key = `${tableName}:${id}`;
      pendingDeletes.delete(key);
      pendingUpserts.set(key, { table: tableName, id, record: merged });
      scheduleFlush();
    });

    table.hook('deleting', (primKey) => {
      if (isHydratingFromCloud || !activeSyncUid) return;
      const id = String(primKey || '');
      if (!id) return;
      const key = `${tableName}:${id}`;
      pendingUpserts.delete(key);
      pendingDeletes.set(key, { table: tableName, id });
      scheduleFlush();
    });
  });
}

export interface UserProfileDoc {
  uid: string;
  displayName: string;
  email?: string;
  onboardingCompleted: boolean;
  activeProfileId?: string;
  wakeTime?: string;
  sleepTime?: string;
  dailyStudyGoalMinutes?: number;
  pomodoroWorkMinutes?: number;
  pomodoroBreakMinutes?: number;
  themeMode?: 'indigo-dark' | 'oled-black' | 'light';
}

export async function ensureUserProfile(user: User): Promise<UserProfileDoc> {
  const path = `users/${user.uid}`;
  const ref = doc(firestoreDb, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfileDoc;
    }
    const newProfile: Record<string, unknown> = {
      uid: user.uid,
      displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'User', 120),
      email: clampStr(user.email || '', 254),
      onboardingCompleted: false,
      activeProfileId: '',
      wakeTime: '06:30',
      sleepTime: '22:30',
      dailyStudyGoalMinutes: 180,
      pomodoroWorkMinutes: 25,
      pomodoroBreakMinutes: 5,
      themeMode: 'indigo-dark',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, newProfile);
    return {
      uid: user.uid,
      displayName: String(newProfile.displayName),
      email: String(newProfile.email),
      onboardingCompleted: false,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveUserProfilePatch(
  uid: string,
  patch: Partial<Omit<UserProfileDoc, 'uid'>>
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(firestoreDb, 'users', uid);
  const sanitized: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.displayName !== undefined) sanitized.displayName = clampStr(patch.displayName, 120);
  if (patch.email !== undefined) sanitized.email = clampStr(patch.email, 254);
  if (patch.onboardingCompleted !== undefined) sanitized.onboardingCompleted = Boolean(patch.onboardingCompleted);
  if (patch.activeProfileId !== undefined) sanitized.activeProfileId = clampStr(patch.activeProfileId, 128);
  if (patch.wakeTime !== undefined) sanitized.wakeTime = clampStr(patch.wakeTime, 10);
  if (patch.sleepTime !== undefined) sanitized.sleepTime = clampStr(patch.sleepTime, 10);
  if (patch.dailyStudyGoalMinutes !== undefined) sanitized.dailyStudyGoalMinutes = clampNum(patch.dailyStudyGoalMinutes, 0, 1440, 180);
  if (patch.pomodoroWorkMinutes !== undefined) sanitized.pomodoroWorkMinutes = clampNum(patch.pomodoroWorkMinutes, 1, 180, 25);
  if (patch.pomodoroBreakMinutes !== undefined) sanitized.pomodoroBreakMinutes = clampNum(patch.pomodoroBreakMinutes, 1, 60, 5);
  if (patch.themeMode !== undefined) sanitized.themeMode = patch.themeMode;

  try {
    await updateDoc(ref, sanitized);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncUserWorkspaceOnSignIn(
  user: User
): Promise<{ onboardingCompleted: boolean; activeProfileId?: string }> {
  registerDexieSyncHooks();
  emitSyncStatus('syncing');

  // Always wipe any pre-login / guest / cached local data immediately upon sign-in
  // so every user enters a strictly clean, private space containing ONLY their own cloud data.
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  pendingUpserts.clear();
  pendingDeletes.clear();
  localStorage.removeItem(ONBOARDING_KEY);

  isHydratingFromCloud = true;
  try {
    await clearAllLocalWorkspaceData();
  } finally {
    isHydratingFromCloud = false;
  }

  knownCloudIds.clear();
  const profile = await ensureUserProfile(user);

  // Pull ONLY this user's private subcollections from Firestore
  const cloudData: Record<SyncableTable, Record<string, unknown>[]> = {
    routines: [],
    blocks: [],
    tasks: [],
    habits: [],
    habitLogs: [],
    notes: [],
    goals: [],
    events: [],
    healthLogs: [],
  };

  let totalCloudDocs = 0;

  for (const table of SYNC_TABLES) {
    const colPath = `users/${user.uid}/${table}`;
    try {
      const q = query(
        collection(firestoreDb, 'users', user.uid, table),
        where('userId', '==', user.uid),
        limit(200)
      );
      const snap = await getDocs(q);
      const knownSet = getKnownSet(table);
      snap.forEach((docSnap) => {
        knownSet.add(docSnap.id);
        const data = docSnap.data();
        const { createdAt: _c, updatedAt: _u, userId: _uid, ...clean } = data;
        const normalized: Record<string, unknown> = {
          ...clean,
          id: docSnap.id,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        if (table === 'tasks' && !Array.isArray(normalized.subtasks)) {
          normalized.subtasks = [];
        }
        if (table === 'blocks' && !Array.isArray(normalized.daysOfWeek)) {
          normalized.daysOfWeek = [0, 1, 2, 3, 4, 5, 6];
        }
        if (table === 'notes' && !Array.isArray(normalized.tags)) {
          normalized.tags = [];
        }
        if (table === 'goals' && !Array.isArray(normalized.linkedTaskIds)) {
          normalized.linkedTaskIds = [];
        }
        if (table === 'healthLogs' && !Array.isArray(normalized.mealsLogged)) {
          normalized.mealsLogged = [];
        }
        cloudData[table].push(normalized);
        totalCloudDocs++;
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
  }

  activeSyncUid = user.uid;
  localStorage.setItem(ACTIVE_UID_KEY, user.uid);

  if (totalCloudDocs > 0) {
    // Hydrate local Dexie strictly from this user's own private cloud data
    isHydratingFromCloud = true;
    try {
      if (cloudData.routines.length > 0) await db.routines.bulkPut(cloudData.routines as unknown as RoutineProfile[]);
      if (cloudData.blocks.length > 0) await db.blocks.bulkPut(cloudData.blocks as unknown as RoutineBlock[]);
      if (cloudData.tasks.length > 0) await db.tasks.bulkPut(cloudData.tasks as unknown as Task[]);
      if (cloudData.habits.length > 0) await db.habits.bulkPut(cloudData.habits as unknown as Habit[]);
      if (cloudData.habitLogs.length > 0) await db.habitLogs.bulkPut(cloudData.habitLogs as unknown as HabitLog[]);
      if (cloudData.notes.length > 0) await db.notes.bulkPut(cloudData.notes as unknown as Note[]);
      if (cloudData.goals.length > 0) await db.goals.bulkPut(cloudData.goals as unknown as Goal[]);
      if (cloudData.events.length > 0) await db.events.bulkPut(cloudData.events as unknown as CalendarEvent[]);
      if (cloudData.healthLogs.length > 0) await db.healthLogs.bulkPut(cloudData.healthLogs as unknown as HealthLog[]);
    } finally {
      isHydratingFromCloud = false;
    }
  }

  const hasPersonalRoutine = cloudData.routines.length > 0;
  const isOnboarded = Boolean(profile.onboardingCompleted && hasPersonalRoutine);
  if (isOnboarded) {
    localStorage.setItem(ONBOARDING_KEY, 'true');
  }

  emitSyncStatus('synced');
  return {
    onboardingCompleted: isOnboarded,
    activeProfileId: hasPersonalRoutine
      ? profile.activeProfileId || (cloudData.routines[0]?.id as string | undefined)
      : '',
  };
}

export async function clearUserCloudWorkspace(user: User): Promise<void> {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  pendingUpserts.clear();
  pendingDeletes.clear();
  emitSyncStatus('syncing');

  for (const table of SYNC_TABLES) {
    const colPath = `users/${user.uid}/${table}`;
    try {
      const q = query(
        collection(firestoreDb, 'users', user.uid, table),
        where('userId', '==', user.uid),
        limit(200)
      );
      const snap = await getDocs(q);
      for (const docSnap of snap.docs) {
        await deleteDoc(doc(firestoreDb, 'users', user.uid, table, docSnap.id));
      }
      getKnownSet(table).clear();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, colPath);
    }
  }

  await saveUserProfilePatch(user.uid, {
    onboardingCompleted: false,
    activeProfileId: '',
  }).catch(() => {});

  localStorage.removeItem(ONBOARDING_KEY);
  isHydratingFromCloud = true;
  try {
    await clearAllLocalWorkspaceData();
  } finally {
    isHydratingFromCloud = false;
  }
  emitSyncStatus('synced');
}

export async function pushAllLocalToCloud(user: User): Promise<void> {
  emitSyncStatus('syncing');
  await ensureUserProfile(user);

  for (const table of SYNC_TABLES) {
    const records = await db[table].toArray();
    for (const rec of records) {
      await upsertSingleDoc(user.uid, table, rec as unknown as Record<string, unknown>);
    }
  }

  emitSyncStatus('synced');
}

export async function stopCloudSyncAndClearLocal(clearLocal: boolean): Promise<void> {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  pendingUpserts.clear();
  pendingDeletes.clear();
  activeSyncUid = null;
  knownCloudIds.clear();
  localStorage.removeItem(ACTIVE_UID_KEY);

  if (clearLocal) {
    localStorage.removeItem(ONBOARDING_KEY);
    isHydratingFromCloud = true;
    try {
      await clearAllLocalWorkspaceData();
    } finally {
      isHydratingFromCloud = false;
    }
  }
  emitSyncStatus('idle');
}
