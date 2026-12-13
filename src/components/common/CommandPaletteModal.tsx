import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import { useAppStore, NavTab } from '../../store/useAppStore';
import {
  Search,
  X,
  CheckSquare,
  FileText,
  Video,
  GraduationCap,
  Clock,
  Flame,
  Sparkles,
  Compass,
  Plus,
  Lock,
  Sun,
  Play,
  ArrowRight,
  Command,
  LayoutDashboard,
  Calendar,
  Target,
  HeartPulse,
  Zap,
  BarChart3,
  Bot,
  Settings,
} from 'lucide-react';

interface PaletteItem {
  id: string;
  category: 'Quick Actions' | 'Tasks' | 'Notes & Mind Maps' | 'Lectures' | 'Study & Flashcards' | 'Habits' | 'Routine' | 'Navigation';
  title: string;
  subtitle: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  onSelect: () => void;
  secondaryAction?: {
    label: string;
    onClick: (e: React.MouseEvent) => void;
  };
}

export const CommandPaletteModal: React.FC = () => {
  const {
    isCommandPaletteOpen,
    setIsCommandPaletteOpen,
    searchQuery,
    setSearchQuery,
    setActiveTab,
    setIsWhatNowOpen,
    setIsQuickAddOpen,
    setIsPasscodeLocked,
    setActiveFocusTaskId,
    setIsFocusRunning,
    themeMode,
    setThemeMode,
    activeProfileId,
  } = useAppStore();

  const [localQuery, setLocalQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const tasks = useLiveQuery(() => db.tasks.toArray(), []) || [];
  const notes = useLiveQuery(() => db.notes.toArray(), []) || [];
  const noteFiles = useLiveQuery(() => db.noteFiles.toArray(), []) || [];
  const lectures = useLiveQuery(() => db.lectures.toArray(), []) || [];
  const topics = useLiveQuery(() => db.topics.toArray(), []) || [];
  const habits = useLiveQuery(() => db.habits.toArray(), []) || [];
  const blocks = useLiveQuery(
    () => db.blocks.where('profileId').equals(activeProfileId).toArray(),
    [activeProfileId]
  ) || [];

  useEffect(() => {
    if (isCommandPaletteOpen) {
      setLocalQuery(searchQuery || '');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [isCommandPaletteOpen, searchQuery]);

  const closePalette = () => {
    setIsCommandPaletteOpen(false);
    setSearchQuery('');
  };

  const allItems = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = [];

    // 1. Quick Actions
    items.push(
      {
        id: 'act-what-now',
        category: 'Quick Actions',
        title: 'What Should I Do Now? (Decision Engine)',
        subtitle: 'Analyze current time block, energy level, and urgent tasks',
        badge: 'AI / Smart',
        icon: Compass,
        iconColor: 'text-indigo-400',
        onSelect: () => {
          closePalette();
          setIsWhatNowOpen(true);
        },
      },
      {
        id: 'act-quick-add',
        category: 'Quick Actions',
        title: 'Quick Add Task, Routine Block, or Note',
        subtitle: 'Create a new item anywhere in Personal Routine OS',
        badge: 'Shortcut: N',
        icon: Plus,
        iconColor: 'text-emerald-400',
        onSelect: () => {
          closePalette();
          setIsQuickAddOpen(true);
        },
      },
      {
        id: 'act-start-pomodoro',
        category: 'Quick Actions',
        title: 'Launch 25-Minute Deep Work Pomodoro Sprint',
        subtitle: 'Start focus timer with pink noise generator',
        badge: 'Shortcut: F',
        icon: Sparkles,
        iconColor: 'text-amber-400',
        onSelect: () => {
          closePalette();
          setIsFocusRunning(true);
          setActiveTab('focus');
        },
      },
      {
        id: 'act-cycle-theme',
        category: 'Quick Actions',
        title: `Switch Theme Mode (Current: ${themeMode})`,
        subtitle: 'Cycle between Indigo Dark, OLED Pitch Black, and Daylight Mode',
        icon: Sun,
        iconColor: 'text-sky-400',
        onSelect: () => {
          if (themeMode === 'indigo-dark') setThemeMode('oled-black');
          else if (themeMode === 'oled-black') setThemeMode('light');
          else setThemeMode('indigo-dark');
          closePalette();
        },
      },
      {
        id: 'act-lock',
        category: 'Quick Actions',
        title: 'Lock Personal Routine OS',
        subtitle: 'Activate privacy passcode screen immediately',
        icon: Lock,
        iconColor: 'text-rose-400',
        onSelect: () => {
          closePalette();
          setIsPasscodeLocked(true);
        },
      }
    );

    // 2. Tasks
    tasks.forEach((task) => {
      items.push({
        id: `task-${task.id}`,
        category: 'Tasks',
        title: task.title,
        subtitle: `${task.category.toUpperCase()} · Priority: ${task.priority.toUpperCase()} · Status: ${task.status.toUpperCase()}`,
        badge: `${task.estimatedMinutes}m`,
        icon: CheckSquare,
        iconColor: task.status === 'done' ? 'text-emerald-400' : 'text-indigo-400',
        onSelect: () => {
          closePalette();
          setActiveTab('tasks');
        },
        secondaryAction:
          task.status !== 'done'
            ? {
                label: 'Focus Now',
                onClick: (e) => {
                  e.stopPropagation();
                  setActiveFocusTaskId(task.id);
                  setIsFocusRunning(true);
                  db.tasks.update(task.id, { status: 'doing' });
                  closePalette();
                  setActiveTab('focus');
                },
              }
            : undefined,
      });
    });

    // 3. Notes & Mind Maps
    notes.forEach((note) => {
      if (note.archived) return;
      const location =
        note.noteScope === 'semester' || note.academicYear || note.semester
          ? [note.academicYear, note.semester, note.subjectName].filter(Boolean).join(' · ')
          : `Other · ${note.subjectName || 'General'}`;
      items.push({
        id: `note-${note.id}`,
        category: 'Notes & Mind Maps',
        title: note.title,
        subtitle: `${location} · ${note.type === 'mindmap' ? 'Mind Map' : 'Note'}${note.tags.length ? ` · ${note.tags.join(', ')}` : ''}`,
        badge: note.semester || (note.type === 'mindmap' ? 'Mind Map' : 'Other'),
        icon: FileText,
        iconColor: note.type === 'mindmap' ? 'text-amber-400' : 'text-sky-400',
        onSelect: () => {
          closePalette();
          setActiveTab('notes');
        },
      });
    });

    // 3b. Stored PDFs & Study Files
    noteFiles.forEach((file) => {
      const location =
        file.noteScope === 'semester'
          ? [file.academicYear, file.semester, file.subjectName].filter(Boolean).join(' · ')
          : `Other · ${file.subjectName || 'General'}`;
      items.push({
        id: `file-${file.id}`,
        category: 'Notes & Mind Maps',
        title: file.name,
        subtitle: `${location} · Stored ${file.category.toUpperCase()} File`,
        badge: file.category.toUpperCase(),
        icon: FileText,
        iconColor: file.category === 'pdf' ? 'text-rose-400' : 'text-emerald-400',
        onSelect: () => {
          closePalette();
          setActiveTab('notes');
        },
      });
    });

    // 4. Video Lectures
    lectures.forEach((lec) => {
      items.push({
        id: `lec-${lec.id}`,
        category: 'Lectures',
        title: lec.title,
        subtitle: `${lec.channelTitle} · ${lec.duration} · ${lec.watchedPercentage}% watched`,
        badge: lec.duration,
        icon: Video,
        iconColor: 'text-rose-400',
        onSelect: () => {
          closePalette();
          setActiveTab('lectures');
        },
      });
    });

    // 5. Study & SM-2 Flashcards
    topics.forEach((topic) => {
      const cardCount = topic.flashcards?.length || 0;
      items.push({
        id: `topic-${topic.id}`,
        category: 'Study & Flashcards',
        title: topic.title,
        subtitle: `SM-2 Interval: ${topic.intervalDays || 1}d · EF: ${(topic.easeFactor || 2.5).toFixed(2)} · ${cardCount} Flashcards`,
        badge: `${cardCount} Cards`,
        icon: GraduationCap,
        iconColor: 'text-emerald-400',
        onSelect: () => {
          closePalette();
          setActiveTab('study');
        },
      });
    });

    // 6. Habits
    habits.forEach((habit) => {
      items.push({
        id: `habit-${habit.id}`,
        category: 'Habits',
        title: habit.name,
        subtitle: `Category: ${habit.category} · Current Streak: ${habit.streak} days (Best: ${habit.bestStreak}d)`,
        badge: `${habit.streak}d streak`,
        icon: Flame,
        iconColor: 'text-amber-400',
        onSelect: () => {
          closePalette();
          setActiveTab('habits');
        },
      });
    });

    // 7. Routine Blocks
    blocks.forEach((block) => {
      items.push({
        id: `block-${block.id}`,
        category: 'Routine',
        title: block.title,
        subtitle: `${block.startTime} – ${block.endTime} · ${block.type.toUpperCase()}`,
        badge: `${block.startTime}`,
        icon: Clock,
        iconColor: 'text-indigo-300',
        onSelect: () => {
          closePalette();
          setActiveTab('routine');
        },
      });
    });

    // 8. Navigation Views
    const navViews: Array<{ id: NavTab; label: string; desc: string; icon: React.ComponentType<{ className?: string }> }> = [
      { id: 'dashboard', label: 'Go to Dashboard', desc: 'Daily overview, health score & priority tasks', icon: LayoutDashboard },
      { id: 'calendar', label: 'Go to Calendar', desc: 'Month/Week schedule & Google Calendar sync', icon: Calendar },
      { id: 'routine', label: "Go to Today's Routine", desc: 'Time blocks, conflict detection & Pomodoro links', icon: Clock },
      { id: 'tasks', label: 'Go to Tasks & Kanban', desc: 'Priority matrix, subtasks & deadlines', icon: CheckSquare },
      { id: 'habits', label: 'Go to Habits Tracker', desc: 'Daily streaks & consistency heatmaps', icon: Flame },
      { id: 'study', label: 'Go to Study & 40-Day Bootcamp', desc: 'SM-2 spaced repetition flashcards & 160 sessions', icon: GraduationCap },
      { id: 'focus', label: 'Go to Focus Mode', desc: 'Pomodoro timer & WebAudio pink noise synthesizer', icon: Sparkles },
      { id: 'goals', label: 'Go to Strategic Goals', desc: 'Long-term, quarterly & monthly milestones', icon: Target },
      { id: 'health', label: 'Go to Health & Sleep', desc: 'Sleep hours, hydration, workouts & nutrition', icon: HeartPulse },
      { id: 'energy', label: 'Go to Energy & Mood', desc: 'Circadian energy logs & mood correlations', icon: Zap },
      { id: 'analytics', label: 'Go to Analytics & Reports', desc: 'Weekly KPIs, charts & AI synthesis export', icon: BarChart3 },
      { id: 'lectures', label: 'Go to Video Lectures', desc: 'YouTube lecture player & timestamped notes', icon: Video },
      { id: 'notes', label: 'Go to Notes & Mind Maps', desc: 'Markdown knowledge base & interactive node graphs', icon: FileText },
      { id: 'ai-assistant', label: 'Go to AI Assistant', desc: 'Routine coaching & personalized study planning', icon: Bot },
      { id: 'settings', label: 'Go to System Settings', desc: 'PWA install, notifications, Google Drive & backups', icon: Settings },
    ];

    navViews.forEach((v) => {
      items.push({
        id: `nav-${v.id}`,
        category: 'Navigation',
        title: v.label,
        subtitle: v.desc,
        icon: v.icon,
        iconColor: 'text-slate-300',
        onSelect: () => {
          closePalette();
          setActiveTab(v.id);
        },
      });
    });

    return items;
  }, [tasks, notes, noteFiles, lectures, topics, habits, blocks, themeMode]);

  const categories = [
    'All',
    'Quick Actions',
    'Tasks',
    'Study & Flashcards',
    'Notes & Mind Maps',
    'Lectures',
    'Habits',
    'Navigation',
  ];

  const filteredItems = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    return allItems
      .filter((item) => {
        if (activeFilter !== 'All' && item.category !== activeFilter) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      })
      .slice(0, 25);
  }, [allItems, localQuery, activeFilter]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [localQuery, activeFilter]);

  useEffect(() => {
    if (!isCommandPaletteOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePalette();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filteredItems.length > 0 ? (prev + 1) % filteredItems.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filteredItems.length > 0 ? (prev - 1 + filteredItems.length) % filteredItems.length : 0
        );
      } else if (e.key === 'Enter' && filteredItems[selectedIndex]) {
        e.preventDefault();
        filteredItems[selectedIndex].onSelect();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCommandPaletteOpen, filteredItems, selectedIndex]);

  if (!isCommandPaletteOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 pt-10 sm:pt-16 p-3 sm:p-4 backdrop-blur-sm"
      onClick={closePalette}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-[#0f172a] border border-slate-700/90 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-800 bg-slate-950/60">
          <Search className="w-4 h-4 text-indigo-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={localQuery}
            onChange={(e) => {
              setLocalQuery(e.target.value);
              setSearchQuery(e.target.value);
            }}
            placeholder="Search tasks, flashcards, notes, lectures, or type a command..."
            className="flex-1 bg-transparent text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          {localQuery && (
            <button
              type="button"
              onClick={() => {
                setLocalQuery('');
                setSearchQuery('');
              }}
              className="text-[11px] text-slate-400 hover:text-slate-200 px-1.5 py-0.5 rounded bg-slate-800"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={closePalette}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
            aria-label="Close command palette"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 px-4 py-2 bg-slate-900/70 border-b border-slate-800/80 overflow-x-auto no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveFilter(cat)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                activeFilter === cat
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-950/60 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Command className="w-7 h-7 text-slate-600 mx-auto" />
              <div className="text-xs font-semibold text-slate-300">
                No matching items found for &ldquo;{localQuery}&rdquo;
              </div>
              <p className="text-[11px] text-slate-500">
                Try searching for a task title, PyTorch note, SM-2 flashcard topic, or quick command.
              </p>
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={item.onSelect}
                  className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition ${
                    isSelected
                      ? 'bg-indigo-600/20 border border-indigo-500/40 text-slate-100'
                      : 'hover:bg-slate-900/70 border border-transparent text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="p-2 rounded-xl bg-slate-900 border border-slate-800 shrink-0">
                      <Icon className={`w-4 h-4 ${item.iconColor}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-100 truncate">
                          {item.title}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-800 shrink-0">
                          {item.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">{item.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.secondaryAction && (
                      <button
                        type="button"
                        onClick={item.secondaryAction.onClick}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30 text-[10px] font-bold transition"
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                        <span>{item.secondaryAction.label}</span>
                      </button>
                    )}
                    {item.badge && (
                      <span className="hidden sm:inline-block text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-900 text-indigo-300 border border-slate-800">
                        {item.badge}
                      </span>
                    )}
                    <ArrowRight
                      className={`w-3.5 h-3.5 transition ${
                        isSelected ? 'text-indigo-400 translate-x-0.5' : 'text-slate-600'
                      }`}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-slate-800 bg-slate-950/80 text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">
                ↑↓
              </kbd>
              <span>Navigate</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">
                Enter
              </kbd>
              <span>Open</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">
                Esc
              </kbd>
              <span>Close</span>
            </span>
          </div>
          <span className="font-mono text-[10px] text-indigo-400">
            Universal Search · {allItems.length} Indexed Items
          </span>
        </div>
      </div>
    </div>
  );
};
