import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, resetRoutineBlocksSection } from '../db';
import { useAppStore } from '../store/useAppStore';
import { RoutineBlock, BlockType, Priority } from '../types';
import {
  timeToMinutes,
  minutesToTime,
  calculateAdaptiveReschedule,
} from '../utils/adaptiveRescheduler';
import { AdaptiveRescheduleCard } from '../components/common/AdaptiveRescheduleCard';
import {
  Clock,
  Plus,
  Sparkles,
  Trash2,
  AlertCircle,
  Check,
  RotateCcw,
  Bot,
  Edit3,
  Layers,
} from 'lucide-react';
import { SEED_PROFILES } from '../db/seedBootcamp';

export const RoutineView: React.FC = () => {
  const {
    activeProfileId,
    setActiveProfileId,
    setActiveRescheduleProposal,
  } = useAppStore();

  const [isAiPlannerOpen, setIsAiPlannerOpen] = useState(false);
  const [plannerPrompt, setPlannerPrompt] = useState('');
  const [isPlanning, setIsPlanning] = useState(false);
  const [plannerResult, setPlannerResult] = useState<any>(null);

  // Add / Edit block modal state
  const [isAddBlockOpen, setIsAddBlockOpen] = useState(false);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<BlockType>('study');
  const [newStart, setNewStart] = useState('09:00');
  const [newEnd, setNewEnd] = useState('10:30');
  const [newPriority, setNewPriority] = useState<Priority>('medium');
  const [newFlexible, setNewFlexible] = useState(true);

  // Create Personal Routine inline modal state
  const [isCreateProfileOpen, setIsCreateProfileOpen] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profileDesc, setProfileDesc] = useState('');
  const [startBlankRoutine, setStartBlankRoutine] = useState(true);

  const routines = useLiveQuery(() => db.routines.toArray(), []);
  const profileList = routines && routines.length > 0 ? routines : SEED_PROFILES;

  const blocks =
    useLiveQuery(
      () => db.blocks.where('profileId').equals(activeProfileId).toArray(),
      [activeProfileId]
    ) || [];

  const sortedBlocks = [...blocks].sort(
    (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
  );

  // Shift block time by +/- 15 mins
  const shiftBlock = async (block: RoutineBlock, deltaMins: number) => {
    const s = Math.max(0, Math.min(1410, timeToMinutes(block.startTime) + deltaMins));
    const e = Math.max(15, Math.min(1440, timeToMinutes(block.endTime) + deltaMins));
    await db.blocks.update(block.id, {
      startTime: minutesToTime(s),
      endTime: minutesToTime(e),
    });
  };

  // Resize block duration by +/- 15 mins
  const resizeBlock = async (block: RoutineBlock, deltaMins: number) => {
    const s = timeToMinutes(block.startTime);
    const currDur = timeToMinutes(block.endTime) - s;
    const newDur = Math.max(15, currDur + deltaMins);
    await db.blocks.update(block.id, {
      endTime: minutesToTime(s + newDur),
    });
  };

  // Delete block
  const deleteBlock = async (id: string) => {
    await db.blocks.delete(id);
  };

  // Clear all blocks for current routine (Start Blank)
  const clearAllBlocksForCurrentProfile = async () => {
    const keys = await db.blocks.where('profileId').equals(activeProfileId).primaryKeys();
    await db.blocks.bulkDelete(keys);
  };

  // Open modal for New Block
  const openAddBlockModal = () => {
    setEditingBlockId(null);
    setNewTitle('');
    setNewType('study');
    setNewStart('09:00');
    setNewEnd('10:30');
    setNewPriority('medium');
    setNewFlexible(true);
    setIsAddBlockOpen(true);
  };

  // Open modal to Edit Existing Block
  const openEditBlockModal = (block: RoutineBlock) => {
    setEditingBlockId(block.id);
    setNewTitle(block.title);
    setNewType(block.type);
    setNewStart(block.startTime);
    setNewEnd(block.endTime);
    setNewPriority(block.priority);
    setNewFlexible(block.isFlexible);
    setIsAddBlockOpen(true);
  };

  // Save (Add or Update) block
  const handleSaveBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    if (editingBlockId) {
      await db.blocks.update(editingBlockId, {
        title: newTitle.trim(),
        type: newType,
        startTime: newStart,
        endTime: newEnd,
        priority: newPriority,
        isFlexible: newFlexible,
      });
    } else {
      await db.blocks.add({
        id: `b-${Date.now()}`,
        profileId: activeProfileId,
        title: newTitle.trim(),
        type: newType,
        startTime: newStart,
        endTime: newEnd,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        priority: newPriority,
        isFlexible: newFlexible,
      });
    }

    setNewTitle('');
    setEditingBlockId(null);
    setIsAddBlockOpen(false);
  };

  // Create a brand new Personal Routine Profile
  const handleCreatePersonalRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileName.trim()) return;
    const newId = `routine-${Date.now()}`;
    await db.routines.add({
      id: newId,
      name: profileName.trim(),
      description: profileDesc.trim() || 'My custom personal routine',
      color: '#10b981',
    });

    if (!startBlankRoutine) {
      await db.blocks.bulkPut(
        sortedBlocks.map((b, idx) => ({
          ...b,
          id: `${newId}-b-${idx}`,
          profileId: newId,
        }))
      );
    }

    setActiveProfileId(newId);
    setProfileName('');
    setProfileDesc('');
    setIsCreateProfileOpen(false);
  };

  // Simulate missed block adaptive rescheduling
  const triggerAdaptiveRescheduleSimulation = () => {
    const studyBlock = sortedBlocks.find((b) => b.type === 'study') || sortedBlocks[0];
    if (!studyBlock) return;
    const proposal = calculateAdaptiveReschedule(studyBlock, sortedBlocks, 14 * 60);
    setActiveRescheduleProposal(proposal);
  };

  // Execute AI Planner
  const handleRunAiPlanner = async () => {
    if (!plannerPrompt.trim()) return;
    setIsPlanning(true);
    try {
      const res = await fetch('/api/ai/planner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: plannerPrompt,
          currentBlocks: sortedBlocks,
          profileName: activeProfileId,
        }),
      });
      const data = await res.json();
      setPlannerResult(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsPlanning(false);
    }
  };

  // Apply AI Planner proposal
  const handleApplyAiPlan = async () => {
    if (!plannerResult?.blocks) return;
    const currentIds = sortedBlocks.map((b) => b.id);
    await db.blocks.bulkDelete(currentIds);
    const newItems: RoutineBlock[] = plannerResult.blocks.map((b: any, idx: number) => ({
      id: `ai-${Date.now()}-${idx}`,
      profileId: activeProfileId,
      title: b.title,
      type: b.type || 'study',
      startTime: b.startTime,
      endTime: b.endTime,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      priority: b.priority || 'medium',
      isFlexible: !!b.isFlexible,
    }));
    await db.blocks.bulkPut(newItems);
    setPlannerResult(null);
    setIsAiPlannerOpen(false);
  };

  const getBlockBg = (type: BlockType) => {
    switch (type) {
      case 'study': return 'border-indigo-500/40 bg-indigo-950/40 text-indigo-200';
      case 'college/work': return 'border-sky-500/40 bg-sky-950/40 text-sky-200';
      case 'exercise': return 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200';
      case 'wake-up': return 'border-amber-500/40 bg-amber-950/40 text-amber-200';
      case 'meals': return 'border-orange-500/40 bg-orange-950/40 text-orange-200';
      case 'entertainment': return 'border-purple-500/40 bg-purple-950/40 text-purple-200';
      case 'sleep': return 'border-slate-600/40 bg-slate-900/60 text-slate-300';
      default: return 'border-slate-700 bg-slate-900/40 text-slate-300';
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      <AdaptiveRescheduleCard />

      {/* Routine Controls & Profile Bar */}
      <div className="flex flex-col gap-4 p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-100">
                Routine Timeline & Personal Routine Builder
              </h1>
              <p className="text-xs text-slate-400">
                Create your own personal routine, add/edit time blocks, or let the AI Planner build your schedule
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsCreateProfileOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-200 bg-emerald-950/70 border border-emerald-500/40 rounded-lg hover:bg-emerald-900 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Personal Routine</span>
            </button>

            <button
              onClick={() => setIsAiPlannerOpen(!isAiPlannerOpen)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-200 bg-indigo-950/60 border border-indigo-500/30 rounded-lg hover:bg-indigo-900 transition"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>AI Planner</span>
            </button>

            <button
              onClick={triggerAdaptiveRescheduleSimulation}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-300 bg-amber-950/60 border border-amber-500/30 rounded-lg hover:bg-amber-900 transition"
              title="Simulate missed block to see plain-English adaptive schedule explanation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Simulate Missed Block</span>
            </button>

            <button
              onClick={() => resetRoutineBlocksSection(activeProfileId)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg hover:bg-rose-900/60 transition"
              title="Reset timeline blocks to default template"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            <button
              onClick={openAddBlockModal}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Time Block</span>
            </button>
          </div>
        </div>

        {/* Profile Switcher Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            {profileList.map((p) => (
              <button
                key={p.id}
                onClick={() => setActiveProfileId(p.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 border ${
                  activeProfileId === p.id
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: p.color || '#6366f1' }}
                />
                <span>{p.name}</span>
              </button>
            ))}
          </div>

          <button
            onClick={clearAllBlocksForCurrentProfile}
            className="text-[11px] font-medium text-slate-400 hover:text-rose-400 transition"
          >
            Clear All Blocks (Start Blank)
          </button>
        </div>
      </div>

      {/* AI Planner Natural Language Drawer */}
      {isAiPlannerOpen && (
        <div className="p-6 rounded-2xl bg-gradient-to-r from-indigo-50 via-white to-emerald-50 dark:from-slate-900 dark:via-indigo-950/30 dark:to-slate-900 border border-indigo-200 dark:border-indigo-500/30 shadow-md dark:shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-slate-100">
                AI Schedule Planner (Preview Before Applying)
              </h3>
            </div>
            <span className="text-xs text-slate-400 font-mono">Profile: {activeProfileId}</span>
          </div>

          <p className="text-xs text-slate-300">
            Tell the AI your day constraints in plain English. For example:{' '}
            <span className="text-emerald-300 italic">
              "I have college 10–5, want 1 hour gym at 6pm, and 2 hours for Python tonight."
            </span>{' '}
            It will generate your personal schedule and show a preview before applying.
          </p>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={plannerPrompt}
              onChange={(e) => setPlannerPrompt(e.target.value)}
              placeholder="e.g., Wake up at 7am, college 10–5, gym at 6pm, and 2 hours for Python study..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 min-w-0"
            />
            <button
              onClick={handleRunAiPlanner}
              disabled={isPlanning}
              className="px-5 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl shadow-sm transition whitespace-nowrap"
            >
              {isPlanning ? 'Analyzing...' : 'Generate Plan'}
            </button>
          </div>

          {/* AI Plan Preview */}
          {plannerResult && (
            <div className="mt-4 p-4 rounded-xl bg-slate-950 border border-indigo-500/40 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-indigo-300">
                  Proposed Daily Schedule Preview
                </span>
                <span className="text-xs text-emerald-400">
                  {plannerResult.blocks?.length} blocks formulated
                </span>
              </div>

              <p className="text-xs text-slate-300 italic">{plannerResult.reasoning}</p>

              {plannerResult.conflictsDetected?.length > 0 && (
                <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-800/40 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>Conflicts Detected:</span>
                  </div>
                  {plannerResult.conflictsDetected.map((c: string, idx: number) => (
                    <p key={idx} className="text-xs text-rose-200 ml-5">
                      • {c}
                    </p>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {plannerResult.blocks?.map((b: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs"
                  >
                    <div className="font-mono text-[11px] text-emerald-400 font-semibold">
                      {b.startTime} – {b.endTime}
                    </div>
                    <div className="font-semibold text-slate-200 mt-0.5">{b.title}</div>
                    <div className="text-[10px] text-slate-400 capitalize">
                      {b.type} · Priority: {b.priority}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={() => setPlannerResult(null)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200"
                >
                  Discard
                </button>
                <button
                  onClick={handleApplyAiPlan}
                  className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow-sm"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Confirm & Apply to Schedule</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Vertical 24-Hour Timeline */}
      <div className="p-6 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-3">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
            Daily Time Blocks ({sortedBlocks.length} Scheduled)
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-mono">15-min snap resolution</span>
            <button
              onClick={() => resetRoutineBlocksSection(activeProfileId)}
              className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium text-rose-300 bg-rose-950/50 border border-rose-500/30 hover:bg-rose-900/60 transition"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {sortedBlocks.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-300">
              Your personal routine timeline is currently empty.
            </p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Click <strong>+ Add Time Block</strong> to add your wake-up, study, work, gym, or meal blocks, or open the <strong>AI Planner</strong> to generate a full schedule.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={openAddBlockModal}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 transition"
              >
                + Add First Time Block
              </button>
              <button
                onClick={() => setIsAiPlannerOpen(true)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-emerald-300 bg-emerald-950/60 border border-emerald-500/30 hover:bg-emerald-900 transition"
              >
                Build with AI Planner
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {sortedBlocks.map((block) => {
              const startM = timeToMinutes(block.startTime);
              const endM = timeToMinutes(block.endTime);
              const durationMins = endM >= startM ? endM - startM : 1440 - startM + endM;
              const styleClasses = getBlockBg(block.type);

              return (
                <div
                  key={block.id}
                  className={`flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl border transition-all min-w-0 ${styleClasses}`}
                >
                  {/* Block Info */}
                  <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0">
                    <div className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-black/40 border border-white/10 shrink-0 whitespace-nowrap">
                      {block.startTime} – {block.endTime}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-bold text-slate-100 break-words">{block.title}</h4>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400 mt-0.5">
                        <span className="capitalize">{block.type}</span>
                        <span>·</span>
                        <span className="font-mono">{durationMins} min</span>
                        <span>·</span>
                        <span className="capitalize">{block.priority} priority</span>
                        {block.isFlexible && (
                          <>
                            <span>·</span>
                            <span className="text-emerald-400">Adaptive/Flexible</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Micro Actions: Edit, Shift time (+/- 15m), Resize duration (+/- 15m), Delete */}
                  <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-end lg:self-center shrink-0">
                    <button
                      onClick={() => openEditBlockModal(block)}
                      className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-200 bg-black/40 hover:bg-white/10 border border-white/10 rounded-lg transition"
                      title="Edit block details"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>

                    <div className="flex items-center bg-black/40 rounded-lg border border-white/10 p-0.5">
                      <button
                        onClick={() => shiftBlock(block, -15)}
                        className="px-2 py-1 text-[11px] font-mono text-slate-300 hover:text-white hover:bg-white/10 rounded transition"
                        title="Shift 15m earlier"
                      >
                        -15m
                      </button>
                      <button
                        onClick={() => shiftBlock(block, 15)}
                        className="px-2 py-1 text-[11px] font-mono text-slate-300 hover:text-white hover:bg-white/10 rounded transition"
                        title="Shift 15m later"
                      >
                        +15m
                      </button>
                    </div>

                    <div className="flex items-center bg-black/40 rounded-lg border border-white/10 p-0.5">
                      <button
                        onClick={() => resizeBlock(block, -15)}
                        className="px-2 py-1 text-[11px] font-mono text-slate-300 hover:text-white hover:bg-white/10 rounded transition"
                        title="Shrink block 15m"
                      >
                        -Dur
                      </button>
                      <button
                        onClick={() => resizeBlock(block, 15)}
                        className="px-2 py-1 text-[11px] font-mono text-slate-300 hover:text-white hover:bg-white/10 rounded transition"
                        title="Extend block 15m"
                      >
                        +Dur
                      </button>
                    </div>

                    <button
                      onClick={() => deleteBlock(block.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 rounded-lg transition"
                      title="Delete block"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Custom Block Modal */}
      {isAddBlockOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-[#0f172a] border border-slate-700 p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-100 pb-3 border-b border-slate-800">
              {editingBlockId ? 'Edit Routine Time Block' : 'Add Routine Time Block'}
            </h3>
            <form onSubmit={handleSaveBlock} className="mt-4 space-y-3">
              <div>
                <label className="text-xs text-slate-300 block mb-1">Block Title</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Morning Gym, Python Deep Study, Lunch..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Category / Type</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as BlockType)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="study">Study</option>
                    <option value="college/work">College / Work</option>
                    <option value="exercise">Exercise</option>
                    <option value="meals">Meals</option>
                    <option value="entertainment">Entertainment</option>
                    <option value="wake-up">Wake-up</option>
                    <option value="sleep">Sleep</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs text-slate-300 block mb-1">Priority</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as Priority)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Start Time</label>
                  <input
                    type="time"
                    value={newStart}
                    onChange={(e) => setNewStart(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-300 block mb-1">End Time</label>
                  <input
                    type="time"
                    value={newEnd}
                    onChange={(e) => setNewEnd(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="flexible"
                  checked={newFlexible}
                  onChange={(e) => setNewFlexible(e.target.checked)}
                  className="rounded text-indigo-600 bg-slate-900 border-slate-700"
                />
                <label htmlFor="flexible" className="text-xs text-slate-300">
                  Allow adaptive rescheduling to shorten/shift this block if needed
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddBlockOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg"
                >
                  {editingBlockId ? 'Update Block' : 'Save Block'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create New Personal Routine Modal */}
      {isCreateProfileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-[#0f172a] border border-slate-700 p-6 shadow-2xl">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
              <Layers className="w-4 h-4 text-emerald-400" />
              <h3 className="text-base font-bold text-slate-100">
                Create Your Personal Routine
              </h3>
            </div>
            <form onSubmit={handleCreatePersonalRoutine} className="mt-4 space-y-4">
              <div>
                <label className="text-xs text-slate-300 block mb-1">Routine Name</label>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="e.g., My Daily Routine, Weekend Schedule..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs text-slate-300 block mb-1">Description</label>
                <input
                  type="text"
                  value={profileDesc}
                  onChange={(e) => setProfileDesc(e.target.value)}
                  placeholder="e.g., Custom schedule tailored to my classes and study hours"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs text-slate-300 block">Starting Time Blocks</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStartBlankRoutine(true)}
                    className={`p-2.5 rounded-xl border text-xs font-semibold text-left transition ${
                      startBlankRoutine
                        ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="font-bold">Start Blank</div>
                    <div className="text-[10px] opacity-80">Build from scratch</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStartBlankRoutine(false)}
                    className={`p-2.5 rounded-xl border text-xs font-semibold text-left transition ${
                      !startBlankRoutine
                        ? 'bg-indigo-950/60 border-indigo-500 text-indigo-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="font-bold">Copy Current</div>
                    <div className="text-[10px] opacity-80">Duplicate & customize</div>
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateProfileOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg"
                >
                  Create & Switch Routine
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
