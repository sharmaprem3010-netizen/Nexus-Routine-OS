export type Priority = 'high' | 'medium' | 'low';
export type TaskStatus = 'todo' | 'doing' | 'done';
export type Category = 'Study' | 'Work' | 'Health' | 'Personal' | 'Freelance' | string;
export type EnergyLevel = 'low' | 'normal' | 'high';
export type MoodEmoji = '😴' | '😐' | '⚡' | '🔥' | '🧠' | '🧘' | '🎯';

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  title: string;
  notes?: string;
  priority: Priority;
  status: TaskStatus;
  deadline?: string; // ISO date string
  estimatedMinutes: number;
  actualMinutes?: number;
  category: Category;
  subtasks: Subtask[];
  linkedSubjectId?: string;
  linkedGoalId?: string;
  linkedCourseDayId?: string;
  priorityScore?: number; // auto-computed score
  createdAt: string;
  completedAt?: string;
}

export type BlockType = 
  | 'wake-up'
  | 'study'
  | 'college/work'
  | 'exercise'
  | 'meals'
  | 'entertainment'
  | 'sleep'
  | 'buffer';

export interface RoutineBlock {
  id: string;
  profileId: string; // 'bootcamp' | 'college' | 'exam' | 'work' | 'vacation' | custom
  title: string;
  type: BlockType;
  startTime: string; // "07:00" (24h)
  endTime: string;   // "08:30" (24h)
  daysOfWeek: number[]; // 0=Sun, 1=Mon, ..., 6=Sat
  priority: Priority;
  color?: string;
  isFlexible: boolean; // can adaptive rescheduling shorten/move this?
  linkedTaskId?: string;
}

export interface RoutineProfile {
  id: string;
  name: string;
  description: string;
  isDefault?: boolean;
  color: string;
}

export interface Habit {
  id: string;
  name: string;
  category: 'Coding' | 'Reading' | 'Exercise' | 'Sleep' | 'Water' | 'Meditation' | string;
  type: 'boolean' | 'count';
  targetCount?: number;
  unit?: string;
  streak: number;
  bestStreak: number;
  createdAt: string;
  archived?: boolean;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  completed: boolean;
  count?: number;
}

export interface Subject {
  id: string;
  name: string;
  color: string;
  examDate?: string;
  topicsCount?: number;
  progressPercentage?: number;
}

export interface FlashcardItem {
  id: string;
  question: string;
  answer: string;
  codeSnippet?: string;
  hint?: string;
}

export interface Topic {
  id: string;
  subjectId: string;
  title: string;
  status: 'not_started' | 'in_progress' | 'mastered';
  lastRevisedDate?: string;
  nextRevisionDate?: string;
  revisionStage?: number; // 0=none, 1=day1, 2=day3, 3=day7, 4=day14, 5=day30
  easeFactor?: number; // SM-2 ease factor (default 2.5)
  repetitions?: number; // SM-2 consecutive successful recalls
  intervalDays?: number; // SM-2 computed interval in days
  lastQuality?: number; // Last recall quality rating (0-5)
  flashcards?: FlashcardItem[];
}

export interface StudySession {
  id: string;
  subjectId?: string;
  topicId?: string;
  durationMinutes: number;
  date: string; // YYYY-MM-DD
  notes?: string;
  pomodorosCompleted?: number;
}

// 40-Day Bootcamp Course Structure (From index.html reference)
export interface BootcampSession {
  id: string; // e.g., "d1-s1"
  code: 's1' | 's2' | 's3' | 's4';
  title: string;
  topic: string;
  durationMin: number;
  completed: boolean;
  notes?: string;
}

export interface CourseDay {
  id: string; // "day-1" ... "day-40"
  dayNumber: number; // 1..40
  date: string; // "Oct 23"
  phaseId: number; // 1..5
  phaseName: string;
  title: string;
  sessions: BootcampSession[];
  completed: boolean;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  totalDays: number;
  currentDay: number;
  phases: { id: number; name: string; dayRange: string; color: string }[];
}

export interface Lecture {
  id: string;
  title: string;
  youtubeUrl: string;
  youtubeId?: string;
  thumbnailUrl: string;
  duration: string; // "42:15"
  channelTitle: string;
  channelAvatarUrl?: string;
  tags: string[];
  watchedPercentage: number;
  lastPositionSeconds?: number;
  linkedSubjectId?: string;
  linkedTaskId?: string;
  notes?: string;
  createdAt: string;
}

export type NoteScope = 'semester' | 'other';

export interface Note {
  id: string;
  title: string;
  content: string; // Markdown
  coverColor?: string;
  type: 'standard' | 'mindmap';
  noteScope?: NoteScope; // 'semester' for college sem/year subjects, 'other' for non-semester subjects
  academicYear?: string; // e.g. 'Year 1', 'Year 2', 'Year 3', 'Year 4', or custom
  semester?: string; // e.g. 'Sem 1' .. 'Sem 8'
  subjectName?: string; // Subject name for both semester subjects and non-semester subjects
  mindmapData?: {
    nodes: { id: string; label: string; parentId?: string; color?: string }[];
  };
  tags: string[];
  pinned: boolean;
  archived: boolean;
  linkedSubjectId?: string;
  linkedLectureId?: string;
  linkedTaskId?: string;
  linkedGoalId?: string;
  updatedAt: string;
  createdAt: string;
}

export type NoteFileCategory = 'pdf' | 'image' | 'document' | 'other';

export interface NoteAttachment {
  id: string;
  noteId?: string; // Optional link to a specific Note; omitted for standalone subject PDFs/files
  name: string;
  mimeType: string;
  size: number; // Bytes
  category: NoteFileCategory;
  blob: Blob; // Stored natively in browser IndexedDB
  noteScope: NoteScope;
  academicYear?: string;
  semester?: string;
  subjectName?: string;
  tags?: string[];
  createdAt: string;
}

export interface Goal {
  id: string;
  title: string;
  description?: string;
  targetDate: string;
  category: Category;
  level: 'long_term' | 'monthly' | 'weekly';
  parentGoalId?: string;
  progressPercentage: number;
  linkedTaskIds?: string[];
  linkedHabitIds?: string[];
}

export interface MoodLog {
  id: string;
  date: string; // YYYY-MM-DD
  timeSlot: 'morning' | 'afternoon' | 'evening';
  energy: EnergyLevel;
  mood: MoodEmoji;
  note?: string;
  timestamp: string;
}

export interface HealthLog {
  id: string;
  date: string; // YYYY-MM-DD
  sleepHours: number;
  sleepQuality: 'poor' | 'fair' | 'good' | 'optimal';
  waterOz: number;
  exerciseMinutes: number;
  workoutType?: string;
  mealsLogged?: string[];
}

export interface Expense {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  amount: number;
  category: 'Food' | 'Study' | 'Tech' | 'Health' | 'Travel' | 'Other';
}

export interface CalendarEvent {
  id: string;
  title: string;
  startDate: string; // ISO
  endDate: string;   // ISO
  category: 'routine' | 'exam' | 'deadline' | 'personal';
  color?: string;
  isAllDay?: boolean;
}

export interface RescheduleProposal {
  id: string;
  missedBlockTitle: string;
  missedTime: string;
  explanation: string;
  originalBlockId: string;
  suggestedStartTime: string;
  suggestedEndTime: string;
  affectedBlocks?: { blockId: string; newStartTime: string; newEndTime: string; action: 'shrink' | 'shift' }[];
  status: 'pending' | 'accepted' | 'dismissed';
}

export interface AppSettings {
  id: string;
  theme: 'dark' | 'light';
  passcodeHash?: string;
  passcodeEnabled: boolean;
  pomodoroWorkMinutes: number;
  pomodoroBreakMinutes: number;
  wakeTime: string;
  sleepTime: string;
  aiProvider: 'gemini' | 'custom';
  ambientSound: 'none' | 'rain' | 'whitenoise' | 'lofi' | 'forest';
}
