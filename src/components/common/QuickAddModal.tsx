import React, { useState } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { db } from '../../db';
import { parseNaturalLanguageTask, computeTaskPriorityScore } from '../../utils/priorityScorer';
import { Plus, X, Sparkles, Calendar, Clock, RotateCcw, Layers, FileText, CheckSquare } from 'lucide-react';
import { Priority, Category, BlockType } from '../../types';

export const QuickAddModal: React.FC = () => {
  const { isQuickAddOpen, setIsQuickAddOpen, activeProfileId } = useAppStore();
  const [mode, setMode] = useState<'task' | 'block' | 'note'>('task');

  // Task state
  const [nlInput, setNlInput] = useState('');
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [category, setCategory] = useState<Category>('Study');
  const [estimatedMinutes, setEstimatedMinutes] = useState(60);
  const [deadline, setDeadline] = useState('');
  const [notes, setNotes] = useState('');

  // Routine Block state
  const [blockTitle, setBlockTitle] = useState('');
  const [blockStart, setBlockStart] = useState('09:00');
  const [blockEnd, setBlockEnd] = useState('10:30');
  const [blockType, setBlockType] = useState<BlockType>('study');
  const [blockPriority, setBlockPriority] = useState<Priority>('high');

  // Quick Note state
  const [noteTitle, setNoteTitle] = useState('');
  const [noteScope, setNoteScope] = useState<'semester' | 'other'>('semester');
  const [noteYear, setNoteYear] = useState('Year 1');
  const [noteSemester, setNoteSemester] = useState('Sem 1');
  const [noteCategory, setNoteCategory] = useState('');
  const [noteContent, setNoteContent] = useState('');

  if (!isQuickAddOpen) return null;

  const handleResetForm = () => {
    setNlInput('');
    setTitle('');
    setPriority('medium');
    setCategory('Study');
    setEstimatedMinutes(60);
    setDeadline('');
    setNotes('');
    setBlockTitle('');
    setBlockStart('09:00');
    setBlockEnd('10:30');
    setBlockType('study');
    setBlockPriority('high');
    setNoteTitle('');
    setNoteScope('semester');
    setNoteYear('Year 1');
    setNoteSemester('Sem 1');
    setNoteCategory('');
    setNoteContent('');
  };

  const handleApplyNL = () => {
    if (!nlInput.trim()) return;
    const parsed = parseNaturalLanguageTask(nlInput);
    setTitle(parsed.title);
    setPriority(parsed.priority);
    setCategory(parsed.category);
    setEstimatedMinutes(parsed.estimatedMinutes);
    if (parsed.deadline) {
      setDeadline(parsed.deadline.slice(0, 16));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === 'task') {
      if (!title.trim()) return;
      const priorityScore = computeTaskPriorityScore({
        priority,
        deadline: deadline ? new Date(deadline).toISOString() : undefined,
        estimatedMinutes,
      });

      await db.tasks.add({
        id: `task-${Date.now()}`,
        title: title.trim(),
        priority,
        status: 'todo',
        deadline: deadline ? new Date(deadline).toISOString() : undefined,
        estimatedMinutes,
        category,
        notes: notes.trim() || undefined,
        subtasks: [],
        priorityScore,
        createdAt: new Date().toISOString(),
      });
    } else if (mode === 'block') {
      if (!blockTitle.trim()) return;
      await db.blocks.add({
        id: `blk-${Date.now()}`,
        profileId: activeProfileId,
        title: blockTitle.trim(),
        startTime: blockStart,
        endTime: blockEnd,
        type: blockType,
        priority: blockPriority,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        isFlexible: true,
      });
    } else if (mode === 'note') {
      if (!noteTitle.trim()) return;
      const nowIso = new Date().toISOString();
      const subj =
        noteCategory.trim() ||
        (noteScope === 'semester' ? 'General Subject' : 'Other / Self-Study');
      await db.notes.add({
        id: `note-${Date.now()}`,
        title: noteTitle.trim(),
        content: noteContent.trim() || `# ${noteTitle.trim()}\n\n`,
        type: 'standard',
        noteScope,
        academicYear: noteScope === 'semester' ? noteYear : undefined,
        semester: noteScope === 'semester' ? noteSemester : undefined,
        subjectName: subj,
        tags: [subj],
        pinned: false,
        archived: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    handleResetForm();
    setIsQuickAddOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-2xl bg-[#0f172a] border border-slate-700/80 p-6 shadow-2xl relative">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Plus className="w-4 h-4 text-indigo-400" />
            <h2 className="text-base font-semibold text-slate-100">Quick Add Command Center</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetForm}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition"
              title="Reset fields"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
            <button
              onClick={() => setIsQuickAddOpen(false)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Selector Tabs */}
        <div className="grid grid-cols-3 gap-2 mt-4 p-1 rounded-xl bg-slate-900 border border-slate-800">
          <button
            type="button"
            onClick={() => setMode('task')}
            className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              mode === 'task'
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Task</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('block')}
            className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              mode === 'block'
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Routine Block</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('note')}
            className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              mode === 'note'
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Quick Note</span>
          </button>
        </div>

        {mode === 'task' && (
          <div className="mt-4 p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                Natural Language Quick Parse
              </span>
              <span className="text-[10px] text-slate-500 font-mono">
                e.g., "Finish SQL lab tomorrow 6pm, 2h, high"
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={nlInput}
                onChange={(e) => setNlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplyNL();
                  }
                }}
                placeholder="Type sentence and press parse..."
                className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={handleApplyNL}
                className="px-3 py-1.5 text-xs font-semibold text-indigo-300 bg-indigo-950/80 border border-indigo-500/30 rounded-lg hover:bg-indigo-900 transition whitespace-nowrap"
              >
                Parse
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {mode === 'task' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Task Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="What needs to get done?"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="high">🔴 High Priority</option>
                    <option value="medium">🟡 Medium Priority</option>
                    <option value="low">🟢 Low Priority</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Study">Study (Bootcamp / Code)</option>
                    <option value="Work">Work / Project</option>
                    <option value="Health">Health & Fitness</option>
                    <option value="Personal">Personal</option>
                    <option value="Freelance">Freelance</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-400" />
                    <span>Estimate (Minutes)</span>
                  </label>
                  <input
                    type="number"
                    min="5"
                    step="5"
                    value={estimatedMinutes}
                    onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    <span>Deadline</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Notes / Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Key sub-deliverables or reference links..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </>
          )}

          {mode === 'block' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Routine Block Title
                </label>
                <input
                  type="text"
                  required
                  value={blockTitle}
                  onChange={(e) => setBlockTitle(e.target.value)}
                  placeholder="e.g., PyTorch Deep Work Sprint"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={blockStart}
                    onChange={(e) => setBlockStart(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={blockEnd}
                    onChange={(e) => setBlockEnd(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Block Type
                  </label>
                  <select
                    value={blockType}
                    onChange={(e) => setBlockType(e.target.value as BlockType)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="study">Study / Deep Work</option>
                    <option value="college/work">College / Work</option>
                    <option value="exercise">Exercise / Health</option>
                    <option value="meals">Meals / Nutrition</option>
                    <option value="entertainment">Entertainment / Recovery</option>
                    <option value="buffer">Buffer / Custom</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={blockPriority}
                    onChange={(e) => setBlockPriority(e.target.value as Priority)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {mode === 'note' && (
            <>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-900 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setNoteScope('semester')}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                    noteScope === 'semester'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Semester Subject
                </button>
                <button
                  type="button"
                  onClick={() => setNoteScope('other')}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                    noteScope === 'other'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Other (Non-Sem)
                </button>
              </div>

              {noteScope === 'semester' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Year</label>
                    <select
                      value={noteYear}
                      onChange={(e) => setNoteYear(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="Year 1">Year 1</option>
                      <option value="Year 2">Year 2</option>
                      <option value="Year 3">Year 3</option>
                      <option value="Year 4">Year 4</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Semester</label>
                    <select
                      value={noteSemester}
                      onChange={(e) => setNoteSemester(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                    >
                      {['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Sem 6', 'Sem 7', 'Sem 8'].map(
                        (s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Note Title
                  </label>
                  <input
                    type="text"
                    required
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder="e.g., Unit 3 Notes"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {noteScope === 'semester' ? 'Semester Subject' : 'Other Subject'}
                  </label>
                  <input
                    type="text"
                    required
                    value={noteCategory}
                    onChange={(e) => setNoteCategory(e.target.value)}
                    placeholder={
                      noteScope === 'semester' ? 'e.g., DBMS, OS' : 'e.g., AI Bootcamp'
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Markdown Content
                </label>
                <textarea
                  rows={4}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Write markdown notes, code snippets, or takeaways..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 font-mono placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={() => setIsQuickAddOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-slate-200 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm transition"
            >
              {mode === 'task'
                ? 'Add Task'
                : mode === 'block'
                ? 'Add Routine Block'
                : 'Save Quick Note'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
