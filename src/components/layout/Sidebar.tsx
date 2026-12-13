import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import { useAppStore, NavTab } from '../../store/useAppStore';
import { calculateRoutineHealthScore } from '../../utils/healthScore';
import {
  LayoutDashboard,
  Calendar,
  Clock,
  CheckSquare,
  Flame,
  GraduationCap,
  Sparkles,
  Target,
  HeartPulse,
  BarChart3,
  Video,
  FileText,
  Bot,
  Settings,
  Lock,
  Info,
  RotateCcw,
  Zap,
} from 'lucide-react';
import { resetHealthScoreSection } from '../../db';
import { PWAInstallButton } from '../common/PWAInstallButton';

interface NavItem {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'routine', label: "Today's Routine", icon: Clock },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'habits', label: 'Habits', icon: Flame },
  { id: 'study', label: 'Study & Bootcamp', icon: GraduationCap, badge: '40D' },
  { id: 'focus', label: 'Focus Mode', icon: Sparkles },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'health', label: 'Health & Sleep', icon: HeartPulse },
  { id: 'energy', label: 'Energy & Mood', icon: Zap },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'lectures', label: 'Lectures', icon: Video, badge: 'YT' },
  { id: 'notes', label: 'Notes & Maps', icon: FileText },
  { id: 'ai-assistant', label: 'AI Assistant', icon: Bot },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC = () => {
  const { activeTab, setActiveTab, setIsPasscodeLocked } = useAppStore();
  const [showScoreTooltip, setShowScoreTooltip] = useState(false);
  const [healthResetOverride, setHealthResetOverride] = useState<boolean>(
    () => localStorage.getItem('routineos_health_reset') === 'true'
  );

  React.useEffect(() => {
    const syncHandler = () => {
      setHealthResetOverride(localStorage.getItem('routineos_health_reset') === 'true');
    };
    window.addEventListener('routineos-health-reset', syncHandler);
    return () => window.removeEventListener('routineos-health-reset', syncHandler);
  }, []);

  // Live query data for health score computation
  const tasks = useLiveQuery(() => db.tasks.toArray(), []) || [];
  const habitLogs = useLiveQuery(() => db.habitLogs.toArray(), []) || [];
  const habits = useLiveQuery(() => db.habits.toArray(), []) || [];
  const healthLogs = useLiveQuery(() => db.healthLogs.toArray(), []) || [];

  const todayStr = new Date().toISOString().split('T')[0];
  const todayHealth = healthLogs.find(h => h.date === todayStr) || healthLogs[0];
  const todayTasks = tasks;
  const completedTasks = todayTasks.filter(t => t.status === 'done').length;
  const validHabitIds = new Set(habits.map(h => h.id));
  const todayHabitLogs = habitLogs.filter(h => h.date === todayStr && validHabitIds.has(h.habitId));
  const completedHabits = todayHabitLogs.filter(h => h.completed).length;

  const healthData = healthResetOverride
    ? calculateRoutineHealthScore({
        sleepHours: 0,
        tasksCompletedToday: 0,
        tasksTotalToday: todayTasks.length || 6,
        studyMinutesToday: 0,
        exerciseMinutesToday: 0,
        waterOzToday: 0,
        habitsCompletedToday: 0,
        habitsTotalToday: habits.length || 6,
        routineAdherenceRate: 0,
      })
    : calculateRoutineHealthScore({
        sleepHours: todayHealth ? todayHealth.sleepHours : 7.6,
        tasksCompletedToday: completedTasks,
        tasksTotalToday: todayTasks.length,
        studyMinutesToday: completedTasks > 0 ? 210 : 0,
        exerciseMinutesToday: todayHealth ? todayHealth.exerciseMinutes : 45,
        waterOzToday: todayHealth ? todayHealth.waterOz : 90,
        habitsCompletedToday: completedHabits,
        habitsTotalToday: habits.length,
        routineAdherenceRate: completedTasks === 0 && completedHabits === 0 ? 0 : 0.88,
      });

  const handleResetSidebarScore = async (e: React.MouseEvent) => {
    e.stopPropagation();
    localStorage.setItem('routineos_health_reset', 'true');
    setHealthResetOverride(true);
    await resetHealthScoreSection();
    window.dispatchEvent(new Event('routineos-health-reset'));
  };

  return (
    <aside className="hidden lg:flex flex-col w-64 bg-[#090d16] border-r border-white/[0.07] h-screen sticky top-0 shrink-0 select-none">
      {/* Brand & Wordmark Zone */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-emerald-500 p-0.5 flex items-center justify-center shadow-md shadow-indigo-500/20">
            <div className="w-full h-full bg-[#090d16] rounded-[7px] flex items-center justify-center">
              <span className="font-mono text-sm font-black text-emerald-400">R</span>
            </div>
          </div>
          <div>
            <h1 className="text-sm font-bold text-slate-100 tracking-tight whitespace-nowrap">Routine OS</h1>
            <span className="text-[11px] text-slate-400 block -mt-0.5">Personal Workspace</span>
          </div>
        </div>

        <button
          onClick={() => setIsPasscodeLocked(true)}
          className="p-1.5 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition"
          title="Lock Routine OS"
        >
          <Lock className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5 custom-scrollbar">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                isActive
                  ? 'bg-indigo-600/15 text-indigo-300 font-semibold border border-indigo-500/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
              }`}
            >
              <div className="flex items-center gap-2.5 truncate">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </div>
              {item.badge && (
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                  isActive ? 'bg-indigo-500/30 text-indigo-200' : 'bg-slate-800 text-slate-400'
                }`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Routine Health Score Widget & Install App */}
      <div className="p-3 border-t border-white/[0.07] bg-slate-950/40 relative space-y-2.5">
        <PWAInstallButton variant="sidebar" />
        <div
          onMouseEnter={() => setShowScoreTooltip(true)}
          onMouseLeave={() => setShowScoreTooltip(false)}
          className="p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 cursor-pointer hover:border-slate-700 transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
              Routine Health Score
              <Info className="w-3 h-3 text-slate-400" />
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleResetSidebarScore}
                className="p-1 rounded text-slate-400 hover:text-rose-300 hover:bg-rose-950/40 transition"
                title="Reset Health Score"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
              <span className="text-sm font-black font-mono tabular-nums text-emerald-400">
                {healthData.score}<span className="text-xs text-slate-400 font-normal">/100</span>
              </span>
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 via-emerald-400 to-emerald-300 rounded-full transition-all duration-500"
              style={{ width: `${healthData.score}%` }}
            />
          </div>

          <p className="mt-2 text-[10px] text-slate-400 truncate">
            {healthData.advice}
          </p>
        </div>

        {/* Breakdown Tooltip */}
        {showScoreTooltip && (
          <div className="absolute bottom-20 left-3 right-3 p-3.5 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl z-50 animate-in fade-in duration-150">
            <h4 className="text-xs font-bold text-slate-200 pb-2 border-b border-slate-800">Score Breakdown</h4>
            <div className="mt-2 space-y-1.5 text-[11px]">
              <div className="flex justify-between text-slate-300">
                <span>Sleep Quality (max 20)</span>
                <span className="font-mono text-emerald-400">{healthData.sleep.score} pts ({healthData.sleep.label})</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Tasks Completed (max 20)</span>
                <span className="font-mono text-emerald-400">{healthData.tasks.score} pts ({healthData.tasks.label})</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Study Target (max 20)</span>
                <span className="font-mono text-emerald-400">{healthData.study.score} pts ({healthData.study.label})</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Exercise & Hydration (max 15)</span>
                <span className="font-mono text-emerald-400">{healthData.exercise.score} pts ({healthData.exercise.label})</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Habits Consistency (max 15)</span>
                <span className="font-mono text-emerald-400">{healthData.habits.score} pts ({healthData.habits.label})</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Schedule Adherence (max 10)</span>
                <span className="font-mono text-emerald-400">{healthData.consistency.score} pts ({healthData.consistency.label})</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
