import React, { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, resetHealthScoreSection, resetExpensesSection } from '../db';
import { EnergyMoodView } from './EnergyMoodView';
import {
  HeartPulse,
  Moon,
  Droplets,
  Dumbbell,
  Utensils,
  DollarSign,
  Plus,
  CheckCircle2,
  Trash2,
  RotateCcw,
  Check,
  X,
} from 'lucide-react';

function computeSleepQuality(hours: number): 'poor' | 'fair' | 'good' | 'optimal' {
  if (hours >= 7.5) return 'optimal';
  if (hours >= 6.5) return 'good';
  if (hours >= 5.5) return 'fair';
  return 'poor';
}

export const HealthView: React.FC = () => {
  const healthLogs = useLiveQuery(() => db.healthLogs.toArray(), []) || [];
  const expenses = useLiveQuery(() => db.expenses.toArray(), []) || [];
  const savedSettings = useLiveQuery(() => db.settings.get('user-settings'), []);

  const todayStr = new Date().toISOString().split('T')[0];
  const todayHealth = healthLogs.find((h) => h.date === todayStr) || healthLogs[0];

  // Forms state synced with Dexie
  const [sleepInput, setSleepInput] = useState(7.5);
  const [waterInput, setWaterInput] = useState(80);
  const [exerciseInput, setExerciseInput] = useState(45);
  const [workoutType, setWorkoutType] = useState('Cardio & Strength');
  const [mealsLogged, setMealsLogged] = useState<string[]>([]);
  const [newMealInput, setNewMealInput] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  // Sync form inputs whenever todayHealth loads or updates
  useEffect(() => {
    if (!todayHealth) return;
    setSleepInput(todayHealth.sleepHours ?? 0);
    setWaterInput(todayHealth.waterOz ?? 0);
    setExerciseInput(todayHealth.exerciseMinutes ?? 0);
    setWorkoutType(todayHealth.workoutType || '');
    setMealsLogged(todayHealth.mealsLogged || []);
  }, [
    todayHealth?.id,
    todayHealth?.sleepHours,
    todayHealth?.waterOz,
    todayHealth?.exerciseMinutes,
    todayHealth?.workoutType,
    todayHealth?.mealsLogged?.length,
  ]);

  // New Expense form
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState(25);
  const [expCat, setExpCat] = useState<'Food' | 'Study' | 'Tech' | 'Health' | 'Travel' | 'Other'>('Tech');

  const persistTodayHealth = async (overrides?: {
    sleepHours?: number;
    waterOz?: number;
    exerciseMinutes?: number;
    workoutType?: string;
    mealsLogged?: string[];
  }) => {
    const nextSleep = overrides?.sleepHours ?? Number(sleepInput);
    const nextWater = overrides?.waterOz ?? Number(waterInput);
    const nextExercise = overrides?.exerciseMinutes ?? Number(exerciseInput);
    const nextWorkout = overrides?.workoutType ?? workoutType;
    const nextMeals = overrides?.mealsLogged ?? mealsLogged;
    const quality = computeSleepQuality(nextSleep);

    localStorage.removeItem('routineos_health_reset');
    window.dispatchEvent(new Event('routineos-health-reset'));

    const existingToday = await db.healthLogs.where('date').equals(todayStr).first();
    if (existingToday) {
      await db.healthLogs.update(existingToday.id, {
        sleepHours: nextSleep,
        sleepQuality: quality,
        waterOz: nextWater,
        exerciseMinutes: nextExercise,
        workoutType: nextWorkout,
        mealsLogged: nextMeals,
      });
    } else {
      await db.healthLogs.add({
        id: `hl-health-${todayStr}`,
        date: todayStr,
        sleepHours: nextSleep,
        sleepQuality: quality,
        waterOz: nextWater,
        exerciseMinutes: nextExercise,
        workoutType: nextWorkout,
        mealsLogged: nextMeals,
      });
    }

    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  const handleQuickAddWater = async (oz: number) => {
    const nextWater = Number(waterInput) + oz;
    setWaterInput(nextWater);
    await persistTodayHealth({ waterOz: nextWater });
  };

  const handleAddMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newMealInput.trim();
    if (!cleaned) return;
    const nextMeals = [...mealsLogged, cleaned];
    setMealsLogged(nextMeals);
    setNewMealInput('');
    await persistTodayHealth({ mealsLogged: nextMeals });
  };

  const handleRemoveMeal = async (index: number) => {
    const nextMeals = mealsLogged.filter((_, i) => i !== index);
    setMealsLogged(nextMeals);
    await persistTodayHealth({ mealsLogged: nextMeals });
  };

  const handleResetHealthView = async () => {
    setSleepInput(0);
    setWaterInput(0);
    setExerciseInput(0);
    setWorkoutType('None');
    setMealsLogged([]);
    await Promise.all([resetHealthScoreSection(), resetExpensesSection()]);
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTitle.trim()) return;

    await db.expenses.add({
      id: `exp-${Date.now()}`,
      date: todayStr,
      title: expTitle.trim(),
      amount: Number(expAmount),
      category: expCat,
    });

    setExpTitle('');
    setIsAddExpenseOpen(false);
  };

  const deleteExpense = async (id: string) => {
    await db.expenses.delete(id);
  };

  const totalExpenseAmount = expenses.reduce((sum, e) => sum + e.amount, 0);
  const sleepQuality = computeSleepQuality(Number(sleepInput));
  const sleepQualityLabel =
    sleepQuality === 'optimal'
      ? 'Optimal'
      : sleepQuality === 'good'
      ? 'Good'
      : sleepQuality === 'fair'
      ? 'Fair'
      : 'Low';
  const sleepQualityColor =
    sleepQuality === 'optimal'
      ? 'text-emerald-400'
      : sleepQuality === 'good'
      ? 'text-sky-400'
      : sleepQuality === 'fair'
      ? 'text-amber-400'
      : 'text-rose-400';

  const wakeTime = savedSettings?.wakeTime || '06:30';
  const sleepTime = savedSettings?.sleepTime || '23:00';

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07]">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-600/20 text-emerald-400 border border-emerald-500/30">
            <HeartPulse className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-100">Health, Sleep & Lifestyle Tracker</h1>
            <p className="text-xs text-slate-400">
              Circadian sleep discipline · Hydration · Fitness · Interactive meal & expense logs
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleResetHealthView}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg hover:bg-rose-900/60 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <button
            onClick={() => persistTodayHealth()}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm transition"
          >
            {savedNotice ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Saved</span>
              </>
            ) : (
              <span>Save Today's Logs</span>
            )}
          </button>
        </div>
      </div>

      {/* 4 Health Pillars Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Pillar 1: Sleep */}
        <div className="p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Moon className="w-4 h-4 text-indigo-400" />
              Sleep Recovery
            </span>
            <span className={`text-xs font-mono font-bold ${sleepQualityColor}`}>
              {sleepQualityLabel}
            </span>
          </div>
          <div className="flex items-baseline gap-1">
            <input
              type="number"
              step="0.1"
              min="0"
              max="24"
              value={sleepInput}
              onChange={(e) => setSleepInput(Number(e.target.value))}
              className="w-20 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xl font-black font-mono text-slate-100 focus:outline-none focus:border-indigo-500"
            />
            <span className="text-xs text-slate-400 font-mono">Hours / 8h target</span>
          </div>
          <p className="text-[11px] text-slate-400 font-mono">
            Schedule: {sleepTime} Bed → {wakeTime} Wake
          </p>
        </div>

        {/* Pillar 2: Water */}
        <div className="p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Droplets className="w-4 h-4 text-sky-400" />
              Hydration
            </span>
            <span className="text-xs font-mono text-sky-400 font-bold">
              {Math.min(100, Math.round((Number(waterInput) / 96) * 100))}% of 96 oz
            </span>
          </div>
          <div className="flex items-baseline gap-1">
            <input
              type="number"
              step="4"
              min="0"
              value={waterInput}
              onChange={(e) => setWaterInput(Number(e.target.value))}
              className="w-20 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xl font-black font-mono text-slate-100 focus:outline-none focus:border-indigo-500"
            />
            <span className="text-xs text-slate-400 font-mono">Oz logged</span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleQuickAddWater(16)}
              className="px-2.5 py-1 text-[11px] bg-slate-900 border border-slate-800 rounded text-slate-300 hover:text-white transition"
            >
              +16 oz (Glass)
            </button>
            <button
              type="button"
              onClick={() => handleQuickAddWater(32)}
              className="px-2.5 py-1 text-[11px] bg-slate-900 border border-slate-800 rounded text-slate-300 hover:text-white transition"
            >
              +32 oz (Bottle)
            </button>
          </div>
        </div>

        {/* Pillar 3: Exercise */}
        <div className="p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Dumbbell className="w-4 h-4 text-emerald-400" />
              Workout & Cardio
            </span>
            <span className="text-xs font-mono text-emerald-400 font-bold">Target: 45m</span>
          </div>
          <div className="flex items-baseline gap-1">
            <input
              type="number"
              step="5"
              min="0"
              value={exerciseInput}
              onChange={(e) => setExerciseInput(Number(e.target.value))}
              className="w-20 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xl font-black font-mono text-slate-100 focus:outline-none focus:border-indigo-500"
            />
            <span className="text-xs text-slate-400 font-mono">Mins</span>
          </div>
          <input
            type="text"
            value={workoutType}
            onChange={(e) => setWorkoutType(e.target.value)}
            placeholder="Workout type..."
            className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
          />
        </div>

        {/* Pillar 4: Interactive Nutrition & Meals */}
        <div className="p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-3 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Utensils className="w-4 h-4 text-amber-400" />
                Meals Logged
              </span>
              <span className="text-xs text-slate-400 font-mono">{mealsLogged.length} today</span>
            </div>

            {mealsLogged.length === 0 ? (
              <p className="text-[11px] text-slate-500 italic">No meals logged yet today.</p>
            ) : (
              <div className="space-y-1 max-h-24 overflow-y-auto custom-scrollbar">
                {mealsLogged.map((meal, idx) => (
                  <div
                    key={`${meal}-${idx}`}
                    className="flex items-center justify-between gap-1.5 text-xs text-slate-200"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="truncate">{meal}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveMeal(idx)}
                      className="text-slate-500 hover:text-rose-400 shrink-0"
                      title="Remove meal"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleAddMeal} className="flex gap-1.5 pt-1">
            <input
              type="text"
              value={newMealInput}
              onChange={(e) => setNewMealInput(e.target.value)}
              placeholder="Log a meal..."
              className="flex-1 min-w-0 bg-slate-900 border border-slate-800 rounded px-2 py-1 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="px-2 py-1 rounded bg-slate-800 hover:bg-indigo-600 text-slate-200 hover:text-white text-xs font-semibold transition shrink-0"
              title="Add meal"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>

      {/* Simple Expense Tracking Section */}
      <div className="p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-100">Productivity & Learning Expenses</h3>
            <span className="text-xs font-mono text-slate-400">
              (${totalExpenseAmount.toFixed(2)} total)
            </span>
          </div>

          <button
            onClick={() => setIsAddExpenseOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Expense</span>
          </button>
        </div>

        {/* Expenses Table */}
        <div className="divide-y divide-slate-800 text-xs">
          {expenses.length === 0 ? (
            <div className="py-6 text-center text-slate-500">
              No expenses recorded yet. Click Add Expense to log learning tools or costs.
            </div>
          ) : (
            expenses.map((exp) => (
              <div
                key={exp.id}
                className="py-2.5 flex items-center justify-between hover:bg-slate-900/40 px-2 rounded-lg transition"
              >
                <div className="flex items-center gap-3">
                  <span className="text-slate-400 font-mono text-[11px]">{exp.date}</span>
                  <span className="font-semibold text-slate-200">{exp.title}</span>
                  <span className="text-[11px] text-slate-500">({exp.category})</span>
                </div>
                <div className="flex items-center gap-3 font-mono">
                  <span className="font-bold text-slate-100">${exp.amount.toFixed(2)}</span>
                  <button
                    onClick={() => deleteExpense(exp.id)}
                    className="text-slate-500 hover:text-rose-400 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add Expense Modal */}
      {isAddExpenseOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-[#0f172a] border border-slate-700 p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-100 pb-3 border-b border-slate-800">
              Log Expense
            </h3>
            <form onSubmit={handleAddExpense} className="mt-4 space-y-3">
              <div>
                <label className="text-xs text-slate-300 block mb-1">Item / Service</label>
                <input
                  type="text"
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="e.g., Cloud GPU credits"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Amount ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={expAmount}
                    onChange={(e) => setExpAmount(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Category</label>
                  <select
                    value={expCat}
                    onChange={(e) => setExpCat(e.target.value as any)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200"
                  >
                    <option value="Tech">Tech</option>
                    <option value="Study">Study</option>
                    <option value="Food">Food</option>
                    <option value="Health">Health</option>
                    <option value="Travel">Travel</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddExpenseOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Energy & Mood Intelligence Module */}
      <EnergyMoodView />
    </div>
  );
};
