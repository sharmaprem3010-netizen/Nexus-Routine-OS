import React, { useState } from 'react';
import { useAppStore, NavTab } from '../../store/useAppStore';
import {
  LayoutDashboard,
  Clock,
  CheckSquare,
  GraduationCap,
  Video,
  FileText,
  Bot,
  Settings,
  MoreHorizontal,
  Calendar,
  Flame,
  Sparkles,
  Target,
  HeartPulse,
  BarChart3,
  Zap,
  X,
} from 'lucide-react';

interface MobileNavItem {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRIMARY_MOBILE_NAV: MobileNavItem[] = [
  { id: 'dashboard', label: 'Dash', icon: LayoutDashboard },
  { id: 'routine', label: 'Routine', icon: Clock },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'study', label: 'Study', icon: GraduationCap },
];

const ALL_MOBILE_NAV: MobileNavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'routine', label: 'Routine', icon: Clock },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'study', label: '40d Bootcamp', icon: GraduationCap },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'focus', label: 'Focus Mode', icon: Sparkles },
  { id: 'habits', label: 'Habits', icon: Flame },
  { id: 'lectures', label: 'Lectures', icon: Video },
  { id: 'notes', label: 'Notes & Maps', icon: FileText },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'health', label: 'Health & Sleep', icon: HeartPulse },
  { id: 'energy', label: 'Energy & Mood', icon: Zap },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'ai-assistant', label: 'AI Coach', icon: Bot },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const MobileNav: React.FC = () => {
  const { activeTab, setActiveTab } = useAppStore();
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const isSecondaryActive = !PRIMARY_MOBILE_NAV.some((item) => item.id === activeTab);

  return (
    <>
      {isMoreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end"
          onClick={() => setIsMoreOpen(false)}
        >
          <div
            className="w-full max-h-[82vh] overflow-y-auto bg-[#0f172a] border-t border-slate-700 rounded-t-2xl p-4 pb-8 space-y-4 animate-in slide-in-from-bottom duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
              <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                All 15 Workspace Modules
              </span>
              <button
                onClick={() => setIsMoreOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white bg-slate-900 border border-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {ALL_MOBILE_NAV.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setIsMoreOpen(false);
                    }}
                    className={`flex flex-col items-center justify-center p-3 rounded-xl border text-center transition min-h-[68px] ${
                      isActive
                        ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300 font-semibold shadow-sm'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-5 h-5 mb-1.5 shrink-0" />
                    <span className="text-[11px] leading-tight truncate w-full">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 w-full max-w-full bg-[#090d16]/95 backdrop-blur-md border-t border-white/[0.08] px-2 py-1.5 grid grid-cols-5 gap-1 select-none">
        {PRIMARY_MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id && !isMoreOpen;
          return (
            <button
              key={item.id}
              onClick={() => {
                setIsMoreOpen(false);
                setActiveTab(item.id);
              }}
              className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-[11px] font-medium transition min-w-0 ${
                isActive
                  ? 'text-indigo-400 font-bold bg-indigo-950/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon
                className={`w-4 h-4 mb-0.5 shrink-0 ${
                  isActive ? 'text-indigo-400' : 'text-slate-400'
                }`}
              />
              <span className="truncate w-full text-center">{item.label}</span>
            </button>
          );
        })}

        <button
          onClick={() => setIsMoreOpen(!isMoreOpen)}
          className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-[11px] font-medium transition min-w-0 ${
            isMoreOpen || isSecondaryActive
              ? 'text-indigo-400 font-bold bg-indigo-950/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <MoreHorizontal
            className={`w-4 h-4 mb-0.5 shrink-0 ${
              isMoreOpen || isSecondaryActive ? 'text-indigo-400' : 'text-slate-400'
            }`}
          />
          <span className="truncate w-full text-center">More</span>
        </button>
      </nav>
    </>
  );
};
