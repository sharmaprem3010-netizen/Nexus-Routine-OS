import React, { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  db,
  resetTasksSection,
  resetHabitsSection,
  resetHealthScoreSection,
} from '../db';
import { useAppStore } from '../store/useAppStore';
import {
  BarChart3,
  Sparkles,
  Bot,
  RotateCcw,
  Download,
  Clock,
  CheckSquare,
  Moon,
  Flame,
  AlertCircle,
  Play,
} from 'lucide-react';

interface DayBucket {
  isoDate: string;
  label: string;
  isToday: boolean;
  studyHours: number;
  sessionsCount: number;
  habitRate: number;
  sleepHours: number;
}

export const AnalyticsView: React.FC = () => {
  const { setActiveTab } = useAppStore();
  const tasks = useLiveQuery(() => db.tasks.toArray(), []) || [];
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) || [];
  const habits = useLiveQuery(() => db.habits.toArray(), []) || [];
  const habitLogs = useLiveQuery(() => db.habitLogs.toArray(), []) || [];
  const healthLogs = useLiveQuery(() => db.healthLogs.toArray(), []) || [];
  const moods = useLiveQuery(() => db.moods.toArray(), []) || [];

  const [aiWeeklyReview, setAiWeeklyReview] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isGeneratingReview, setIsGeneratingReview] = useState(false);
  const [activeChartMetric, setActiveChartMetric] = useState<'study' | 'habits' | 'sleep'>('study');
  const [isScoreReset, setIsScoreReset] = useState(
    () => localStorage.getItem('routineos_health_reset') === 'true'
  );

  useEffect(() => {
    const syncReset = () =>
      setIsScoreReset(localStorage.getItem('routineos_health_reset') === 'true');
    window.addEventListener('routineos-health-reset', syncReset);
    return () => window.removeEventListener('routineos-health-reset', syncReset);
  }, []);

  // Build real 7-day rolling calendar buckets from IndexedDB records
  const last7Days = useMemo<DayBucket[]>(() => {
    const today = new Date();
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const activeHabitIds = new Set(habits.map((h) => h.id));
    const totalHabits = Math.max(1, habits.length);

    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (6 - idx));
      const isoDate = d.toISOString().split('T')[0];
      const isToday = idx === 6;

      const daySessions = sessions.filter((s) => s.date === isoDate);
      const sessionMins = daySessions.reduce((sum, s) => sum + (s.durationMinutes || 0), 0);

      // Include completed task actualMinutes logged on that date when no dedicated session exists
      const taskMinsOnDate = tasks
        .filter((t) => t.completedAt && t.completedAt.startsWith(isoDate))
        .reduce((sum, t) => sum + (t.actualMinutes || 0), 0);

      const totalDayMins = Math.max(sessionMins, taskMinsOnDate);
      const studyHours = Number((totalDayMins / 60).toFixed(1));

      const completedHabitsOnDay = habitLogs.filter(
        (l) => l.date === isoDate && l.completed && activeHabitIds.has(l.habitId)
      ).length;
      const habitRate =
        habits.length > 0 ? Math.min(100, Math.round((completedHabitsOnDay / totalHabits) * 100)) : 0;

      const dayHealth = healthLogs.find((h) => h.date === isoDate);
      const sleepHours = dayHealth ? Number(dayHealth.sleepHours.toFixed(1)) : 0;

      return {
        isoDate,
        label: isToday ? 'Today' : dayNames[d.getDay()],
        isToday,
        studyHours,
        sessionsCount: daySessions.length,
        habitRate,
        sleepHours,
      };
    });
  }, [sessions, tasks, habits, habitLogs, healthLogs]);

  // Task completion breakdown by category (live from db.tasks)
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { total: number; done: number; estMins: number }>();
    tasks.forEach((t) => {
      const key = t.category || 'General';
      const entry = map.get(key) || { total: 0, done: 0, estMins: 0 };
      entry.total += 1;
      if (t.status === 'done') entry.done += 1;
      entry.estMins += t.estimatedMinutes || 0;
      map.set(key, entry);
    });
    return Array.from(map.entries())
      .map(([category, stats]) => ({
        category,
        ...stats,
        rate: stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [tasks]);

  const completedTasks = tasks.filter((t) => t.status === 'done').length;
  const taskCompletionRate =
    tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;

  const total7DayStudyHours = last7Days.reduce((sum, d) => sum + d.studyHours, 0);
  const totalSessionMinutesAll = sessions.reduce((sum, s) => sum + (s.durationMinutes || 0), 0);
  const totalFocusHours = Math.max(total7DayStudyHours, totalSessionMinutesAll / 60).toFixed(1);

  const nonZeroSleepLogs = healthLogs.filter((h) => h.sleepHours > 0);
  const avgSleepHours =
    nonZeroSleepLogs.length > 0
      ? (
          nonZeroSleepLogs.reduce((sum, h) => sum + h.sleepHours, 0) / nonZeroSleepLogs.length
        ).toFixed(1)
      : '0.0';

  const activeHabitIds = new Set(habits.map((h) => h.id));
  const last7IsoSet = new Set(last7Days.map((d) => d.isoDate));
  const completedHabitLogs7d = habitLogs.filter(
    (l) => l.completed && activeHabitIds.has(l.habitId) && last7IsoSet.has(l.date)
  ).length;
  const maxPossibleHabitLogs = Math.max(1, habits.length * 7);
  const habitConsistency =
    habits.length > 0
      ? Math.min(100, Math.round((completedHabitLogs7d / maxPossibleHabitLogs) * 100))
      : 0;

  const handleResetAllAnalytics = async () => {
    localStorage.setItem('routineos_health_reset', 'true');
    setIsScoreReset(true);
    await Promise.all([
      resetHealthScoreSection(),
      resetTasksSection(),
      resetHabitsSection(),
    ]);
    window.dispatchEvent(new Event('routineos-health-reset'));
  };

  // Weekly Review generation via server-side Gemini API
  const handleGenerateWeeklyReview = async () => {
    setIsGeneratingReview(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'weekly',
          stats: {
            taskCompletionRate: `${taskCompletionRate}%`,
            completedTasks,
            totalTasks: tasks.length,
            totalFocusHours: `${totalFocusHours}h`,
            sessionsLogged: sessions.length,
            avgSleepHours: `${avgSleepHours}h`,
            habitConsistency: `${habitConsistency}%`,
            activeHabits: habits.length,
            moodEntries: moods.length,
            last7Days: last7Days.map((d) => ({
              day: d.label,
              studyHours: d.studyHours,
              sleepHours: d.sleepHours,
              habitRate: `${d.habitRate}%`,
            })),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate AI weekly review.');
      }
      setAiWeeklyReview(data.briefing || 'No review content returned.');
    } catch (err: any) {
      setAiError(err?.message || 'Failed to reach AI review service.');
    } finally {
      setIsGeneratingReview(false);
    }
  };

  const handleDownloadReport = () => {
    const todayStr = new Date().toISOString().split('T')[0];
    const dailyTable = last7Days
      .map((d) => `| ${d.isoDate} (${d.label}) | ${d.studyHours}h | ${d.habitRate}% | ${d.sleepHours}h |`)
      .join('\n');

    const md = `# Personal Routine OS — Weekly Productivity Report (${todayStr})

## Key Performance Indicators
- **Study Focus Logged:** ${totalFocusHours}h (${sessions.length} sprint sessions)
- **Task Completion Rate:** ${taskCompletionRate}% (${completedTasks} of ${tasks.length} tasks)
- **Average Sleep Duration:** ${avgSleepHours}h
- **7-Day Habit Consistency:** ${habitConsistency}% (${completedHabitLogs7d} check-ins)

## 7-Day Daily Breakdown
| Date | Focus Hours | Habit Completion | Sleep |
| --- | --- | --- | --- |
${dailyTable}

${aiWeeklyReview ? `## AI Synthesis & Recommendations\n${aiWeeklyReview}\n` : ''}
`;
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `routine-os-weekly-report-${todayStr}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const hasAnyStudyData = last7Days.some((d) => d.studyHours > 0);
  const maxStudyScale = Math.max(4, ...last7Days.map((d) => d.studyHours));
  const maxSleepScale = Math.max(9, ...last7Days.map((d) => d.sleepHours));

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/[0.07] shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-600/20 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/30">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Productivity Analytics & Reports
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live 7-day study logs, task completion rates, sleep, habit consistency, and AI review
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleResetAllAnalytics}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/30 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/60 transition"
            title="Reset all analytics metrics to 0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <button
            onClick={handleDownloadReport}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg transition"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Export Report (.md)</span>
          </button>

          <button
            onClick={handleGenerateWeeklyReview}
            disabled={isGeneratingReview}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-lg shadow-sm transition"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>{isGeneratingReview ? 'Writing Review...' : 'Generate AI Review'}</span>
          </button>
        </div>
      </div>

      {/* AI Error Banner */}
      {aiError && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/40 flex items-center justify-between gap-3 text-xs text-rose-800 dark:text-rose-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>{aiError}</span>
          </div>
          <button
            onClick={() => setAiError(null)}
            className="text-xs font-semibold text-rose-700 dark:text-rose-300 hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* AI Written Weekly Review Display */}
      {aiWeeklyReview && (
        <div className="p-6 rounded-2xl bg-gradient-to-r from-indigo-50 via-white to-emerald-50 dark:from-slate-900 dark:via-indigo-950/40 dark:to-slate-900 border border-indigo-200 dark:border-indigo-500/40 shadow-md space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              AI Weekly Productivity Review
            </span>
            <button
              onClick={() => setAiWeeklyReview(null)}
              className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            >
              Close
            </button>
          </div>
          <div className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap font-sans">
            {aiWeeklyReview}
          </div>
        </div>
      )}

      {/* 4 Live Analytics KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/[0.07] shadow-sm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Focus Logged</span>
            </span>
            <button
              onClick={async () => {
                localStorage.setItem('routineos_health_reset', 'true');
                setIsScoreReset(true);
                await resetHealthScoreSection();
              }}
              className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Reset</span>
            </button>
          </div>
          <div className="text-2xl font-black font-mono text-indigo-600 dark:text-indigo-400 tabular-nums">
            {totalFocusHours}h
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
            {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'} · Past 7 days
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/[0.07] shadow-sm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Task Completion</span>
            </span>
            <button
              onClick={() => resetTasksSection()}
              className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Reset</span>
            </button>
          </div>
          <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
            {taskCompletionRate}%
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
            {completedTasks} of {tasks.length} tasks done
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/[0.07] shadow-sm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Moon className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Average Sleep</span>
            </span>
            <button
              onClick={() => resetHealthScoreSection()}
              className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Reset</span>
            </button>
          </div>
          <div className="text-2xl font-black font-mono text-sky-600 dark:text-sky-400 tabular-nums">
            {avgSleepHours}h
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
            {nonZeroSleepLogs.length} night(s) logged
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/[0.07] shadow-sm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span>Habit Consistency</span>
            </span>
            <button
              onClick={() => resetHabitsSection()}
              className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Reset</span>
            </button>
          </div>
          <div className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400 tabular-nums">
            {habitConsistency}%
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
            {completedHabitLogs7d} check-ins in 7d
          </span>
        </div>
      </div>

      {/* Live 7-Day Trend Chart + Category Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Interactive 7-Day Multi-Metric Chart */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/[0.07] shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {activeChartMetric === 'study'
                  ? '7-Day Deep Focus Hours (Live IndexedDB)'
                  : activeChartMetric === 'habits'
                  ? '7-Day Habit Completion Rate (%)'
                  : '7-Day Sleep Duration (Hours)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeChartMetric === 'study'
                  ? 'Computed directly from completed Pomodoro sessions & task logs'
                  : activeChartMetric === 'habits'
                  ? 'Daily percentage of active habits checked off'
                  : 'Logged nightly rest hours from Health & Sleep'}
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 self-start">
              <button
                type="button"
                onClick={() => setActiveChartMetric('study')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  activeChartMetric === 'study'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Focus
              </button>
              <button
                type="button"
                onClick={() => setActiveChartMetric('habits')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  activeChartMetric === 'habits'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Habits
              </button>
              <button
                type="button"
                onClick={() => setActiveChartMetric('sleep')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  activeChartMetric === 'sleep'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Sleep
              </button>
            </div>
          </div>

          {activeChartMetric === 'study' && !hasAnyStudyData ? (
            <div className="py-10 text-center space-y-3">
              <Clock className="w-8 h-8 text-slate-400 dark:text-slate-600 mx-auto" />
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                No Focus Sprints Logged in the Past 7 Days
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Complete a Pomodoro session in Focus Mode to see your real daily deep-work hours populate here automatically.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('focus')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start First Focus Sprint</span>
              </button>
            </div>
          ) : (
            <div className="flex items-end justify-between gap-2 sm:gap-3 h-48 pt-6 px-2 sm:px-4">
              {last7Days.map((item) => {
                const rawVal =
                  activeChartMetric === 'study'
                    ? item.studyHours
                    : activeChartMetric === 'habits'
                    ? item.habitRate
                    : item.sleepHours;

                const heightPct =
                  activeChartMetric === 'study'
                    ? Math.min(100, (item.studyHours / maxStudyScale) * 100)
                    : activeChartMetric === 'habits'
                    ? Math.min(100, item.habitRate)
                    : Math.min(100, (item.sleepHours / maxSleepScale) * 100);

                const displayLabel =
                  activeChartMetric === 'study'
                    ? `${rawVal}h`
                    : activeChartMetric === 'habits'
                    ? `${rawVal}%`
                    : `${rawVal}h`;

                const barColor =
                  activeChartMetric === 'study'
                    ? item.isToday
                      ? 'bg-gradient-to-t from-indigo-600 to-emerald-500'
                      : 'bg-indigo-500 hover:bg-indigo-400'
                    : activeChartMetric === 'habits'
                    ? item.isToday
                      ? 'bg-gradient-to-t from-emerald-600 to-teal-400'
                      : 'bg-emerald-500 hover:bg-emerald-400'
                    : item.isToday
                    ? 'bg-gradient-to-t from-sky-600 to-indigo-400'
                    : 'bg-sky-500 hover:bg-sky-400';

                return (
                  <div
                    key={item.isoDate}
                    className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                    title={`${item.isoDate}: ${displayLabel}`}
                  >
                    <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                      {displayLabel}
                    </span>
                    <div className="w-full max-w-[42px] bg-slate-100 dark:bg-slate-800/80 rounded-t-lg h-full max-h-32 flex items-end overflow-hidden border border-slate-200/70 dark:border-transparent">
                      <div
                        className={`w-full rounded-t-lg transition-all duration-500 ${barColor}`}
                        style={{ height: `${rawVal > 0 ? Math.max(8, heightPct) : 0}%` }}
                      />
                    </div>
                    <span
                      className={`text-xs font-mono ${
                        item.isToday
                          ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Live Task Breakdown by Category */}
        <div className="p-6 rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-white/[0.07] shadow-sm space-y-4">
          <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Task Progress by Category
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isScoreReset && completedTasks === 0
                ? 'Fresh slate · Complete tasks to build velocity'
                : `${completedTasks} completed across ${categoryBreakdown.length} categories`}
            </p>
          </div>

          {categoryBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              No tasks created yet. Add tasks in Task Manager to view category velocity.
            </p>
          ) : (
            <div className="space-y-3.5">
              {categoryBreakdown.map((row) => (
                <div key={row.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {row.category}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {row.done}/{row.total} ({row.rate}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500 transition-all duration-500"
                      style={{ width: `${row.rate}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
