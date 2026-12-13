import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, resetHabitsSection } from '../db';
import { HabitLog } from '../types';
import {
  Flame,
  Plus,
  CheckCircle2,
  Circle,
  Trophy,
  Trash2,
  RotateCcw,
} from 'lucide-react';

function formatDateKey(date: Date): string {
  return date.toISOString().split('T')[0];
}

function computeStreaksFromLogs(logs: HabitLog[], todayStr: string): { streak: number; bestStreak: number } {
  const completedSet = new Set(logs.filter((l) => l.completed).map((l) => l.date));
  if (completedSet.size === 0) return { streak: 0, bestStreak: 0 };

  // Current streak: consecutive days ending today (or yesterday if today isn't logged yet)
  const cursor = new Date(`${todayStr}T12:00:00`);
  if (!completedSet.has(todayStr)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let currentStreak = 0;
  while (completedSet.has(formatDateKey(cursor))) {
    currentStreak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Best streak across all logged dates
  const sortedDates = Array.from(completedSet).sort();
  let bestStreak = 0;
  let running = 0;
  let prevTime: number | null = null;

  for (const dStr of sortedDates) {
    const t = new Date(`${dStr}T12:00:00`).getTime();
    if (prevTime !== null && Math.round((t - prevTime) / 86400000) === 1) {
      running++;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
    prevTime = t;
  }

  return { streak: currentStreak, bestStreak: Math.max(bestStreak, currentStreak) };
}

export const HabitsView: React.FC = () => {
  const habits = useLiveQuery(() => db.habits.toArray(), []) || [];
  const habitLogs = useLiveQuery(() => db.habitLogs.toArray(), []) || [];

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [newCategory, setNewCategory] = useState('Coding');
  const [newType, setNewType] = useState<'boolean' | 'count'>('boolean');
  const [newTarget, setNewTarget] = useState(3);
  const [newUnit, setNewUnit] = useState('L');

  // Last 14 days
  const pastDates: string[] = [];
  const today = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    pastDates.push(formatDateKey(d));
  }
  const todayStr = pastDates[pastDates.length - 1];

  const syncHabitStreak = async (habitId: string) => {
    const habit = await db.habits.get(habitId);
    if (!habit) return;
    const allLogs = await db.habitLogs.where('habitId').equals(habitId).toArray();
    const { streak, bestStreak } = computeStreaksFromLogs(allLogs, todayStr);
    await db.habits.update(habitId, {
      streak,
      bestStreak: Math.max(habit.bestStreak || 0, bestStreak),
    });
  };

  const toggleDayHabit = async (habitId: string, dateStr: string) => {
    const existingLog = await db.habitLogs
      .where('[habitId+date]')
      .equals([habitId, dateStr])
      .first();

    if (existingLog) {
      const nextCompleted = !existingLog.completed;
      await db.habitLogs.update(existingLog.id, { completed: nextCompleted });
    } else {
      await db.habitLogs.add({
        id: `hl-${habitId}-${dateStr}`,
        habitId,
        date: dateStr,
        completed: true,
      });
    }
    await syncHabitStreak(habitId);
  };

  const incrementCountHabitToday = async (habitId: string, targetCount: number) => {
    const existingLog = await db.habitLogs
      .where('[habitId+date]')
      .equals([habitId, todayStr])
      .first();

    const nextCount = (existingLog?.count || 0) + 1;
    const completed = nextCount >= Math.max(1, targetCount);

    if (existingLog) {
      await db.habitLogs.update(existingLog.id, { count: nextCount, completed });
    } else {
      await db.habitLogs.add({
        id: `hl-${habitId}-${todayStr}`,
        habitId,
        date: todayStr,
        count: nextCount,
        completed,
      });
    }
    await syncHabitStreak(habitId);
  };

  const handleAddHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitName.trim()) return;

    await db.habits.add({
      id: `h-${Date.now()}`,
      name: newHabitName.trim(),
      category: newCategory,
      type: newType,
      targetCount: newType === 'count' ? newTarget : undefined,
      unit: newType === 'count' ? newUnit : undefined,
      streak: 0,
      bestStreak: 0,
      createdAt: todayStr,
    });

    setNewHabitName('');
    setIsAddOpen(false);
  };

  const deleteHabit = async (id: string) => {
    await db.habits.delete(id);
    const logsToDelete = await db.habitLogs.where('habitId').equals(id).primaryKeys();
    await db.habitLogs.bulkDelete(logsToDelete);
  };

  const completedTodayCount = habits.filter((h) =>
    habitLogs.some((l) => l.habitId === h.id && l.date === todayStr && l.completed)
  ).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07]">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-rose-600/20 text-rose-400 border border-rose-500/30">
            <Flame className="w-5 h-5 fill-current" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-100">Daily Habit Streaks & Consistency</h1>
            <p className="text-xs text-slate-400">
              14-day live tracking matrix · {completedTodayCount}/{habits.length} completed today · Auto-computed streaks
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            onClick={() => resetHabitsSection()}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg hover:bg-rose-900/60 transition"
            title="Reset all habit streaks and logs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <button
            onClick={() => setIsAddOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Habit</span>
          </button>
        </div>
      </div>

      {/* 14-Day Heatmap Table */}
      <div className="p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] overflow-x-auto custom-scrollbar">
        <table className="w-full text-left text-xs min-w-[720px]">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
              <th className="pb-3 font-semibold text-slate-300 w-60">Habit / Metric</th>
              <th className="pb-3 text-center w-20">Streak</th>
              <th className="pb-3 text-center w-20">Best</th>
              {pastDates.map((dateStr) => {
                const dayLabel = new Date(`${dateStr}T12:00:00`).toLocaleDateString('en-US', {
                  weekday: 'narrow',
                });
                const isToday = dateStr === todayStr;
                return (
                  <th
                    key={dateStr}
                    className={`pb-3 text-center px-1 font-mono ${
                      isToday ? 'text-emerald-400 font-bold' : ''
                    }`}
                  >
                    <div>{dayLabel}</div>
                    <div className="text-[10px] text-slate-500">{dateStr.slice(8, 10)}</div>
                  </th>
                );
              })}
              <th className="pb-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {habits.map((habit) => {
              const todayLog = habitLogs.find(
                (l) => l.habitId === habit.id && l.date === todayStr
              );
              const habitLogsForThis = habitLogs.filter((l) => l.habitId === habit.id);
              const liveStreaks = computeStreaksFromLogs(habitLogsForThis, todayStr);
              const displayStreak = liveStreaks.streak;
              const displayBest = Math.max(habit.bestStreak || 0, liveStreaks.bestStreak);

              return (
                <tr key={habit.id} className="hover:bg-slate-900/40 transition">
                  <td className="py-3 pr-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-slate-100 block">{habit.name}</span>
                        <span className="text-[11px] text-slate-500">
                          {habit.category}
                          {habit.type === 'count'
                            ? ` · ${todayLog?.count || 0}/${habit.targetCount || 1} ${habit.unit || ''}`
                            : ''}
                        </span>
                      </div>
                      {habit.type === 'count' && (
                        <button
                          type="button"
                          onClick={() =>
                            incrementCountHabitToday(habit.id, habit.targetCount || 1)
                          }
                          className="px-2 py-0.5 rounded bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 font-mono text-[10px] font-bold transition shrink-0"
                          title={`Add +1 ${habit.unit || ''} for today`}
                        >
                          +1 {habit.unit || ''}
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="py-3 text-center font-mono font-bold text-rose-400">
                    <div className="flex items-center justify-center gap-1">
                      <Flame className="w-3.5 h-3.5 fill-current" />
                      <span>{displayStreak}d</span>
                    </div>
                  </td>
                  <td className="py-3 text-center font-mono text-amber-400">
                    <div className="flex items-center justify-center gap-1">
                      <Trophy className="w-3.5 h-3.5" />
                      <span>{displayBest}d</span>
                    </div>
                  </td>
                  {pastDates.map((dateStr) => {
                    const log = habitLogs.find(
                      (l) => l.habitId === habit.id && l.date === dateStr
                    );
                    const isDone = !!log?.completed;
                    return (
                      <td key={dateStr} className="py-3 px-1 text-center">
                        <button
                          onClick={() => toggleDayHabit(habit.id, dateStr)}
                          className={`w-6 h-6 rounded-md flex items-center justify-center mx-auto transition ${
                            isDone
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/30'
                              : 'bg-slate-900 border border-slate-800 text-slate-700 hover:border-slate-700'
                          }`}
                          title={`${habit.name} on ${dateStr}`}
                        >
                          {isDone ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Circle className="w-2.5 h-2.5" />
                          )}
                        </button>
                      </td>
                    );
                  })}
                  <td className="py-3 text-right">
                    <button
                      onClick={() => deleteHabit(habit.id)}
                      className="text-slate-500 hover:text-rose-400 p-1"
                      title="Delete habit"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add Habit Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-[#0f172a] border border-slate-700 p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-100 pb-3 border-b border-slate-800">
              Add New Habit
            </h3>
            <form onSubmit={handleAddHabit} className="mt-4 space-y-3">
              <div>
                <label className="text-xs text-slate-300 block mb-1">Habit Name</label>
                <input
                  type="text"
                  required
                  value={newHabitName}
                  onChange={(e) => setNewHabitName(e.target.value)}
                  placeholder="e.g., LeetCode 1 Problem Daily"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none"
                  >
                    <option value="Coding">Coding</option>
                    <option value="Reading">Reading</option>
                    <option value="Exercise">Exercise</option>
                    <option value="Sleep">Sleep</option>
                    <option value="Water">Water</option>
                    <option value="Meditation">Meditation</option>
                    <option value="Custom">Custom</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs text-slate-300 block mb-1">Tracking Type</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as 'boolean' | 'count')}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none"
                  >
                    <option value="boolean">Yes / No Completion</option>
                    <option value="count">Count Target (e.g. 3L)</option>
                  </select>
                </div>
              </div>

              {newType === 'count' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-300 block mb-1">Target Count</label>
                    <input
                      type="number"
                      min={1}
                      value={newTarget}
                      onChange={(e) => setNewTarget(Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 block mb-1">Unit</label>
                    <input
                      type="text"
                      value={newUnit}
                      onChange={(e) => setNewUnit(e.target.value)}
                      placeholder="L, pages, reps..."
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm"
                >
                  Create Habit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
