import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, resetTasksSection } from '../db';
import { useAppStore } from '../store/useAppStore';
import { Task, TaskStatus } from '../types';
import { computeTaskPriorityScore, evaluateDeadlineRisk, parseNaturalLanguageTask } from '../utils/priorityScorer';
import {
  CheckSquare,
  Plus,
  AlertTriangle,
  Play,
  CheckCircle2,
  Circle,
  Trash2,
  Sparkles,
  ListFilter,
  Kanban,
  GripVertical,
  RotateCcw
} from 'lucide-react';

export const TasksView: React.FC = () => {
  const { setActiveTab, setActiveFocusTaskId, setIsFocusRunning, searchQuery } = useAppStore();
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [naturalInput, setNaturalInput] = useState('');

  // Drag and drop state
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  // Edit / Subtask expansion state
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');

  const tasks = useLiveQuery(() => db.tasks.toArray(), []) || [];

  const filteredTasks = tasks.filter(t => {
    if (selectedCategory !== 'All' && t.category !== selectedCategory) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return t.title.toLowerCase().includes(q) || (t.notes && t.notes.toLowerCase().includes(q));
    }
    return true;
  });

  const todoTasks = filteredTasks.filter(t => t.status === 'todo');
  const doingTasks = filteredTasks.filter(t => t.status === 'doing');
  const doneTasks = filteredTasks.filter(t => t.status === 'done');

  const moveTaskStatus = async (taskId: string, newStatus: TaskStatus) => {
    await db.tasks.update(taskId, {
      status: newStatus,
      completedAt: newStatus === 'done' ? new Date().toISOString() : undefined,
    });
  };

  const handleDropOnColumn = async (targetStatus: TaskStatus) => {
    if (draggedTaskId) {
      await moveTaskStatus(draggedTaskId, targetStatus);
    }
    setDraggedTaskId(null);
    setDragOverColumn(null);
  };

  const deleteTask = async (taskId: string) => {
    await db.tasks.delete(taskId);
  };

  const handleAddSubtask = async (taskId: string) => {
    if (!newSubtaskTitle.trim()) return;
    const task = await db.tasks.get(taskId);
    if (!task) return;
    const updatedSubtasks = [
      ...task.subtasks,
      { id: `st-${Date.now()}`, title: newSubtaskTitle.trim(), completed: false },
    ];
    await db.tasks.update(taskId, { subtasks: updatedSubtasks });
    setNewSubtaskTitle('');
  };

  const toggleSubtask = async (taskId: string, subtaskId: string) => {
    const task = await db.tasks.get(taskId);
    if (!task) return;
    const updated = task.subtasks.map(st =>
      st.id === subtaskId ? { ...st, completed: !st.completed } : st
    );
    await db.tasks.update(taskId, { subtasks: updated });
  };

  const handleNaturalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!naturalInput.trim()) return;
    const parsed = parseNaturalLanguageTask(naturalInput);
    const score = computeTaskPriorityScore({
      priority: parsed.priority,
      deadline: parsed.deadline,
      estimatedMinutes: parsed.estimatedMinutes,
    });
    await db.tasks.add({
      id: `task-${Date.now()}`,
      title: parsed.title,
      priority: parsed.priority,
      status: 'todo',
      deadline: parsed.deadline,
      estimatedMinutes: parsed.estimatedMinutes,
      category: parsed.category,
      subtasks: [],
      priorityScore: score,
      createdAt: new Date().toISOString(),
    });
    setNaturalInput('');
  };

  const startFocusOnTask = (task: Task) => {
    setActiveFocusTaskId(task.id);
    setIsFocusRunning(true);
    db.tasks.update(task.id, { status: 'doing' });
    setActiveTab('focus');
  };

  const renderTaskCard = (task: Task) => {
    const risk = evaluateDeadlineRisk(task);
    const isExpanded = expandedTaskId === task.id;
    const isDragging = draggedTaskId === task.id;

    return (
      <div
        key={task.id}
        draggable
        onDragStart={() => setDraggedTaskId(task.id)}
        onDragEnd={() => {
          setDraggedTaskId(null);
          setDragOverColumn(null);
        }}
        className={`p-4 rounded-xl bg-slate-900 border transition shadow-sm space-y-3 cursor-grab active:cursor-grabbing ${
          isDragging ? 'opacity-50 border-indigo-500 scale-[0.98]' : 'border-slate-800 hover:border-slate-700'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <GripVertical className="w-3.5 h-3.5 text-slate-600 mt-0.5 shrink-0" />
            <button
              onClick={() => moveTaskStatus(task.id, task.status === 'done' ? 'todo' : 'done')}
              className="mt-0.5 text-slate-500 hover:text-emerald-400 transition shrink-0"
            >
              {task.status === 'done' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <Circle className="w-4 h-4" />
              )}
            </button>
            <div>
              <h4 className={`text-xs font-bold leading-tight ${task.status === 'done' ? 'line-through text-slate-500' : 'text-slate-100'}`}>
                {task.title}
              </h4>
              {task.notes && (
                <p className="mt-1 text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                  {task.notes}
                </p>
              )}
            </div>
          </div>

          <button
            onClick={() => deleteTask(task.id)}
            className="text-slate-500 hover:text-rose-400 p-1 rounded shrink-0"
            title="Delete task"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Metadata Strip */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="font-semibold text-slate-300">{task.category}</span>
          <span aria-hidden="true">·</span>
          <span className={`font-mono ${
            task.priority === 'high' ? 'text-rose-400' : task.priority === 'medium' ? 'text-amber-400' : 'text-emerald-400'
          }`}>
            {task.priority === 'high' ? '🔴 High' : task.priority === 'medium' ? '🟡 Medium' : '🟢 Low'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{task.estimatedMinutes}m est</span>
          {task.priorityScore && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-indigo-400">{task.priorityScore} pts</span>
            </>
          )}
        </div>

        {/* Deadline Risk Badge */}
        {risk.isRisky && (
          <div className={`p-2 rounded-lg text-[11px] font-medium flex items-center gap-1.5 ${
            risk.riskLevel === 'critical' ? 'bg-rose-950/60 border border-rose-800/50 text-rose-300' : 'bg-amber-950/60 border border-amber-800/50 text-amber-300'
          }`}>
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{risk.riskMessage}</span>
          </div>
        )}

        {/* Subtasks Progress */}
        {task.subtasks.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
              <span>Subtasks</span>
              <span>{task.subtasks.filter(s => s.completed).length}/{task.subtasks.length}</span>
            </div>
            <div className="space-y-1">
              {task.subtasks.map(st => (
                <div key={st.id} className="flex items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={st.completed}
                    onChange={() => toggleSubtask(task.id, st.id)}
                    className="rounded bg-slate-950 border-slate-700 text-indigo-600"
                  />
                  <span className={st.completed ? 'line-through text-slate-500' : ''}>{st.title}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Expansion for adding subtask */}
        {isExpanded && (
          <div className="pt-2 border-t border-slate-800 flex gap-1.5">
            <input
              type="text"
              value={newSubtaskTitle}
              onChange={(e) => setNewSubtaskTitle(e.target.value)}
              placeholder="Add subtask..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-xs text-slate-200 focus:outline-none"
            />
            <button
              onClick={() => handleAddSubtask(task.id)}
              className="px-2 py-1 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 rounded text-white"
            >
              Add
            </button>
          </div>
        )}

        {/* Bottom Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-[11px]">
          <div className="flex items-center gap-1">
            {task.status !== 'todo' && (
              <button
                onClick={() => moveTaskStatus(task.id, 'todo')}
                className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
              >
                ← To-do
              </button>
            )}
            {task.status !== 'doing' && (
              <button
                onClick={() => moveTaskStatus(task.id, 'doing')}
                className="px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 hover:bg-indigo-900 border border-indigo-800/40"
              >
                {task.status === 'done' ? '← Doing' : 'Doing →'}
              </button>
            )}
            {task.status !== 'done' && (
              <button
                onClick={() => moveTaskStatus(task.id, 'done')}
                className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 hover:bg-emerald-900 border border-emerald-800/40"
              >
                Done ✓
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}
              className="text-slate-400 hover:text-slate-200 text-[11px]"
            >
              {isExpanded ? 'Close' : '+ Subtask'}
            </button>

            {task.status !== 'done' && (
              <button
                onClick={() => startFocusOnTask(task)}
                className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Focus</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Top Header & Fast Natural Language Add */}
      <div className="p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-100">Task Manager & Kanban Board</h1>
              <p className="text-xs text-slate-400">
                Drag cards between columns · Auto priority scoring & deadline risk detection
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => resetTasksSection()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg hover:bg-rose-900/60 transition"
              title="Reset all tasks to To-do"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none"
            >
              <option value="All">All Categories</option>
              <option value="Study">Study</option>
              <option value="Work">Work</option>
              <option value="Health">Health</option>
              <option value="Personal">Personal</option>
              <option value="Freelance">Freelance</option>
            </select>

            <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5">
              <button
                onClick={() => setViewMode('kanban')}
                className={`p-1.5 rounded text-xs ${viewMode === 'kanban' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                title="Kanban Board"
              >
                <Kanban className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded text-xs ${viewMode === 'list' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                title="List View"
              >
                <ListFilter className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Natural Language Quick Add Bar */}
        <form onSubmit={handleNaturalSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={naturalInput}
              onChange={(e) => setNaturalInput(e.target.value)}
              placeholder="Quick add: 'Finish SQL assignment tomorrow 6pm, 2h, high'..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <button
            type="submit"
            className="flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-sm transition shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Task</span>
          </button>
        </form>
      </div>

      {/* Kanban Board View with Drag-and-Drop Drop Zones */}
      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Column 1: To-do */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverColumn('todo');
            }}
            onDragLeave={() => setDragOverColumn(null)}
            onDrop={() => handleDropOnColumn('todo')}
            className={`space-y-3 p-3 rounded-2xl border transition ${
              dragOverColumn === 'todo' ? 'bg-indigo-950/20 border-indigo-500/50' : 'bg-transparent border-transparent'
            }`}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-800 px-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-500" />
                <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">To-Do ({todoTasks.length})</h3>
              </div>
            </div>
            <div className="space-y-3 min-h-[200px]">
              {todoTasks.map(renderTaskCard)}
              {todoTasks.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                  Drop tasks here
                </div>
              )}
            </div>
          </div>

          {/* Column 2: Doing */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverColumn('doing');
            }}
            onDragLeave={() => setDragOverColumn(null)}
            onDrop={() => handleDropOnColumn('doing')}
            className={`space-y-3 p-3 rounded-2xl border transition ${
              dragOverColumn === 'doing' ? 'bg-indigo-950/20 border-indigo-500/50' : 'bg-transparent border-transparent'
            }`}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-800 px-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">In Progress ({doingTasks.length})</h3>
              </div>
            </div>
            <div className="space-y-3 min-h-[200px]">
              {doingTasks.map(renderTaskCard)}
              {doingTasks.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                  Drop tasks here to start
                </div>
              )}
            </div>
          </div>

          {/* Column 3: Done */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverColumn('done');
            }}
            onDragLeave={() => setDragOverColumn(null)}
            onDrop={() => handleDropOnColumn('done')}
            className={`space-y-3 p-3 rounded-2xl border transition ${
              dragOverColumn === 'done' ? 'bg-emerald-950/20 border-emerald-500/50' : 'bg-transparent border-transparent'
            }`}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-800 px-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Completed ({doneTasks.length})</h3>
              </div>
            </div>
            <div className="space-y-3 min-h-[200px]">
              {doneTasks.map(renderTaskCard)}
              {doneTasks.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                  Drop completed tasks here
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* List View */
        <div className="p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-3">
          {filteredTasks.map(renderTaskCard)}
        </div>
      )}
    </div>
  );
};
