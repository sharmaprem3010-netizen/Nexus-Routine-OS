import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, resetGoalsSection } from '../db';
import { Goal, Category } from '../types';
import {
  Target,
  Plus,
  CheckCircle2,
  Circle,
  Calendar,
  RotateCcw,
  Trash2,
  Edit3,
  Link2,
  X,
} from 'lucide-react';

export const GoalsView: React.FC = () => {
  const goals = useLiveQuery(() => db.goals.toArray(), []) || [];
  const tasks = useLiveQuery(() => db.tasks.toArray(), []) || [];

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formLevel, setFormLevel] = useState<'long_term' | 'monthly' | 'weekly'>('long_term');
  const [formTargetDate, setFormTargetDate] = useState('2026-12-01');
  const [formCategory, setFormCategory] = useState<Category>('Study');
  const [formLinkedTaskIds, setFormLinkedTaskIds] = useState<string[]>([]);

  const longTermGoals = goals.filter((g) => g.level === 'long_term');
  const monthlyGoals = goals.filter((g) => g.level === 'monthly');
  const weeklyGoals = goals.filter((g) => g.level === 'weekly');

  const openCreateModal = () => {
    setEditingGoalId(null);
    setFormTitle('');
    setFormDesc('');
    setFormLevel('long_term');
    setFormTargetDate(new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0]);
    setFormCategory('Study');
    setFormLinkedTaskIds([]);
    setIsModalOpen(true);
  };

  const openEditModal = (goal: Goal) => {
    setEditingGoalId(goal.id);
    setFormTitle(goal.title);
    setFormDesc(goal.description || '');
    setFormLevel(goal.level);
    setFormTargetDate(goal.targetDate);
    setFormCategory(goal.category);
    setFormLinkedTaskIds(goal.linkedTaskIds || []);
    setIsModalOpen(true);
  };

  const toggleLinkedTaskSelection = (taskId: string) => {
    setFormLinkedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const computeLinkedProgress = (taskIds: string[]): number | null => {
    const matched = tasks.filter((t) => taskIds.includes(t.id));
    if (matched.length === 0) return null;
    const done = matched.filter((t) => t.status === 'done').length;
    return Math.round((done / matched.length) * 100);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    const syncedPct = computeLinkedProgress(formLinkedTaskIds);

    if (editingGoalId) {
      const existing = await db.goals.get(editingGoalId);
      await db.goals.update(editingGoalId, {
        title: formTitle.trim(),
        description: formDesc.trim() || undefined,
        level: formLevel,
        targetDate: formTargetDate,
        category: formCategory,
        linkedTaskIds: formLinkedTaskIds,
        progressPercentage: syncedPct !== null ? syncedPct : existing?.progressPercentage ?? 0,
      });
    } else {
      await db.goals.add({
        id: `g-${Date.now()}`,
        title: formTitle.trim(),
        description: formDesc.trim() || undefined,
        level: formLevel,
        targetDate: formTargetDate,
        category: formCategory,
        linkedTaskIds: formLinkedTaskIds,
        progressPercentage: syncedPct !== null ? syncedPct : 0,
      });
    }

    setIsModalOpen(false);
    setEditingGoalId(null);
  };

  const updateProgress = async (id: string, delta: number) => {
    const goal = await db.goals.get(id);
    if (!goal) return;
    const nextPct = Math.max(0, Math.min(100, goal.progressPercentage + delta));
    await db.goals.update(id, { progressPercentage: nextPct });
  };

  const toggleGoalTaskDone = async (goal: Goal, taskId: string) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask) return;
    const nextStatus = targetTask.status === 'done' ? 'todo' : 'done';
    await db.tasks.update(taskId, {
      status: nextStatus,
      completedAt: nextStatus === 'done' ? new Date().toISOString() : undefined,
    });

    const linkedIds = goal.linkedTaskIds || [];
    const linked = tasks.filter((t) => linkedIds.includes(t.id));
    if (linked.length > 0) {
      const doneCount = linked.filter((t) =>
        t.id === taskId ? nextStatus === 'done' : t.status === 'done'
      ).length;
      await db.goals.update(goal.id, {
        progressPercentage: Math.round((doneCount / linked.length) * 100),
      });
    }
  };

  const renderGoalCard = (g: Goal) => {
    const linkedTasks = tasks.filter((t) => (g.linkedTaskIds || []).includes(t.id));
    const displayProgress =
      linkedTasks.length > 0
        ? Math.round(
            (linkedTasks.filter((t) => t.status === 'done').length / linkedTasks.length) * 100
          )
        : g.progressPercentage;

    return (
      <div
        key={g.id}
        className="p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-3 hover:border-slate-700 transition"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold text-indigo-400 capitalize">
              {g.level.replace('_', ' ')} · {g.category}
            </span>
            <h3 className="text-sm font-bold text-slate-100 mt-0.5">{g.title}</h3>
            {g.description && (
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">{g.description}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-xs font-mono font-bold text-emerald-400">
              {displayProgress}%
            </span>
            <button
              onClick={() => openEditModal(g)}
              className="p-1 rounded-lg text-slate-500 hover:text-indigo-400 hover:bg-slate-800 transition"
              title="Edit goal & linked tasks"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => db.goals.delete(g.id)}
              className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition"
              title="Delete goal"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
          <div
            className="bg-gradient-to-r from-indigo-500 to-emerald-400 h-full rounded-full transition-all duration-300"
            style={{ width: `${displayProgress}%` }}
          />
        </div>

        {/* Linked Tasks Checklist (if any) */}
        {linkedTasks.length > 0 && (
          <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
              <span className="flex items-center gap-1 text-indigo-400">
                <Link2 className="w-3 h-3" />
                Linked Tasks
              </span>
              <span>
                {linkedTasks.filter((t) => t.status === 'done').length}/{linkedTasks.length} done
              </span>
            </div>
            <div className="space-y-1">
              {linkedTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleGoalTaskDone(g, t.id)}
                  className="w-full flex items-center gap-2 text-left text-xs text-slate-300 hover:text-white py-0.5 transition"
                >
                  {t.status === 'done' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  )}
                  <span
                    className={`truncate ${
                      t.status === 'done' ? 'line-through text-slate-500' : ''
                    }`}
                  >
                    {t.title}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs">
          <span className="text-slate-500 font-mono text-[11px] flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            Target: {g.targetDate}
          </span>

          {linkedTasks.length > 0 ? (
            <button
              type="button"
              onClick={() => openEditModal(g)}
              className="text-[11px] font-semibold text-indigo-400 hover:underline"
            >
              Manage Links
            </button>
          ) : (
            <div className="flex items-center gap-1.5 font-mono">
              <button
                onClick={() => updateProgress(g.id, -100)}
                className="px-2 py-0.5 rounded bg-rose-950/60 border border-rose-500/30 text-rose-300 hover:bg-rose-900"
                title="Reset goal progress to 0%"
              >
                Reset
              </button>
              <button
                onClick={() => updateProgress(g.id, -10)}
                className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:text-white"
              >
                -10%
              </button>
              <button
                onClick={() => updateProgress(g.id, 10)}
                className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:text-white"
              >
                +10%
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07]">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-100">Strategic Goals Breakdown</h1>
            <p className="text-xs text-slate-400">
              Long-term vision → Monthly milestones → Weekly execution · Link tasks for auto-progress
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            onClick={() => resetGoalsSection()}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg hover:bg-rose-900/60 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All</span>
          </button>

          <button
            onClick={openCreateModal}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Goal</span>
          </button>
        </div>
      </div>

      {/* Goal Hierarchy Columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Long Term */}
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Long-Term Objectives ({longTermGoals.length})
            </span>
          </div>
          <div className="space-y-4">
            {longTermGoals.map(renderGoalCard)}
            {longTermGoals.length === 0 && (
              <p className="text-xs text-slate-500 italic p-4 text-center">No long term goals</p>
            )}
          </div>
        </div>

        {/* Monthly */}
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Monthly Milestones ({monthlyGoals.length})
            </span>
          </div>
          <div className="space-y-4">
            {monthlyGoals.map(renderGoalCard)}
            {monthlyGoals.length === 0 && (
              <p className="text-xs text-slate-500 italic p-4 text-center">No monthly goals</p>
            )}
          </div>
        </div>

        {/* Weekly */}
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Weekly Sprints ({weeklyGoals.length})
            </span>
          </div>
          <div className="space-y-4">
            {weeklyGoals.map(renderGoalCard)}
            {weeklyGoals.length === 0 && (
              <p className="text-xs text-slate-500 italic p-4 text-center">No weekly goals</p>
            )}
          </div>
        </div>
      </div>

      {/* Create / Edit Goal Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-[#0f172a] border border-slate-700 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-bold text-slate-100">
                {editingGoalId ? 'Edit Goal & Linked Tasks' : 'Add Goal'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveGoal} className="mt-4 space-y-3">
              <div>
                <label className="text-xs text-slate-300 block mb-1">Goal Title</label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g., Build and open-source full agentic RAG system"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Horizon Level</label>
                  <select
                    value={formLevel}
                    onChange={(e) => setFormLevel(e.target.value as any)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200"
                  >
                    <option value="long_term">Long-Term (6-12 Months)</option>
                    <option value="monthly">Monthly Milestone</option>
                    <option value="weekly">Weekly Sprint</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs text-slate-300 block mb-1">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200"
                  >
                    <option value="Study">Study</option>
                    <option value="Health">Health</option>
                    <option value="Work">Work</option>
                    <option value="Personal">Personal</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-300 block mb-1">Target Date</label>
                <input
                  type="date"
                  value={formTargetDate}
                  onChange={(e) => setFormTargetDate(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200"
                />
              </div>

              <div>
                <label className="text-xs text-slate-300 block mb-1">
                  Description / Key Results
                </label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Metrics or outcome definition..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200"
                />
              </div>

              {/* Link Existing Tasks for Auto-Progress */}
              {tasks.length > 0 && (
                <div>
                  <label className="text-xs text-slate-300 block mb-1">
                    Link Tasks (Auto-computes goal progress)
                  </label>
                  <div className="max-h-36 overflow-y-auto space-y-1 p-2 rounded-lg bg-slate-950 border border-slate-800 custom-scrollbar">
                    {tasks.map((t) => {
                      const checked = formLinkedTaskIds.includes(t.id);
                      return (
                        <label
                          key={t.id}
                          className="flex items-center gap-2 text-xs text-slate-300 px-1.5 py-1 rounded hover:bg-slate-900 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleLinkedTaskSelection(t.id)}
                            className="rounded border-slate-700 bg-slate-900 text-indigo-600"
                          />
                          <span className="truncate flex-1">{t.title}</span>
                          <span className="text-[10px] font-mono text-slate-500 uppercase shrink-0">
                            {t.status}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg"
                >
                  {editingGoalId ? 'Save Changes' : 'Save Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
