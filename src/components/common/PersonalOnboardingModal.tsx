import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import { useAuth } from '../../context/AuthContext';
import { useAppStore } from '../../store/useAppStore';
import {
  Sparkles,
  Clock,
  Cloud,
  Plus,
  Trash2,
  ShieldCheck,
} from 'lucide-react';
import type { BlockType, Priority } from '../../types';

interface DraftBlock {
  id: string;
  title: string;
  type: BlockType;
  startTime: string;
  endTime: string;
  priority: Priority;
}

const BLOCK_TYPE_OPTIONS: { value: BlockType; label: string }[] = [
  { value: 'wake-up', label: 'Wake-Up / Morning' },
  { value: 'study', label: 'Study / Deep Work' },
  { value: 'college/work', label: 'College / Work' },
  { value: 'exercise', label: 'Exercise / Fitness' },
  { value: 'meals', label: 'Meals & Rest' },
  { value: 'entertainment', label: 'Personal / Leisure' },
  { value: 'buffer', label: 'Review / Buffer' },
  { value: 'sleep', label: 'Sleep' },
];

export const PersonalOnboardingModal: React.FC = () => {
  const { user, authReady, needsOnboarding, completeOnboarding } = useAuth();
  const { setActiveProfileId, setActiveTab } = useAppStore();

  const routines = useLiveQuery(() => db.routines.toArray(), []);

  const [routineName, setRoutineName] = useState('');
  const [routineGoal, setRoutineGoal] = useState('');
  const [wakeTime, setWakeTime] = useState('07:00');
  const [sleepTime, setSleepTime] = useState('23:00');

  // 100% user-created blocks (starts completely empty — no built-in templates)
  const [customBlocks, setCustomBlocks] = useState<DraftBlock[]>([]);
  const [blockTitle, setBlockTitle] = useState('');
  const [blockType, setBlockType] = useState<BlockType>('study');
  const [blockStart, setBlockStart] = useState('09:00');
  const [blockEnd, setBlockEnd] = useState('10:00');
  const [saving, setSaving] = useState(false);

  const localOnboardingDone =
    typeof window !== 'undefined' && localStorage.getItem('routineos_onboarding_done') === 'true';

  if (!authReady || routines === undefined) return null;

  const shouldShow =
    needsOnboarding || (routines.length === 0 && !localOnboardingDone);

  if (!shouldShow) return null;

  const handleAddDraftBlock = () => {
    const clean = blockTitle.trim();
    if (!clean) return;
    setCustomBlocks((prev) => [
      ...prev,
      {
        id: `draft_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: clean,
        type: blockType,
        startTime: blockStart,
        endTime: blockEnd,
        priority: 'medium',
      },
    ]);
    setBlockTitle('');
  };

  const handleRemoveDraftBlock = (id: string) => {
    setCustomBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  const handleCreatePersonalRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const profileId = `routine_${Date.now()}`;
      const cleanName = routineName.trim() || 'My Personal Routine';

      await db.routines.put({
        id: profileId,
        name: cleanName,
        description: routineGoal.trim() || 'My custom schedule',
        color: '#6366f1',
        isDefault: true,
      });

      if (customBlocks.length > 0) {
        await db.blocks.bulkPut(
          customBlocks.map((b, idx) => ({
            id: `${profileId}_b_${idx + 1}`,
            profileId,
            title: b.title,
            type: b.type,
            startTime: b.startTime,
            endTime: b.endTime,
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
            priority: b.priority,
            isFlexible: true,
          }))
        );
      }

      const existingSettings = await db.settings.get('user-settings');
      if (existingSettings) {
        await db.settings.put({
          ...existingSettings,
          wakeTime,
          sleepTime,
        });
      }

      setActiveProfileId(profileId);
      await completeOnboarding(profileId);
      setActiveTab('routine');
    } finally {
      setSaving(false);
    }
  };

  const handleStartEmpty = async () => {
    setSaving(true);
    try {
      const profileId = `routine_${Date.now()}`;
      await db.routines.put({
        id: profileId,
        name: routineName.trim() || 'My Routine',
        description: routineGoal.trim() || 'Personal routine space',
        color: '#10b981',
        isDefault: true,
      });
      setActiveProfileId(profileId);
      await completeOnboarding(profileId);
      setActiveTab('routine');
    } finally {
      setSaving(false);
    }
  };

  const modal = (
    <div className="fixed inset-0 z-[9500] flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-5 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 shadow-2xl p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto text-slate-900 dark:text-slate-100">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-emerald-500 flex items-center justify-center shadow-lg shrink-0">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Set Up Your Private Routine
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Your space starts completely clean — name your routine and add only the blocks you want.
              </p>
            </div>
          </div>
        </div>

        {/* Private Account Status Strip */}
        <div className="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {user ? (
              <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            )}
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {user
                  ? `Private Space · ${user.displayName || user.email}`
                  : 'Temporary Local Space'}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                {user
                  ? 'Saved privately to your account across devices'
                  : 'Local only — clears automatically when you sign in'}
              </div>
            </div>
          </div>
        </div>

        {/* Personal Routine Form */}
        <form onSubmit={handleCreatePersonalRoutine} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 block mb-1">
                Routine Name
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={routineName}
                onChange={(e) => setRoutineName(e.target.value)}
                placeholder="e.g., My Daily Schedule"
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 block mb-1">
                Focus / Description (Optional)
              </label>
              <input
                type="text"
                maxLength={300}
                value={routineGoal}
                onChange={(e) => setRoutineGoal(e.target.value)}
                placeholder="e.g., Work, classes & gym"
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1 mb-1">
                <Clock className="w-3 h-3" />
                <span>Wake Time</span>
              </label>
              <input
                type="time"
                value={wakeTime}
                onChange={(e) => setWakeTime(e.target.value)}
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1 mb-1">
                <Clock className="w-3 h-3" />
                <span>Sleep Time</span>
              </label>
              <input
                type="time"
                value={sleepTime}
                onChange={(e) => setSleepTime(e.target.value)}
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Add Your Own First Time Blocks (Optional, Zero Presets) */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Add Your Own Time Blocks (Optional)
              </label>
              <span className="text-[11px] font-mono text-slate-500">
                {customBlocks.length} added
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                maxLength={150}
                value={blockTitle}
                onChange={(e) => setBlockTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddDraftBlock();
                  }
                }}
                placeholder="Block title (e.g., Morning Workout)"
                className="w-full rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
              />
              <select
                value={blockType}
                onChange={(e) => setBlockType(e.target.value as BlockType)}
                className="w-full rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
              >
                {BLOCK_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="time"
                value={blockStart}
                onChange={(e) => setBlockStart(e.target.value)}
                className="rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
              <span className="text-xs text-slate-500">to</span>
              <input
                type="time"
                value={blockEnd}
                onChange={(e) => setBlockEnd(e.target.value)}
                className="rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleAddDraftBlock}
                disabled={!blockTitle.trim()}
                className="ml-auto inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Block</span>
              </button>
            </div>

            {customBlocks.length > 0 && (
              <div className="space-y-1.5 pt-1 max-h-36 overflow-y-auto">
                {customBlocks.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="font-mono text-[11px] text-indigo-500 shrink-0">
                        {b.startTime}–{b.endTime}
                      </span>
                      <span className="font-medium truncate">{b.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveDraftBlock(b.id)}
                      className="text-slate-400 hover:text-rose-400 p-1 cursor-pointer"
                      title="Remove block"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold shadow-lg shadow-emerald-950/30 transition cursor-pointer"
          >
            {saving ? 'Creating Your Private Space...' : 'Create My Personal Routine'}
          </button>
        </form>

        {/* Secondary Blank Start Option */}
        <div className="flex items-center justify-center pt-3 border-t border-slate-200 dark:border-slate-800 text-[11px]">
          <button
            type="button"
            disabled={saving}
            onClick={handleStartEmpty}
            className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-semibold cursor-pointer"
          >
            Skip setup &amp; open empty routine space →
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : null;
};
