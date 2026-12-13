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
import {
  generateBootcampCurriculum,
  SEED_PROFILES,
  SEED_BLOCKS,
  SEED_TASKS,
  SEED_HABITS,
  generateSeedHabitLogs,
  SEED_SUBJECTS,
  SEED_LECTURES,
  SEED_NOTES,
  SEED_GOALS,
  SEED_MOODS,
  SEED_HEALTH,
  SEED_EXPENSES,
  DEFAULT_SETTINGS,
} from './seedBootcamp';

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

export const SEED_TOPICS: Topic[] = [
  {
    id: 'top-1',
    subjectId: 'sub-ai',
    title: 'Scaled Dot-Product & Multi-Head Attention',
    status: 'mastered',
    lastRevisedDate: '2026-10-21',
    nextRevisionDate: '2026-10-24',
    revisionStage: 2,
    easeFactor: 2.6,
    repetitions: 2,
    intervalDays: 6,
    lastQuality: 5,
    flashcards: [
      {
        id: 'fc-1-1',
        question: 'Why do we divide the dot product QK^T by √d_k in Scaled Dot-Product Attention?',
        answer:
          'For large head dimensions d_k, the variance of the dot product QK^T grows proportionally to d_k. Dividing by √d_k keeps unit variance (Var = 1), preventing softmax saturation into regions with vanishingly small gradients.',
        codeSnippet: 'scores = (Q @ K.transpose(-2, -1)) / math.sqrt(d_k)\nattn = F.softmax(scores + mask, dim=-1) @ V',
        hint: 'Think about the variance of the sum of d_k independent random variables and its effect on softmax gradients.',
      },
      {
        id: 'fc-1-2',
        question: 'What is the computational & memory complexity of standard self-attention with respect to sequence length N, and why use Multi-Head Attention?',
        answer:
          'Time and memory complexity are O(N² · d) because the N × N attention matrix must be materialized. Multi-Head Attention projects Q, K, V into h lower-dimensional subspaces (d_k = d_model / h) so the model jointly attends to syntactic, semantic, and positional patterns in parallel.',
        codeSnippet: 'Q = Q.view(B, N, h, d_k).transpose(1, 2) # (B, h, N, d_k)',
      },
    ],
  },
  {
    id: 'top-2',
    subjectId: 'sub-ai',
    title: 'RoPE (Rotary Position Embeddings) & KV Cache',
    status: 'in_progress',
    lastRevisedDate: '2026-10-22',
    nextRevisionDate: '2026-10-23',
    revisionStage: 1,
    easeFactor: 2.5,
    repetitions: 1,
    intervalDays: 1,
    lastQuality: 4,
    flashcards: [
      {
        id: 'fc-2-1',
        question: 'How does RoPE (Rotary Position Embedding) encode relative token distance inside Q · K^T?',
        answer:
          'RoPE rotates 2D pairs of query and key feature dimensions in the complex plane by angle m·θ_i for position m. When computing the inner product <R_m q, R_n k>, the rotation matrices combine into R_{n-m}, making the attention score depend strictly on relative distance (m - n).',
        codeSnippet: 'q_rot = q * cos(m * theta) + rotate_half(q) * sin(m * theta)',
        hint: 'Consider multiplying two 2D rotation matrices R(mθ)^T and R(nθ).',
      },
      {
        id: 'fc-2-2',
        question: 'How much GPU VRAM does the KV Cache consume per token during autoregressive LLM decoding?',
        answer:
          'Bytes per token = 2 (K and V) × n_layers × n_kv_heads × d_head × precision_bytes. Using Grouped-Query Attention (GQA) reduces n_kv_heads by 4x–8x, dramatically shrinking KV Cache memory bandwidth bottlenecks.',
        codeSnippet: 'kv_bytes_per_tok = 2 * L * n_kv_heads * d_head * 2 # FP16',
      },
    ],
  },
  {
    id: 'top-3',
    subjectId: 'sub-ai',
    title: 'FlashAttention IO-Aware GPU SRAM Tiling',
    status: 'not_started',
    nextRevisionDate: '2026-10-25',
    revisionStage: 0,
    easeFactor: 2.5,
    repetitions: 0,
    intervalDays: 1,
    flashcards: [
      {
        id: 'fc-3-1',
        question: 'How does FlashAttention compute exact softmax without materializing the full N × N attention matrix in GPU HBM?',
        answer:
          'It loads blocks of Q, K, V from slow HBM into fast on-chip SRAM and uses Online Softmax rescaling: tracking the running maximum m(x) and running normalizer l(x) per tile, rescaling partial output accumulations by exp(m_old - m_new) in a single fused kernel.',
        codeSnippet: 'm_new = max(m_old, rowmax(S_ij))\nO_new = diag(exp(m_old - m_new)) * O_old + exp(S_ij - m_new) @ V_j',
        hint: 'How do you update a numerically stable softmax denominator when a new block has a larger maximum?',
      },
    ],
  },
  {
    id: 'top-4',
    subjectId: 'sub-py',
    title: 'Asyncio Event Loops & Coroutine Scheduling',
    status: 'mastered',
    lastRevisedDate: '2026-10-18',
    nextRevisionDate: '2026-10-25',
    revisionStage: 3,
    easeFactor: 2.65,
    repetitions: 3,
    intervalDays: 14,
    lastQuality: 5,
    flashcards: [
      {
        id: 'fc-4-1',
        question: 'What is the difference between asyncio.gather() and asyncio.TaskGroup() in Python 3.11+?',
        answer:
          'asyncio.TaskGroup() provides structured concurrency: if any child task raises an unhandled exception, TaskGroup automatically cancels all sibling tasks in the block and raises an ExceptionGroup, preventing orphaned background tasks.',
        codeSnippet: 'async with asyncio.TaskGroup() as tg:\n    t1 = tg.create_task(fetch_embedding(doc1))\n    t2 = tg.create_task(fetch_embedding(doc2))',
      },
    ],
  },
  {
    id: 'top-5',
    subjectId: 'sub-sql',
    title: 'Window Functions, CTEs & B-Tree Indexing',
    status: 'in_progress',
    lastRevisedDate: '2026-10-20',
    nextRevisionDate: '2026-10-23',
    revisionStage: 2,
    easeFactor: 2.45,
    repetitions: 2,
    intervalDays: 6,
    lastQuality: 4,
    flashcards: [
      {
        id: 'fc-5-1',
        question: 'How do ROW_NUMBER(), RANK(), and DENSE_RANK() differ when ordering tied values in a SQL Window Function?',
        answer:
          'ROW_NUMBER() assigns unique sequential integers (1, 2, 3, 4) breaking ties arbitrarily. RANK() gives ties the same rank and skips subsequent numbers (1, 2, 2, 4). DENSE_RANK() gives ties the same rank without gaps (1, 2, 2, 3).',
        codeSnippet: 'SELECT user_id, score,\n  DENSE_RANK() OVER (PARTITION BY cohort ORDER BY score DESC) as rnk\nFROM bootcamp_evals;',
      },
      {
        id: 'fc-5-2',
        question: 'Why does column order matter in a composite B-Tree index like INDEX(user_id, created_at)?',
        answer:
          'A B-Tree composite index is sorted lexicographically by the leftmost prefix (user_id first, then created_at). Queries filtering only on created_at cannot use the tree hierarchy and must fall back to an index/table scan.',
        codeSnippet: 'CREATE INDEX idx_logs_user_date ON study_logs (user_id, created_at DESC);',
      },
    ],
  },
  {
    id: 'top-6',
    subjectId: 'sub-math',
    title: 'Singular Value Decomposition (SVD) & Jacobians',
    status: 'mastered',
    lastRevisedDate: '2026-10-15',
    nextRevisionDate: '2026-10-29',
    revisionStage: 4,
    easeFactor: 2.7,
    repetitions: 4,
    intervalDays: 21,
    lastQuality: 5,
    flashcards: [
      {
        id: 'fc-6-1',
        question: 'How does Low-Rank Adaptation (LoRA) relate to Singular Value Decomposition (SVD) of weight updates ΔW?',
        answer:
          'During fine-tuning, weight updates ΔW ∈ R^{d×k} have a low "intrinsic rank". LoRA parameterizes ΔW = B · A where B ∈ R^{d×r} and A ∈ R^{r×k} with rank r ≪ min(d,k), freezing W_0 and training <1% of parameters.',
        codeSnippet: 'h = W_0 @ x + (alpha / r) * (B @ (A @ x))',
      },
    ],
  },
];

const SEED_EVENTS: CalendarEvent[] = [
  { id: 'ev-1', title: 'Phase 1 Bootcamp Checkpoint Exam', startDate: '2026-10-30T18:00:00.000Z', endDate: '2026-10-30T20:00:00.000Z', category: 'exam', color: '#f59e0b' },
  { id: 'ev-2', title: 'PyTorch Transformer From Scratch Review', startDate: '2026-10-24T17:00:00.000Z', endDate: '2026-10-24T18:30:00.000Z', category: 'routine', color: '#6366f1' },
  { id: 'ev-3', title: 'SQL Indexing Problem Set Submission', startDate: '2026-10-23T18:00:00.000Z', endDate: '2026-10-23T19:00:00.000Z', category: 'deadline', color: '#ef4444' },
];

/**
 * Initializes database with default seed data if empty
 */
export async function initDatabase(): Promise<void> {
  try {
    await db.open();
    const settingsCount = await db.settings.count();
    if (settingsCount === 0) {
      const { course, days } = generateBootcampCurriculum();

      await Promise.all([
        db.settings.put(DEFAULT_SETTINGS),
        db.routines.bulkPut(SEED_PROFILES),
        db.blocks.bulkPut(SEED_BLOCKS),
        db.tasks.bulkPut(SEED_TASKS),
        db.habits.bulkPut(SEED_HABITS),
        db.habitLogs.bulkPut(generateSeedHabitLogs()),
        db.subjects.bulkPut(SEED_SUBJECTS),
        db.topics.bulkPut(SEED_TOPICS),
        db.courses.put(course),
        db.courseDays.bulkPut(days),
        db.lectures.bulkPut(SEED_LECTURES),
        db.notes.bulkPut(SEED_NOTES),
        db.goals.bulkPut(SEED_GOALS),
        db.moods.bulkPut(SEED_MOODS),
        db.healthLogs.bulkPut(SEED_HEALTH),
        db.expenses.bulkPut(SEED_EXPENSES),
        db.events.bulkPut(SEED_EVENTS),
      ]);
    } else {
      // Ensure topics & events exist if upgrading, and backfill flashcards onto existing seeded topics
      const existingTopics = await db.topics.toArray();
      if (existingTopics.length === 0) {
        await db.topics.bulkPut(SEED_TOPICS);
      } else {
        const updates: Topic[] = [];
        existingTopics.forEach((existing) => {
          const seedMatch = SEED_TOPICS.find((s) => s.id === existing.id);
          if (seedMatch && (!existing.flashcards || existing.flashcards.length === 0)) {
            updates.push({
              ...existing,
              easeFactor: existing.easeFactor ?? seedMatch.easeFactor ?? 2.5,
              repetitions: existing.repetitions ?? seedMatch.repetitions ?? 1,
              intervalDays: existing.intervalDays ?? seedMatch.intervalDays ?? 1,
              flashcards: seedMatch.flashcards,
            });
          }
        });
        if (updates.length > 0) {
          await db.topics.bulkPut(updates);
        }
      }
      const eventCount = await db.events.count();
      if (eventCount === 0) {
        await db.events.bulkPut(SEED_EVENTS);
      }
    }
  } catch (err) {
    console.error('[RoutineOS] Database initialization warning:', err);
  }
}

/**
 * Export complete local database to JSON
 */
export async function exportDatabaseToJSON(): Promise<string> {
  const exportData = {
    version: 1,
    exportedAt: new Date().toISOString(),
    routines: await db.routines.toArray(),
    blocks: await db.blocks.toArray(),
    tasks: await db.tasks.toArray(),
    habits: await db.habits.toArray(),
    habitLogs: await db.habitLogs.toArray(),
    subjects: await db.subjects.toArray(),
    topics: await db.topics.toArray(),
    sessions: await db.sessions.toArray(),
    courses: await db.courses.toArray(),
    courseDays: await db.courseDays.toArray(),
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
    if (Array.isArray(data.courses)) { await db.courses.clear(); await db.courses.bulkPut(data.courses); }
    if (Array.isArray(data.courseDays)) { await db.courseDays.clear(); await db.courseDays.bulkPut(data.courseDays); }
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
 * Reset database to default seed data without closing live Dexie connections
 */
export async function resetDatabaseToDefault(): Promise<void> {
  localStorage.removeItem('routineos_health_reset');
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
    db.notes.clear(),
    db.noteFiles.clear(),
    db.goals.clear(),
    db.moods.clear(),
    db.healthLogs.clear(),
    db.expenses.clear(),
    db.events.clear(),
    db.settings.clear(),
  ]);
  await initDatabase();
}

/**
 * Granular section reset utilities so every div/card can reset its own state to zero or fresh defaults
 */
export async function resetHealthScoreSection(): Promise<void> {
  const todayStr = new Date().toISOString().split('T')[0];
  await db.healthLogs.clear();
  await db.healthLogs.put({
    id: `hl-health-${todayStr}`,
    date: todayStr,
    sleepHours: 0,
    sleepQuality: 'fair',
    waterOz: 0,
    exerciseMinutes: 0,
    workoutType: 'None',
    mealsLogged: [],
  });
  await db.sessions.clear();
}

export async function resetTasksSection(): Promise<void> {
  const currentTasks = await db.tasks.toArray();
  if (currentTasks.length === 0) {
    await db.tasks.bulkPut(
      SEED_TASKS.map((t) => ({
        ...t,
        status: 'todo' as const,
        actualMinutes: 0,
        completedAt: undefined,
        subtasks: t.subtasks.map((s) => ({ ...s, completed: false })),
      }))
    );
  } else {
    await db.tasks.bulkPut(
      currentTasks.map((t) => ({
        ...t,
        status: 'todo' as const,
        actualMinutes: 0,
        completedAt: undefined,
        subtasks: t.subtasks.map((s) => ({ ...s, completed: false })),
      }))
    );
  }
}

export async function resetBootcampSection(): Promise<void> {
  const { course, days } = generateBootcampCurriculum();
  const zeroDays = days.map((d) => ({
    ...d,
    completed: false,
    sessions: d.sessions.map((s) => ({ ...s, completed: false })),
  }));
  await db.courses.put({ ...course, currentDay: 1 });
  await db.courseDays.bulkPut(zeroDays);
  for (let i = 1; i <= 40; i++) {
    for (let s = 1; s <= 4; s++) {
      localStorage.removeItem(`bootcamp-day-${i}-s${s}`);
    }
  }
}

export async function resetHabitsSection(): Promise<void> {
  const zeroHabits = SEED_HABITS.map((h) => ({
    ...h,
    streak: 0,
    bestStreak: 0,
  }));
  await db.habits.clear();
  await db.habits.bulkPut(zeroHabits);
  await db.habitLogs.clear();
}

export async function resetRoutineBlocksSection(profileId?: string): Promise<void> {
  if (profileId) {
    const existing = await db.blocks.where('profileId').equals(profileId).primaryKeys();
    await db.blocks.bulkDelete(existing);
    const seedForProfile = SEED_BLOCKS.filter((b) => b.profileId === profileId);
    if (seedForProfile.length > 0) {
      await db.blocks.bulkPut(seedForProfile);
    } else {
      await db.blocks.bulkPut(
        SEED_BLOCKS.filter((b) => b.profileId === 'bootcamp').map((b) => ({
          ...b,
          id: `${profileId}-${b.id}`,
          profileId,
        }))
      );
    }
  } else {
    await db.blocks.clear();
    await db.blocks.bulkPut(SEED_BLOCKS);
  }
}

export async function resetMoodsSection(): Promise<void> {
  await db.moods.clear();
}

export async function resetSubjectsAndTopicsSection(): Promise<void> {
  await db.subjects.clear();
  await db.subjects.bulkPut(SEED_SUBJECTS.map((s) => ({ ...s, progressPercentage: 0 })));
  await db.topics.clear();
  await db.topics.bulkPut(
    SEED_TOPICS.map((t) => ({
      ...t,
      status: 'not_started' as const,
      revisionStage: 0,
      lastRevisedDate: undefined,
    }))
  );
}

export async function resetLecturesSection(): Promise<void> {
  const current = await db.lectures.toArray();
  const base = current.length > 0 ? current : SEED_LECTURES;
  await db.lectures.clear();
  await db.lectures.bulkPut(
    base.map((l) => ({
      ...l,
      watchedPercentage: 0,
      lastPositionSeconds: 0,
    }))
  );
}

export async function resetNotesSection(): Promise<void> {
  await db.notes.clear();
  await db.notes.bulkPut(
    SEED_NOTES.map((n) => ({
      ...n,
      content: n.content.replace(/- \[x\]/gi, '- [ ]'),
    }))
  );
}

export async function resetGoalsSection(): Promise<void> {
  const current = await db.goals.toArray();
  const base = current.length > 0 ? current : SEED_GOALS;
  await db.goals.clear();
  await db.goals.bulkPut(base.map((g) => ({ ...g, progressPercentage: 0 })));
}

export async function resetExpensesSection(): Promise<void> {
  await db.expenses.clear();
}

export async function resetCalendarEventsSection(): Promise<void> {
  await db.events.clear();
  await db.events.bulkPut(SEED_EVENTS);
}

