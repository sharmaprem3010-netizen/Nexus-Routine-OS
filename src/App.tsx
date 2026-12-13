import React, { useEffect, useState } from 'react';
import { db, initDatabase } from './db';
import { useAppStore, type NavTab } from './store/useAppStore';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { MobileNav } from './components/layout/MobileNav';

// Views
import { DashboardView } from './views/DashboardView';
import { RoutineView } from './views/RoutineView';
import { TasksView } from './views/TasksView';
import { HabitsView } from './views/HabitsView';
import { StudyView } from './views/StudyView';
import { FocusView } from './views/FocusView';
import { LecturesView } from './views/LecturesView';
import { NotesView } from './views/NotesView';
import { CalendarView } from './views/CalendarView';
import { GoalsView } from './views/GoalsView';
import { HealthView } from './views/HealthView';
import { EnergyMoodView } from './views/EnergyMoodView';
import { AnalyticsView } from './views/AnalyticsView';
import { AiAssistantView } from './views/AiAssistantView';
import { SettingsView } from './views/SettingsView';

// Modals & Overlays
import { WhatShouldIDoNowModal } from './components/common/WhatShouldIDoNowModal';
import { QuickAddModal } from './components/common/QuickAddModal';
import { PasscodeModal } from './components/common/PasscodeModal';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { NotificationManager } from './components/common/NotificationManager';
import { PWAInstallButton } from './components/common/PWAInstallButton';
import { CommandPaletteModal } from './components/common/CommandPaletteModal';
import { MiniFocusPlayer } from './components/common/MiniFocusPlayer';

export default function App() {
  const {
    activeTab,
    setActiveTab,
    setIsQuickAddOpen,
    setIsCommandPaletteOpen,
    setIsPasscodeLocked,
    isPasscodeLocked,
    themeMode,
    accentPreset,
    setPomodoroWorkMinutes,
    setPomodoroBreakMinutes,
  } = useAppStore();

  const [isDbReady, setIsDbReady] = useState(false);

  // Sync theme class on document.documentElement (.dark for Tailwind v4 dark:*) and document.body
  useEffect(() => {
    const isLight = themeMode === 'light';
    document.documentElement.classList.toggle('dark', !isLight);
    document.documentElement.classList.toggle('theme-light', isLight);
    document.documentElement.classList.toggle('theme-oled-black', themeMode === 'oled-black');
    document.body.classList.remove('theme-indigo-dark', 'theme-oled-black', 'theme-light');
    document.body.classList.add(`theme-${themeMode}`);

    const themeColor =
      themeMode === 'light' ? '#f8fafc' : themeMode === 'oled-black' ? '#000000' : '#090d16';
    const metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.content = themeColor;
    }
  }, [themeMode]);

  // Honor PWA App Shortcut launches (e.g., /?tab=focus, /?tab=notes, /?tab=routine, /?tab=tasks)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    const validTabs: NavTab[] = [
      'dashboard',
      'calendar',
      'routine',
      'tasks',
      'habits',
      'study',
      'focus',
      'goals',
      'health',
      'energy',
      'analytics',
      'lectures',
      'notes',
      'ai-assistant',
      'settings',
    ];
    if (tabParam && validTabs.includes(tabParam as NavTab)) {
      setActiveTab(tabParam as NavTab);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [setActiveTab]);

  // Initialize local-first Dexie DB with seed bootcamp data
  useEffect(() => {
    initDatabase()
      .then(async () => {
        const saved = await db.settings.get('user-settings');
        if (saved?.pomodoroWorkMinutes) setPomodoroWorkMinutes(saved.pomodoroWorkMinutes);
        if (saved?.pomodoroBreakMinutes) setPomodoroBreakMinutes(saved.pomodoroBreakMinutes);
      })
      .catch((err) => console.error('DB init warning:', err))
      .finally(() => {
        setIsDbReady(true);
        // Check passcode lock
        const isPasscodeEnabled = localStorage.getItem('routineos_passcode_enabled') === 'true';
        if (isPasscodeEnabled) {
          setIsPasscodeLocked(true);
        }
      });
  }, []);

  // Global Keyboard Shortcuts (Cmd/Ctrl+K or / = Command Palette, N = new task, F = focus)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(true);
        return;
      }

      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        setIsCommandPaletteOpen(true);
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setIsQuickAddOpen(true);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setActiveTab('focus');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setActiveTab, setIsQuickAddOpen, setIsCommandPaletteOpen]);

  if (!isDbReady) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#090d16] text-slate-300">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-emerald-400 animate-spin" />
          <span className="text-xs font-mono text-slate-400">Loading Personal Routine OS...</span>
        </div>
      </div>
    );
  }

  const renderActiveView = () => {
    switch (activeTab) {
      case 'dashboard': return <DashboardView />;
      case 'routine': return <RoutineView />;
      case 'tasks': return <TasksView />;
      case 'habits': return <HabitsView />;
      case 'study': return <StudyView />;
      case 'focus': return <FocusView />;
      case 'lectures': return <LecturesView />;
      case 'notes': return <NotesView />;
      case 'calendar': return <CalendarView />;
      case 'goals': return <GoalsView />;
      case 'health': return <HealthView />;
      case 'energy': return <EnergyMoodView />;
      case 'analytics': return <AnalyticsView />;
      case 'ai-assistant': return <AiAssistantView />;
      case 'settings': return <SettingsView />;
      default: return <DashboardView />;
    }
  };

  return (
    <div className={`theme-${themeMode} accent-${accentPreset} flex min-h-screen w-full max-w-full overflow-x-hidden bg-[#090d16] text-slate-100 font-sans selection:bg-indigo-500/30 selection:text-indigo-200`}>
      {/* Desktop Sidebar (260px) */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 w-full max-w-full overflow-x-hidden">
        {/* Top Header conforming to Top Bar Contract */}
        <Header />

        {/* Viewport Content */}
        <main className="flex-1 p-3 sm:p-5 lg:p-8 pb-24 lg:pb-8 overflow-y-auto overflow-x-hidden w-full max-w-full">
          <PWAInstallButton variant="banner" />
          {renderActiveView()}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <MobileNav />

      {/* Global Overlays & Modals */}
      <WhatShouldIDoNowModal />
      <QuickAddModal />
      <CommandPaletteModal />
      <MiniFocusPlayer />
      {isPasscodeLocked && <PasscodeModal />}
      <OfflineIndicator />
      <NotificationManager />
    </div>
  );
}
