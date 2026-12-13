import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import { useAppStore } from '../../store/useAppStore';
import { PWAInstallButton } from '../common/PWAInstallButton';
import {
  Compass,
  Plus,
  Search,
  Layers,
  Settings,
  Edit3,
  Trash2,
  Check,
  X,
  Lock,
  Sparkles,
  ChevronDown,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react';
import { SEED_PROFILES } from '../../db/seedBootcamp';

interface HeaderProps {
  onOpenMobileMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = () => {
  const {
    activeTab,
    setActiveTab,
    activeProfileId,
    setActiveProfileId,
    searchQuery,
    setSearchQuery,
    setIsWhatNowOpen,
    setIsQuickAddOpen,
    setIsCommandPaletteOpen,
    setIsPasscodeLocked,
    themeMode,
    setThemeMode,
  } = useAppStore();

  const cycleThemeMode = () => {
    if (themeMode === 'indigo-dark') setThemeMode('oled-black');
    else if (themeMode === 'oled-black') setThemeMode('light');
    else setThemeMode('indigo-dark');
  };

  const routines = useLiveQuery(() => db.routines.toArray(), []);
  const profileList = routines && routines.length > 0 ? routines : SEED_PROFILES;
  const currentProfile =
    profileList.find((p) => p.id === activeProfileId) || profileList[0] || SEED_PROFILES[0];

  // Routine Edit & Create Modal State
  const [isRoutineEditorOpen, setIsRoutineEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<'edit' | 'create'>('edit');
  const [routineName, setRoutineName] = useState('');
  const [routineDesc, setRoutineDesc] = useState('');
  const [routineColor, setRoutineColor] = useState('#6366f1');
  const [startBlank, setStartBlank] = useState(true);
  const [savedNotice, setSavedNotice] = useState('');

  const openRoutineEditor = (mode: 'edit' | 'create') => {
    setEditorMode(mode);
    if (mode === 'edit' && currentProfile) {
      setRoutineName(currentProfile.name);
      setRoutineDesc(currentProfile.description);
      setRoutineColor(currentProfile.color || '#6366f1');
    } else {
      setRoutineName('');
      setRoutineDesc('My custom personal daily schedule');
      setRoutineColor('#10b981');
      setStartBlank(true);
    }
    setIsRoutineEditorOpen(true);
  };

  const handleSaveRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineName.trim()) return;

    if (editorMode === 'edit' && currentProfile) {
      await db.routines.put({
        ...currentProfile,
        name: routineName.trim(),
        description: routineDesc.trim() || 'Custom routine profile',
        color: routineColor,
      });
      setSavedNotice('Routine updated!');
    } else {
      const newId = `routine-${Date.now()}`;
      await db.routines.add({
        id: newId,
        name: routineName.trim(),
        description: routineDesc.trim() || 'Personal routine',
        color: routineColor,
      });

      if (!startBlank) {
        // Copy blocks from current profile
        const existingBlocks = await db.blocks
          .where('profileId')
          .equals(activeProfileId)
          .toArray();
        await db.blocks.bulkPut(
          existingBlocks.map((b, idx) => ({
            ...b,
            id: `${newId}-b-${idx}`,
            profileId: newId,
          }))
        );
      } else {
        // Add 1 starter block so user sees how it works, or leave clean
        await db.blocks.add({
          id: `${newId}-starter`,
          profileId: newId,
          title: 'Morning Focus Session',
          type: 'study',
          startTime: '08:00',
          endTime: '09:30',
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          priority: 'high',
          isFlexible: true,
        });
      }

      setActiveProfileId(newId);
      setSavedNotice('New Personal Routine created!');
    }

    setTimeout(() => {
      setSavedNotice('');
      setIsRoutineEditorOpen(false);
    }, 900);
  };

  const handleDeleteRoutine = async (id: string) => {
    if (profileList.length <= 1) return;
    await db.routines.delete(id);
    const blockKeys = await db.blocks.where('profileId').equals(id).primaryKeys();
    await db.blocks.bulkDelete(blockKeys);
    const remaining = profileList.filter((p) => p.id !== id);
    if (remaining.length > 0) {
      setActiveProfileId(remaining[0].id);
    }
    setIsRoutineEditorOpen(false);
  };

  const handleClearCurrentBlocks = async () => {
    const keys = await db.blocks.where('profileId').equals(activeProfileId).primaryKeys();
    await db.blocks.bulkDelete(keys);
    setSavedNotice('Cleared all time blocks in this routine!');
    setTimeout(() => setSavedNotice(''), 1800);
  };

  const getTabTitle = () => {
    switch (activeTab) {
      case 'dashboard': return 'Smart Dashboard';
      case 'calendar': return 'Interactive Calendar';
      case 'routine': return "Today's Routine Timeline";
      case 'tasks': return 'Task Manager & Kanban';
      case 'habits': return 'Habit Consistency Tracker';
      case 'study': return 'Study & 40-Day Bootcamp';
      case 'focus': return 'Deep Work Focus Mode';
      case 'goals': return 'Strategic Goals Hierarchy';
      case 'health': return 'Health, Sleep & Nutrition';
      case 'energy': return 'Energy & Mood Intelligence';
      case 'analytics': return 'Productivity Analytics';
      case 'lectures': return 'Video Lectures Library';
      case 'notes': return 'Notes & Mind Maps';
      case 'ai-assistant': return 'Personal AI Assistant';
      case 'settings': return 'System Settings & Security';
      default: return 'Routine OS';
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full max-w-full bg-[#090d16]/95 backdrop-blur-md border-b border-white/[0.07] px-3 sm:px-5 lg:px-8 py-2">
        {/* Main Row: Title + Desktop Routine Switcher + Primary Actions */}
        <div className="flex items-center justify-between gap-2 w-full min-w-0">
          {/* Zone 1: Contextual Breadcrumb & View Title */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="w-2 h-2 rounded-full bg-indigo-500 shrink-0 lg:hidden" />
            <div className="flex items-center gap-2 text-xs text-slate-400 min-w-0 truncate">
              <span className="hidden xl:inline font-medium text-slate-300 shrink-0">
                Routine OS
              </span>
              <span className="hidden xl:inline shrink-0" aria-hidden="true">
                /
              </span>
              <h2 className="text-xs sm:text-sm font-bold text-slate-100 truncate">
                {getTabTitle()}
              </h2>
            </div>
          </div>

          {/* Zone 2 (Desktop & Tablet >= md): Routine Switcher + Edit Button & Global Search */}
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <div className="flex items-center bg-slate-900 border border-slate-700/80 rounded-lg p-0.5">
              <div className="relative flex items-center">
                <Layers className="w-3.5 h-3.5 text-indigo-400 ml-2 pointer-events-none shrink-0" />
                <select
                  value={activeProfileId}
                  onChange={(e) => setActiveProfileId(e.target.value)}
                  aria-label="Select Active Routine Profile"
                  className="appearance-none bg-transparent pl-2 pr-6 py-1 text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer max-w-[170px] lg:max-w-[220px] truncate"
                >
                  {profileList.map((p) => (
                    <option key={p.id} value={p.id} className="bg-slate-900 text-slate-100 py-1">
                      {p.name} Routine
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 text-slate-400 absolute right-1.5 pointer-events-none" />
              </div>

              <button
                onClick={() => openRoutineEditor('edit')}
                className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-indigo-300 bg-indigo-950/80 hover:bg-indigo-600 hover:text-white border border-indigo-500/30 transition"
                title="Edit or Create Personal Routine"
              >
                <Edit3 className="w-3 h-3" />
                <span>Edit</span>
              </button>
            </div>

            {/* Global Search / Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setIsCommandPaletteOpen(true)}
              className="hidden lg:flex items-center justify-between w-48 xl:w-60 bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 hover:border-indigo-500/40 rounded-lg px-2.5 py-1.5 text-xs text-slate-400 transition"
              title="Universal Search & Command Palette (Ctrl+K or /)"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span className="truncate">{searchQuery || 'Search & Commands...'}</span>
              </span>
              <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 shrink-0">
                ⌘K
              </kbd>
            </button>
          </div>

          {/* Zone 3: Primary Actions + Always-Visible Settings & Lock Buttons */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <PWAInstallButton />

            {/* Mobile / Tablet Search Button */}
            <button
              type="button"
              onClick={() => setIsCommandPaletteOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:text-indigo-300 bg-slate-900 hover:bg-slate-800 border border-slate-800 transition"
              title="Universal Search & Command Palette (/)"
              aria-label="Open Universal Search"
            >
              <Search className="w-4 h-4 text-indigo-400" />
            </button>

            {/* Quick Add Button (visible on all screens) */}
            <button
              onClick={() => setIsQuickAddOpen(true)}
              className="flex items-center justify-center gap-1 p-1.5 sm:px-2.5 sm:py-1.5 text-xs font-medium text-slate-200 bg-slate-800/90 hover:bg-slate-700/80 border border-slate-700 rounded-lg transition whitespace-nowrap"
              title="Quick add task, block, or note (Shortcut: N)"
            >
              <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-indigo-300" />
              <span className="hidden xl:inline">New Task</span>
            </button>

            {/* Primary Differentiator: "What should I do now?" */}
            <button
              onClick={() => setIsWhatNowOpen(true)}
              className="flex items-center gap-1 px-2 sm:px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 rounded-lg shadow-sm shadow-indigo-500/20 active:scale-95 transition whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5 text-indigo-100 shrink-0" />
              <span className="hidden sm:inline">What should I do now?</span>
              <span className="sm:hidden">Now?</span>
            </button>

            {/* 1-Click Theme Mode Cycle Button */}
            <button
              onClick={cycleThemeMode}
              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 bg-slate-900 hover:bg-slate-800 border border-slate-800 transition"
              title={`Switch Theme (Current: ${themeMode})`}
            >
              {themeMode === 'light' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : themeMode === 'oled-black' ? (
                <Moon className="w-4 h-4 text-indigo-400" />
              ) : (
                <Monitor className="w-4 h-4" />
              )}
            </button>

            {/* Lock Button */}
            <button
              onClick={() => setIsPasscodeLocked(true)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 bg-slate-900 hover:bg-slate-800 border border-slate-800 transition"
              title="Lock Screen (Passcode)"
            >
              <Lock className="w-4 h-4" />
            </button>

            {/* Settings Button */}
            <button
              onClick={() => setActiveTab('settings')}
              className={`flex items-center gap-1 p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-xs font-semibold border transition ${
                activeTab === 'settings'
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white'
              }`}
              title="Open Settings"
            >
              <Settings className="w-4 h-4" />
              <span className="hidden xl:inline">Settings</span>
            </button>
          </div>
        </div>

        {/* Mobile Sub-Bar (< md): Full-width Routine Profile Switcher + Edit Button */}
        <div className="flex md:hidden items-center justify-between gap-2 mt-2 pt-2 border-t border-slate-800/70 w-full min-w-0">
          <div className="relative flex items-center flex-1 min-w-0 bg-slate-900 border border-slate-800 rounded-lg">
            <Layers className="w-3.5 h-3.5 text-indigo-400 ml-2.5 pointer-events-none shrink-0" />
            <select
              value={activeProfileId}
              onChange={(e) => setActiveProfileId(e.target.value)}
              aria-label="Select Active Routine Profile"
              className="w-full appearance-none bg-transparent pl-2 pr-7 py-1.5 text-xs font-semibold text-slate-100 focus:outline-none truncate"
            >
              {profileList.map((p) => (
                <option key={p.id} value={p.id} className="bg-slate-900 text-slate-100 py-1">
                  {p.name} Routine
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 pointer-events-none" />
          </div>

          <button
            onClick={() => openRoutineEditor('edit')}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-indigo-300 bg-indigo-950/80 hover:bg-indigo-600 hover:text-white border border-indigo-500/30 transition shrink-0"
            title="Edit or Create Personal Routine"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit Routine</span>
          </button>
        </div>
      </header>

      {/* Edit / Create Personal Routine Modal */}
      {isRoutineEditorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#0f172a] border border-slate-700 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-900/60">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-bold text-slate-100">
                  Manage & Edit Personal Routines
                </h3>
              </div>
              <button
                onClick={() => setIsRoutineEditorOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[85vh] overflow-y-auto">
              {/* Mode Switch Tabs */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => openRoutineEditor('edit')}
                  className={`py-2 text-xs font-semibold rounded-lg transition ${
                    editorMode === 'edit'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Edit "{currentProfile?.name}"
                </button>
                <button
                  type="button"
                  onClick={() => openRoutineEditor('create')}
                  className={`py-2 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-1 ${
                    editorMode === 'create'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create New Personal Routine</span>
                </button>
              </div>

              {/* Quick Switch Active Profile List */}
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-2">
                  Your Routine Profiles (Click to Switch)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {profileList.map((prof) => (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() => {
                        setActiveProfileId(prof.id);
                        setEditorMode('edit');
                        setRoutineName(prof.name);
                        setRoutineDesc(prof.description);
                        setRoutineColor(prof.color || '#6366f1');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition flex items-center gap-1.5 ${
                        activeProfileId === prof.id
                          ? 'bg-indigo-600/20 text-indigo-200 border-indigo-500'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: prof.color || '#6366f1' }}
                      />
                      <span>{prof.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {savedNotice && (
                <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>{savedNotice}</span>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSaveRoutine} className="space-y-4">
                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1">
                    {editorMode === 'edit' ? 'Routine Name' : 'New Routine Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={routineName}
                    onChange={(e) => setRoutineName(e.target.value)}
                    placeholder="e.g., My Personal Routine, Morning Gym, Exam Week..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1">
                    Description / Goal
                  </label>
                  <input
                    type="text"
                    value={routineDesc}
                    onChange={(e) => setRoutineDesc(e.target.value)}
                    placeholder="What is the focus of this daily schedule?"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1.5">
                      Theme Accent Color
                    </label>
                    <div className="flex items-center gap-2">
                      {['#10b981', '#6366f1', '#f59e0b', '#38bdf8', '#ec4899', '#a855f7'].map(
                        (c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setRoutineColor(c)}
                            className={`w-6 h-6 rounded-full border-2 transition ${
                              routineColor === c
                                ? 'border-white scale-110'
                                : 'border-transparent opacity-70 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        )
                      )}
                    </div>
                  </div>

                  {editorMode === 'create' && (
                    <div>
                      <label className="text-xs font-medium text-slate-300 block mb-1.5">
                        Initial Schedule Blocks
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setStartBlank(true)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                            startBlank
                              ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          Start Fresh
                        </button>
                        <button
                          type="button"
                          onClick={() => setStartBlank(false)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                            !startBlank
                              ? 'bg-indigo-950/70 border-indigo-500/50 text-indigo-300'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          Copy Current
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800">
                  {editorMode === 'edit' ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleClearCurrentBlocks}
                        className="px-3 py-2 rounded-xl text-xs font-medium text-amber-300 bg-amber-950/50 hover:bg-amber-900/60 border border-amber-500/30 transition"
                      >
                        Clear All Blocks
                      </button>
                      {profileList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteRoutine(currentProfile.id)}
                          className="p-2 rounded-xl text-rose-400 bg-rose-950/50 hover:bg-rose-900/60 border border-rose-500/30 transition"
                          title="Delete this routine profile"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <div />
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsRoutineEditorOpen(false);
                        setActiveTab('routine');
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-semibold text-indigo-300 bg-indigo-950/60 hover:bg-indigo-900 border border-indigo-500/30 transition"
                    >
                      Edit Time Blocks →
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-600/20 transition"
                    >
                      {editorMode === 'edit' ? 'Save Changes' : 'Create Routine'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
