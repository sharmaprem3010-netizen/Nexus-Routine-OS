import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useAppStore, NavTab } from '../../store/useAppStore';
import { PWAInstallButton } from '../common/PWAInstallButton';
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
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'routine', label: 'Routine', icon: Clock },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'notes', label: 'Notes', icon: FileText },
];

const ALL_MOBILE_NAV: MobileNavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'routine', label: 'Routine', icon: Clock },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'notes', label: 'Notes & PDFs', icon: FileText },
  { id: 'study', label: 'Study', icon: GraduationCap },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'focus', label: 'Focus Mode', icon: Sparkles },
  { id: 'habits', label: 'Habits', icon: Flame },
  { id: 'lectures', label: 'Lectures', icon: Video },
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

  const moreDrawer = isMoreOpen ? (
    <div
      className="lg:hidden fixed inset-0 z-[9000] bg-black/75 backdrop-blur-sm flex items-end"
      onClick={() => setIsMoreOpen(false)}
    >
      <div
        className="w-full max-h-[85vh] overflow-y-auto bg-[#0f172a] border-t border-slate-700 rounded-t-3xl p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle indicator */}
        <div className="flex justify-center -mt-1">
          <div className="w-10 h-1 rounded-full bg-slate-600/70" />
        </div>

        <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
          <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
            All Workspace Modules
          </span>
          <button
            type="button"
            onClick={() => setIsMoreOpen(false)}
            className="p-2 rounded-xl text-slate-400 hover:text-white bg-slate-900 border border-slate-800 active:scale-95 transition"
            aria-label="Close app drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile Install App CTA inside Drawer (auto-hides once installed) */}
        <PWAInstallButton variant="sidebar" />

        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
          {ALL_MOBILE_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setIsMoreOpen(false);
                }}
                className={`flex flex-col items-center justify-center p-3 rounded-2xl border text-center transition active:scale-95 min-h-[72px] ${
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
  ) : null;

  return (
    <>
      {moreDrawer && typeof document !== 'undefined' ? createPortal(moreDrawer, document.body) : null}

      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 w-full max-w-full bg-[#090d16]/95 backdrop-blur-md border-t border-white/[0.08] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] grid grid-cols-5 gap-1 select-none"
      >
        {PRIMARY_MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id && !isMoreOpen;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setIsMoreOpen(false);
                setActiveTab(item.id);
              }}
              className={`relative flex flex-col items-center justify-center py-2 px-1 rounded-xl text-[11px] font-medium transition active:scale-95 min-w-0 min-h-[48px] ${
                isActive
                  ? 'text-indigo-400 font-bold bg-indigo-950/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isActive && (
                <span className="absolute top-0.5 w-6 h-0.5 rounded-full bg-indigo-400" />
              )}
              <Icon
                className={`w-[18px] h-[18px] mb-0.5 shrink-0 ${
                  isActive ? 'text-indigo-400' : 'text-slate-400'
                }`}
              />
              <span className="truncate w-full text-center">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setIsMoreOpen(!isMoreOpen)}
          className={`relative flex flex-col items-center justify-center py-2 px-1 rounded-xl text-[11px] font-medium transition active:scale-95 min-w-0 min-h-[48px] ${
            isMoreOpen || isSecondaryActive
              ? 'text-indigo-400 font-bold bg-indigo-950/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {(isMoreOpen || isSecondaryActive) && (
            <span className="absolute top-0.5 w-6 h-0.5 rounded-full bg-indigo-400" />
          )}
          <MoreHorizontal
            className={`w-[18px] h-[18px] mb-0.5 shrink-0 ${
              isMoreOpen || isSecondaryActive ? 'text-indigo-400' : 'text-slate-400'
            }`}
          />
          <span className="truncate w-full text-center">Apps</span>
        </button>
      </nav>
    </>
  );
};
