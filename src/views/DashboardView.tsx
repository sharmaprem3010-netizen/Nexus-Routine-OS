import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  db,
  resetHealthScoreSection,
  resetTasksSection,
  resetHabitsSection,
  resetRoutineBlocksSection,
  resetMoodsSection,
} from '../db';
import { useAppStore } from '../store/useAppStore';
import { useAuth } from '../context/AuthContext';
import { calculateRoutineHealthScore } from '../utils/healthScore';
import { evaluateDeadlineRisk } from '../utils/priorityScorer';
import { AdaptiveRescheduleCard } from '../components/common/AdaptiveRescheduleCard';
import {
  Compass,
  CheckCircle2,
  Circle,
  Clock,
  ArrowRight,
  Flame,
  Zap,
  CalendarClock,
  AlertTriangle,
  Play,
  TrendingUp,
  RotateCcw,
  Plus,
} from 'lucide-react';
import { EnergyLevel, MoodEmoji } from '../types';

export const DashboardView: React.FC = () => {
  const { user } = useAuth();
  const {
    activeProfileId,
    setActiveTab,
    setIsWhatNowOpen,
    setActiveFocusTaskId,
    setIsFocusRunning,
    setIsQuickAddOpen,
  } = useAppStore();

  const [selectedMood, setSelectedMood] = useState<MoodEmoji>('⚡');
  const [selectedEnergy, setSelectedEnergy] = useState<EnergyLevel>('high');
  const [checkedInMessage, setCheckedInMessage] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);
  const [healthResetOverride, setHealthResetOverride] = useState<boolean>(
    () => localStorage.getItem('routineos_health_reset') === 'true'
  );

  const triggerResetToast = (sectionName: string) => {
    setResetFeedback(sectionName);
    setTimeout(() => {
      setResetFeedback((prev) => (prev === sectionName ? null : prev));
    }, 1800);
  };

  const routines = useLiveQuery(() => db.routines.toArray(), []) || [];
  const currentRoutine = routines.find((r) => r.id === activeProfileId) || routines[0];
  const tasks = useLiveQuery(() => db.tasks.toArray(), []) || [];
  const blocks = useLiveQuery(
    async () =>
      activeProfileId
        ? db.blocks.where('profileId').equals(activeProfileId).toArray()
        : [],
    [activeProfileId]
  ) || [];
  const habits = useLiveQuery(() => db.habits.toArray(), []) || [];
  const habitLogs = useLiveQuery(() => db.habitLogs.toArray(), []) || [];
  const healthLogs = useLiveQuery(() => db.healthLogs.toArray(), []) || [];

  const sortedBlocks = [...blocks].sort((a, b) => a.startTime.localeCompare(b.startTime));

  const todayStr = new Date().toISOString().split('T')[0];
  const validHabitIds = new Set(habits.map((h) => h.id));
  const todayHabitLogs = habitLogs.filter(
    (h) => h.date === todayStr && validHabitIds.has(h.habitId)
  );

  const completedTasks = tasks.filter((t) => t.status === 'done').length;
  const pendingTasks = tasks.filter((t) => t.status !== 'done');
  const completedHabitsCount = todayHabitLogs.filter((h) => h.completed).length;
  const bestStreakMax = habits.reduce((max, h) => Math.max(max, h.bestStreak ?? h.streak ?? 0), 0);

  const todayHealth = healthLogs.find((h) => h.date === todayStr);

  const healthData = healthResetOverride
    ? calculateRoutineHealthScore({
        sleepHours: 0,
        tasksCompletedToday: 0,
        tasksTotalToday: tasks.length,
        studyMinutesToday: 0,
        exerciseMinutesToday: 0,
        waterOzToday: 0,
        habitsCompletedToday: 0,
        habitsTotalToday: habits.length,
        routineAdherenceRate: 0,
      })
    : calculateRoutineHealthScore({
        sleepHours: todayHealth ? todayHealth.sleepHours : 0,
        tasksCompletedToday: completedTasks,
        tasksTotalToday: tasks.length,
        studyMinutesToday: completedTasks * 30,
        exerciseMinutesToday: todayHealth ? todayHealth.exerciseMinutes : 0,
        waterOzToday: todayHealth ? todayHealth.waterOz : 0,
        habitsCompletedToday: completedHabitsCount,
        habitsTotalToday: habits.length,
        routineAdherenceRate:
          completedTasks === 0 && completedHabitsCount === 0
            ? 0
            : Math.min(1, (completedTasks + completedHabitsCount) / Math.max(1, tasks.length + habits.length)),
      });

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = user?.displayName?.split(' ')[0];

  // Toggle habit
  const toggleHabit = async (habitId: string) => {
    if (healthResetOverride) {
      localStorage.removeItem('routineos_health_reset');
      setHealthResetOverride(false);
    }
    const existingLog = todayHabitLogs.find((l) => l.habitId === habitId);
    if (existingLog) {
      await db.habitLogs.update(existingLog.id, { completed: !existingLog.completed });
    } else {
      await db.habitLogs.add({
        id: `hl-${habitId}-${todayStr}`,
        habitId,
        date: todayStr,
        completed: true,
      });
    }
  };

  // Toggle task
  const toggleTask = async (taskId: string, currentStatus: string) => {
    if (healthResetOverride) {
      localStorage.removeItem('routineos_health_reset');
      setHealthResetOverride(false);
    }
    await db.tasks.update(taskId, {
      status: currentStatus === 'done' ? 'todo' : 'done',
      completedAt: currentStatus === 'done' ? undefined : new Date().toISOString(),
    });
  };

  // Fast launch focus on task
  const startTaskFocus = (taskId: string) => {
    setActiveFocusTaskId(taskId);
    setIsFocusRunning(true);
    db.tasks.update(taskId, { status: 'doing' });
    setActiveTab('focus');
  };

  // Submit quick energy & mood checkin
  const handleMoodCheckin = async () => {
    await db.moods.add({
      id: `m-${Date.now()}`,
      date: todayStr,
      timeSlot:
        new Date().getHours() < 12
          ? 'morning'
          : new Date().getHours() < 17
          ? 'afternoon'
          : 'evening',
      energy: selectedEnergy,
      mood: selectedMood,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    setCheckedInMessage(true);
    setTimeout(() => setCheckedInMessage(false), 2500);
  };

  // Section Reset Handlers
  const handleResetAllBanner = async () => {
    localStorage.setItem('routineos_health_reset', 'true');
    setHealthResetOverride(true);
    await Promise.all([
      resetHealthScoreSection(),
      resetTasksSection(),
      resetHabitsSection(),
      resetMoodsSection(),
    ]);
    window.dispatchEvent(new Event('routineos-health-reset'));
    triggerResetToast('hero');
  };

  const handleResetHealthScore = async () => {
    localStorage.setItem('routineos_health_reset', 'true');
    setHealthResetOverride(true);
    await resetHealthScoreSection();
    window.dispatchEvent(new Event('routineos-health-reset'));
    triggerResetToast('health');
  };

  const handleResetTasks = async () => {
    await resetTasksSection();
    triggerResetToast('tasks');
  };

  const handleResetHabits = async () => {
    await resetHabitsSection();
    triggerResetToast('habits');
  };

  const handleResetTimeline = async () => {
    await resetRoutineBlocksSection(activeProfileId);
    triggerResetToast('timeline');
  };

  const handleResetMood = async () => {
    await resetMoodsSection();
    setSelectedEnergy('normal');
    setSelectedMood('😐');
    setCheckedInMessage(false);
    triggerResetToast('mood');
  };

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto pb-8 w-full min-w-0">
      {/* Adaptive Reschedule Alert if triggered */}
      <AdaptiveRescheduleCard />

      {/* Hero Welcome & "What should I do now?" Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-50 via-white to-emerald-50 dark:from-slate-900 dark:via-[#131c33] dark:to-[#0d2822] border border-slate-200 dark:border-white/[0.08] p-4 sm:p-6 lg:p-8 shadow-sm dark:shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
          <div className="space-y-1.5 sm:space-y-2 min-w-0">
            <div className="flex items-center gap-2 text-[11px] sm:text-xs text-emerald-700 dark:text-emerald-400 font-semibold tracking-wide">
              <span className="truncate">
                Private Workspace · {currentRoutine ? currentRoutine.name : 'No Routine Yet'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-snug">
              {greeting}
              {firstName ? `, ${firstName}` : ''}.
            </h1>
            <p className="text-xs lg:text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              {sortedBlocks.length > 0 || tasks.length > 0
                ? `You have ${sortedBlocks.length} scheduled routine ${sortedBlocks.length === 1 ? 'block' : 'blocks'}, ${pendingTasks.length} pending ${pendingTasks.length === 1 ? 'task' : 'tasks'}, and ${habits.length} daily ${habits.length === 1 ? 'habit' : 'habits'} in your personal space.`
                : 'Your private space is ready. Build your own daily routine blocks, add your tasks, and track the habits that matter to you.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => setActiveTab('routine')}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-lg shadow-indigo-600/30 active:scale-95 transition whitespace-nowrap"
            >
              <CalendarClock className="w-4 h-4 text-indigo-100 shrink-0" />
              <span>{sortedBlocks.length > 0 ? 'Edit My Routine' : 'Set Up My Routine'}</span>
            </button>
            <button
              onClick={() => setIsWhatNowOpen(true)}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-200 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 rounded-xl transition whitespace-nowrap"
            >
              <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>What Now?</span>
            </button>
            <button
              onClick={handleResetAllBanner}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-900/90 hover:bg-rose-950/60 border border-slate-700/80 hover:border-rose-500/40 rounded-xl transition whitespace-nowrap"
              title="Reset today's progress metrics to zero"
            >
              <RotateCcw className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>{resetFeedback === 'hero' ? 'Reset Done!' : 'Reset Today'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI & Core Metrics Grid (2x2 on Mobile, 4x1 on Desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Metric 1: Routine Health Score */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-slate-900/80 border border-white/[0.06] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-slate-400 flex items-center gap-1.5 whitespace-nowrap">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Health Score</span>
            </span>
            <button
              onClick={handleResetHealthScore}
              className="flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-medium text-slate-400 hover:text-rose-300 bg-slate-800/70 hover:bg-rose-950/50 border border-slate-700/60 hover:border-rose-500/30 transition shrink-0"
              title="Reset Health Score"
            >
              <RotateCcw className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
              <span>{resetFeedback === 'health' ? 'Reset!' : 'Reset'}</span>
            </button>
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-xl sm:text-2xl font-black font-mono text-emerald-400 tabular-nums">
              {healthData.score}
            </span>
            <span className="text-xs text-slate-400 font-mono">/100</span>
          </div>
          <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-emerald-400 h-full rounded-full transition-all duration-300"
              style={{ width: `${healthData.score}%` }}
            />
          </div>
        </div>

        {/* Metric 2: Today's Tasks */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-slate-900/80 border border-white/[0.06] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-slate-400 flex items-center gap-1.5 whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span>Tasks Done</span>
            </span>
            <button
              onClick={handleResetTasks}
              className="flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-medium text-slate-400 hover:text-rose-300 bg-slate-800/70 hover:bg-rose-950/50 border border-slate-700/60 hover:border-rose-500/30 transition shrink-0"
              title="Reset Tasks Completed"
            >
              <RotateCcw className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
              <span>{resetFeedback === 'tasks' ? 'Reset!' : 'Reset'}</span>
            </button>
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-xl sm:text-2xl font-black font-mono text-slate-100 tabular-nums">
              {completedTasks}
              <span className="text-xs text-slate-400 font-normal"> / {tasks.length}</span>
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {pendingTasks.length} pending
          </p>
        </div>

        {/* Metric 3: Routine Blocks */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-slate-900/80 border border-white/[0.06] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-slate-400 flex items-center gap-1.5 whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Routine Blocks</span>
            </span>
            <button
              onClick={() => setActiveTab('routine')}
              className="px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-medium text-indigo-300 bg-indigo-950/60 hover:bg-indigo-900/70 border border-indigo-500/30 transition shrink-0"
            >
              Edit
            </button>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-black font-mono text-amber-300 tabular-nums">
              {sortedBlocks.length}
            </span>
            <span className="text-[11px] text-slate-400">
              {sortedBlocks.length === 1 ? 'block' : 'blocks'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {routines.length} {routines.length === 1 ? 'routine profile' : 'routine profiles'}
          </p>
        </div>

        {/* Metric 4: Habit Consistency */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-slate-900/80 border border-white/[0.06] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-slate-400 flex items-center gap-1.5 whitespace-nowrap">
              <Flame className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>Habit Streaks</span>
            </span>
            <button
              onClick={handleResetHabits}
              className="flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-medium text-slate-400 hover:text-rose-300 bg-slate-800/70 hover:bg-rose-950/50 border border-slate-700/60 hover:border-rose-500/30 transition shrink-0"
              title="Reset Habit Streaks"
            >
              <RotateCcw className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
              <span>{resetFeedback === 'habits' ? 'Reset!' : 'Reset'}</span>
            </button>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-black font-mono text-rose-400 tabular-nums">
              {bestStreakMax}
            </span>
            <span className="text-[11px] text-slate-400">days best</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {completedHabitsCount} of {habits.length} logged today
          </p>
        </div>
      </div>

      {/* Main Content 2-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Left Column (2 Cols): Routine Timeline & Top Priority Tasks */}
        <div className="lg:col-span-2 space-y-4 sm:space-y-6 min-w-0">
          {/* Today's Schedule Overview */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
                <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
                <h3 className="text-sm font-bold text-slate-100 truncate">
                  Today's Routine Timeline {currentRoutine ? `(${currentRoutine.name})` : ''}
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {sortedBlocks.length > 0 && (
                  <button
                    onClick={handleResetTimeline}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-slate-400 hover:text-rose-300 bg-slate-900 hover:bg-rose-950/50 border border-slate-800 hover:border-rose-500/30 transition whitespace-nowrap"
                    title="Clear all blocks in this routine"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{resetFeedback === 'timeline' ? 'Cleared!' : 'Clear'}</span>
                  </button>
                )}
                <button
                  onClick={() => setActiveTab('routine')}
                  className="text-xs font-medium text-indigo-400 hover:text-indigo-300 flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Full Timeline</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {sortedBlocks.length === 0 ? (
                <div className="p-6 rounded-xl bg-slate-900/50 border border-dashed border-slate-800 text-center space-y-2.5">
                  <p className="text-xs text-slate-400">
                    No time blocks in your personal routine yet.
                  </p>
                  <button
                    onClick={() => setActiveTab('routine')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Your First Routine Block</span>
                  </button>
                </div>
              ) : (
                sortedBlocks.slice(0, 5).map((block) => (
                  <div
                    key={block.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 hover:border-slate-700 transition min-w-0"
                  >
                    <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0">
                      <span className="text-[11px] sm:text-xs font-mono font-semibold text-slate-400 bg-slate-950 px-2 py-1 rounded border border-slate-800 shrink-0 whitespace-nowrap">
                        {block.startTime} – {block.endTime}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className="text-xs font-semibold text-slate-200 block break-words">
                          {block.title}
                        </span>
                        <span className="text-[11px] text-slate-500 capitalize">{block.type}</span>
                      </div>
                    </div>

                    <span
                      className={`self-start sm:self-center shrink-0 text-[10px] uppercase font-mono px-2 py-0.5 rounded ${
                        block.priority === 'high'
                          ? 'bg-rose-950/60 text-rose-300 border border-rose-800/40'
                          : block.priority === 'medium'
                          ? 'bg-amber-950/60 text-amber-300 border border-amber-800/40'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {block.priority}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Top Priority Tasks with Deadline Risk Badges */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <h3 className="text-sm font-bold text-slate-100 truncate">
                  Top Priority Tasks &amp; Deadlines
                </h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {tasks.length > 0 && (
                  <button
                    onClick={handleResetTasks}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-slate-400 hover:text-rose-300 bg-slate-900 hover:bg-rose-950/50 border border-slate-800 hover:border-rose-500/30 transition whitespace-nowrap"
                    title="Reset Priority Tasks"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{resetFeedback === 'tasks' ? 'Reset!' : 'Reset'}</span>
                  </button>
                )}
                <button
                  onClick={() => setActiveTab('tasks')}
                  className="text-xs font-medium text-indigo-400 hover:text-indigo-300 flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Kanban Board</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {pendingTasks.length === 0 ? (
                <div className="p-6 rounded-xl bg-slate-900/50 border border-dashed border-slate-800 text-center space-y-2.5">
                  <p className="text-xs text-slate-400">
                    No pending tasks yet. Add what you want to focus on today.
                  </p>
                  <button
                    onClick={() => setIsQuickAddOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Task</span>
                  </button>
                </div>
              ) : (
                pendingTasks.slice(0, 4).map((task) => {
                  const risk = evaluateDeadlineRisk(task);
                  return (
                    <div
                      key={task.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 hover:border-indigo-500/30 transition group min-w-0"
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <button
                          onClick={() => toggleTask(task.id, task.status)}
                          className="mt-0.5 text-slate-500 hover:text-emerald-400 transition shrink-0"
                        >
                          {task.status === 'done' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Circle className="w-4 h-4" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-semibold text-slate-200 block break-words group-hover:text-indigo-300 transition">
                            {task.title}
                          </span>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-[11px] text-slate-400">
                            <span>{task.category}</span>
                            <span>·</span>
                            <span className="font-mono">{task.estimatedMinutes}m estimate</span>
                            {risk.isRisky && (
                              <>
                                <span>·</span>
                                <span className="flex items-center gap-1 text-rose-400 font-semibold font-mono">
                                  <AlertTriangle className="w-3 h-3" />
                                  {risk.riskLevel === 'critical' ? 'Urgent Deadline' : 'Tight Buffer'}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <button
                          onClick={() => startTaskFocus(task.id)}
                          className="flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-indigo-300 bg-indigo-950/70 hover:bg-indigo-900 border border-indigo-500/30 rounded-lg transition whitespace-nowrap"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>Focus</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Column (1 Col): Habits Checklist & Energy Check-in */}
        <div className="space-y-6">
          {/* Energy & Mood Quick Check-in */}
          <div className="p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-slate-100">Energy &amp; Mood Check-In</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleResetMood}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-slate-400 hover:text-rose-300 bg-slate-900 hover:bg-rose-950/50 border border-slate-800 hover:border-rose-500/30 transition"
                  title="Reset Energy & Mood"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{resetFeedback === 'mood' ? 'Reset!' : 'Reset'}</span>
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="text-xs text-slate-400 block mb-1.5">Energy Level</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['low', 'normal', 'high'] as EnergyLevel[]).map((level) => (
                    <button
                      key={level}
                      onClick={() => setSelectedEnergy(level)}
                      className={`py-1.5 text-xs font-semibold rounded-lg capitalize transition border ${
                        selectedEnergy === level
                          ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {level === 'low' ? '😴 Low' : level === 'normal' ? '😐 Normal' : '⚡ High'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-400 block mb-1.5">Current Mood State</label>
                <div className="flex items-center justify-between gap-1 bg-slate-900 p-1.5 rounded-xl border border-slate-800">
                  {(['⚡', '🔥', '🧠', '🎯', '🧘', '😐', '😴'] as MoodEmoji[]).map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => setSelectedMood(emoji)}
                      className={`w-8 h-8 rounded-lg text-sm flex items-center justify-center transition ${
                        selectedMood === emoji
                          ? 'bg-indigo-600 text-white scale-110 shadow-sm'
                          : 'text-slate-400 hover:bg-slate-800'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={handleMoodCheckin}
                className="w-full py-2 text-xs font-semibold text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-lg transition"
              >
                {checkedInMessage ? '✓ Logged to Analytics!' : 'Log Check-in'}
              </button>
            </div>
          </div>

          {/* Today's Habit Checklist */}
          <div className="p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-rose-400" />
                <h3 className="text-sm font-bold text-slate-100">Daily Habit Checklist</h3>
              </div>
              <div className="flex items-center gap-2">
                {habits.length > 0 && (
                  <button
                    onClick={handleResetHabits}
                    className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-slate-400 hover:text-rose-300 bg-slate-900 hover:bg-rose-950/50 border border-slate-800 hover:border-rose-500/30 transition"
                    title="Reset Habit Checklist"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{resetFeedback === 'habits' ? 'Reset!' : 'Reset'}</span>
                  </button>
                )}
                <button
                  onClick={() => setActiveTab('habits')}
                  className="text-xs text-indigo-400 hover:text-indigo-300"
                >
                  Manage
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              {habits.length === 0 ? (
                <div className="p-5 rounded-xl bg-slate-900/50 border border-dashed border-slate-800 text-center space-y-2">
                  <p className="text-xs text-slate-400">No habits created yet.</p>
                  <button
                    onClick={() => setActiveTab('habits')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white text-xs font-semibold transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Habit</span>
                  </button>
                </div>
              ) : (
                habits.map((habit) => {
                  const log = todayHabitLogs.find((l) => l.habitId === habit.id);
                  const isDone = !!log?.completed;
                  return (
                    <div
                      key={habit.id}
                      onClick={() => toggleHabit(habit.id)}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 hover:border-slate-700 cursor-pointer transition select-none"
                    >
                      <div className="flex items-center gap-2.5">
                        <button className="text-slate-500 hover:text-emerald-400">
                          {isDone ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Circle className="w-4 h-4" />
                          )}
                        </button>
                        <div>
                          <span
                            className={`text-xs font-medium ${
                              isDone ? 'line-through text-slate-500' : 'text-slate-200'
                            }`}
                          >
                            {habit.name}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] font-mono text-rose-400">
                        <Flame className="w-3 h-3 fill-current" />
                        <span>{habit.streak}d</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
