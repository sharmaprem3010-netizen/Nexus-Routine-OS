import Dexie, { Table } from 'dexie';
import {
  RoutineProfile,
  RoutineBlock,
  Task,
  Subtask,
  Habit,
  HabitLog,
  Subject,
  Topic,
  StudySession,
  Course,
  CourseDay,
  Lecture,
  Note,
  NoteAttachment,
  Goal,
  MoodLog,
  HealthLog,
  Expense,
  CalendarEvent,
  AppSettings,
} from '../types';

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'user-settings',
  theme: 'dark',
  passcodeEnabled: false,
  pomodoroWorkMinutes: 25,
  pomodoroBreakMinutes: 5,
  wakeTime: '07:00',
  sleepTime: '23:00',
  aiProvider: 'gemini',
  ambientSound: 'none',
};

const CLEAN_MIGRATION_KEY = 'routineos_purged_builtin_v2';

export class RoutineOSDatabase extends Dexie {
  routines!: Table<RoutineProfile, string>;
  blocks!: Table<RoutineBlock, string>;
  tasks!: Table<Task, string>;
  subtasks!: Table<Subtask, string>;
  habits!: Table<Habit, string>;
  habitLogs!: Table<HabitLog, string>;
  subjects!: Table<Subject, string>;
  topics!: Table<Topic, string>;
  sessions!: Table<StudySession, string>;
  courses!: Table<Course, string>;
  courseDays!: Table<CourseDay, string>;
  lectures!: Table<Lecture, string>;
  playlists!: Table<{ id: string; title: string; lectureIds: string[] }, string>;
  notes!: Table<Note, string>;
  noteFiles!: Table<NoteAttachment, string>;
  goals!: Table<Goal, string>;
  moods!: Table<MoodLog, string>;
  healthLogs!: Table<HealthLog, string>;
  expenses!: Table<Expense, string>;
  events!: Table<CalendarEvent, string>;
  settings!: Table<AppSettings, string>;

  constructor() {
    super('PersonalRoutineOS_DB');
    this.version(1).stores({
      routines: 'id, name, isDefault',
      blocks: 'id, profileId, type, startTime, endTime, priority',
      tasks: 'id, status, priority, category, deadline, linkedCourseDayId, priorityScore, createdAt',
      subtasks: 'id, title, completed',
      habits: 'id, name, category, streak',
      habitLogs: 'id, habitId, date, [habitId+date]',
      subjects: 'id, name',
      topics: 'id, subjectId, status, nextRevisionDate',
      sessions: 'id, subjectId, date',
      courses: 'id, title',
      courseDays: 'id, dayNumber, phaseId, completed',
      lectures: 'id, title, channelTitle, watchedPercentage, linkedSubjectId, createdAt',
      playlists: 'id, title',
      notes: 'id, title, type, pinned, archived, linkedSubjectId, updatedAt',
      goals: 'id, category, level, targetDate',
      moods: 'id, date, timeSlot, energy',
      healthLogs: 'id, date',
      expenses: 'id, date, category',
      events: 'id, startDate, endDate, category',
      settings: 'id',
    });
    this.version(2).stores({
      notes: 'id, title, type, noteScope, academicYear, semester, subjectName, pinned, archived, linkedSubjectId, updatedAt',
    });
    this.version(3).stores({
      noteFiles: 'id, noteId, name, category, noteScope, academicYear, semester, subjectName, createdAt',
    });
  }
}

export const db = new RoutineOSDatabase();

/**
 * Initializes the local database cleanly with ZERO built-in or sample data.
 * Also automatically purges any legacy built-in seed data left over from earlier versions.
 */
export async function initDatabase(): Promise<void> {
  try {
    await db.open();

    // One-time automatic purge of any legacy built-in/bootcamp data stored in browsers from prior deploys
    const alreadyPurged = localStorage.getItem(CLEAN_MIGRATION_KEY) === 'true';
    if (!alreadyPurged) {
      const legacyBootcampProfile = await db.routines.get('bootcamp');
      const legacyCourse = await db.courses.get('bootcamp-40');
      if (legacyBootcampProfile || legacyCourse) {
        await clearAllLocalWorkspaceData();
        localStorage.removeItem('routineos_onboarding_done');
      }
      localStorage.setItem(CLEAN_MIGRATION_KEY, 'true');
    }

    const settingsCount = await db.settings.count();
    if (settingsCount === 0) {
      await db.settings.put(DEFAULT_SETTINGS);
    }
  } catch (err) {
    console.error('[RoutineOS] Database initialization warning:', err);
  }
}

/**
 * Clears all local workspace tables cleanly (runs on sign-in, sign-out, account switch, or full reset).
 */
export async function clearAllLocalWorkspaceData(): Promise<void> {
  localStorage.removeItem('routineos_health_reset');
  localStorage.removeItem('routineos_bootcamp_progress');
  localStorage.removeItem('routineos_ai_chat_history_v1');
  for (let i = 1; i <= 40; i++) {
    for (let s = 1; s <= 4; s++) {
      localStorage.removeItem(`bootcamp-day-${i}-s${s}`);
    }
  }
  await Promise.all([
    db.routines.clear(),
    db.blocks.clear(),
    db.tasks.clear(),
    db.subtasks.clear(),
    db.habits.clear(),
    db.habitLogs.clear(),
    db.subjects.clear(),
    db.topics.clear(),
    db.sessions.clear(),
    db.courses.clear(),
    db.courseDays.clear(),
    db.lectures.clear(),
    db.playlists.clear(),
    db.notes.clear(),
    db.noteFiles.clear(),
    db.goals.clear(),
    db.moods.clear(),
    db.healthLogs.clear(),
    db.expenses.clear(),
    db.events.clear(),
    db.settings.clear(),
  ]);
  await db.settings.put(DEFAULT_SETTINGS);
}

/**
 * Export complete local database to JSON
 */
export async function exportDatabaseToJSON(): Promise<string> {
  const exportData = {
    version: 2,
    exportedAt: new Date().toISOString(),
    routines: await db.routines.toArray(),
    blocks: await db.blocks.toArray(),
    tasks: await db.tasks.toArray(),
    habits: await db.habits.toArray(),
    habitLogs: await db.habitLogs.toArray(),
    subjects: await db.subjects.toArray(),
    topics: await db.topics.toArray(),
    sessions: await db.sessions.toArray(),
    lectures: await db.lectures.toArray(),
    notes: await db.notes.toArray(),
    goals: await db.goals.toArray(),
    moods: await db.moods.toArray(),
    healthLogs: await db.healthLogs.toArray(),
    expenses: await db.expenses.toArray(),
    events: await db.events.toArray(),
    settings: await db.settings.toArray(),
  };
  return JSON.stringify(exportData, null, 2);
}

/**
 * Import database from JSON
 */
export async function importDatabaseFromJSON(jsonString: string): Promise<boolean> {
  try {
    const data = JSON.parse(jsonString);
    if (!data || typeof data !== 'object') throw new Error('Invalid JSON format');

    if (Array.isArray(data.routines)) { await db.routines.clear(); await db.routines.bulkPut(data.routines); }
    if (Array.isArray(data.blocks)) { await db.blocks.clear(); await db.blocks.bulkPut(data.blocks); }
    if (Array.isArray(data.tasks)) { await db.tasks.clear(); await db.tasks.bulkPut(data.tasks); }
    if (Array.isArray(data.habits)) { await db.habits.clear(); await db.habits.bulkPut(data.habits); }
    if (Array.isArray(data.habitLogs)) { await db.habitLogs.clear(); await db.habitLogs.bulkPut(data.habitLogs); }
    if (Array.isArray(data.subjects)) { await db.subjects.clear(); await db.subjects.bulkPut(data.subjects); }
    if (Array.isArray(data.topics)) { await db.topics.clear(); await db.topics.bulkPut(data.topics); }
    if (Array.isArray(data.sessions)) { await db.sessions.clear(); await db.sessions.bulkPut(data.sessions); }
    if (Array.isArray(data.lectures)) { await db.lectures.clear(); await db.lectures.bulkPut(data.lectures); }
    if (Array.isArray(data.notes)) { await db.notes.clear(); await db.notes.bulkPut(data.notes); }
    if (Array.isArray(data.goals)) { await db.goals.clear(); await db.goals.bulkPut(data.goals); }
    if (Array.isArray(data.moods)) { await db.moods.clear(); await db.moods.bulkPut(data.moods); }
    if (Array.isArray(data.healthLogs)) { await db.healthLogs.clear(); await db.healthLogs.bulkPut(data.healthLogs); }
    if (Array.isArray(data.expenses)) { await db.expenses.clear(); await db.expenses.bulkPut(data.expenses); }
    if (Array.isArray(data.events)) { await db.events.clear(); await db.events.bulkPut(data.events); }
    if (Array.isArray(data.settings)) { await db.settings.clear(); await db.settings.bulkPut(data.settings); }
    return true;
  } catch (err) {
    console.error('Import failed:', err);
    return false;
  }
}

/**
 * Reset database to a clean empty personal workspace
 */
export async function resetDatabaseToDefault(): Promise<void> {
  localStorage.removeItem('routineos_onboarding_done');
  await clearAllLocalWorkspaceData();
}

/**
 * Granular section reset utilities — reset or clear ONLY the user's own data (never inject seed data)
 */
export async function resetHealthScoreSection(): Promise<void> {
  await db.healthLogs.clear();
  await db.sessions.clear();
}

export async function resetTasksSection(): Promise<void> {
  const currentTasks = await db.tasks.toArray();
  if (currentTasks.length === 0) return;
  await db.tasks.bulkPut(
    currentTasks.map((t) => ({
      ...t,
      status: 'todo' as const,
      actualMinutes: 0,
      completedAt: undefined,
      subtasks: (t.subtasks || []).map((s) => ({ ...s, completed: false })),
    }))
  );
}

export async function resetHabitsSection(): Promise<void> {
  const currentHabits = await db.habits.toArray();
  if (currentHabits.length > 0) {
    await db.habits.bulkPut(
      currentHabits.map((h) => ({
        ...h,
        streak: 0,
        bestStreak: 0,
      }))
    );
  }
  await db.habitLogs.clear();
}

export async function resetRoutineBlocksSection(profileId?: string): Promise<void> {
  if (profileId) {
    const existing = await db.blocks.where('profileId').equals(profileId).primaryKeys();
    await db.blocks.bulkDelete(existing);
  } else {
    await db.blocks.clear();
  }
}

export async function resetMoodsSection(): Promise<void> {
  await db.moods.clear();
}

export async function resetSubjectsAndTopicsSection(): Promise<void> {
  const currentSubjects = await db.subjects.toArray();
  if (currentSubjects.length > 0) {
    await db.subjects.bulkPut(currentSubjects.map((s) => ({ ...s, progressPercentage: 0 })));
  }
  const currentTopics = await db.topics.toArray();
  if (currentTopics.length > 0) {
    await db.topics.bulkPut(
      currentTopics.map((t) => ({
        ...t,
        status: 'not_started' as const,
        revisionStage: 0,
        repetitions: 0,
        intervalDays: 1,
        lastRevisedDate: undefined,
      }))
    );
  }
}

export async function resetLecturesSection(): Promise<void> {
  const current = await db.lectures.toArray();
  if (current.length === 0) return;
  await db.lectures.bulkPut(
    current.map((l) => ({
      ...l,
      watchedPercentage: 0,
      lastPositionSeconds: 0,
    }))
  );
}

export async function resetNotesSection(): Promise<void> {
  await db.notes.clear();
  await db.noteFiles.clear();
}

export async function resetGoalsSection(): Promise<void> {
  const current = await db.goals.toArray();
  if (current.length === 0) return;
  await db.goals.bulkPut(current.map((g) => ({ ...g, progressPercentage: 0 })));
}

export async function resetExpensesSection(): Promise<void> {
  await db.expenses.clear();
}

export async function resetCalendarEventsSection(): Promise<void> {
  await db.events.clear();
}
