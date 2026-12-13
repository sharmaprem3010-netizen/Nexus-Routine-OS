import { create } from 'zustand';
import { RescheduleProposal } from '../types';

export type NavTab =
  | 'dashboard'
  | 'calendar'
  | 'routine'
  | 'tasks'
  | 'habits'
  | 'study'
  | 'focus'
  | 'goals'
  | 'health'
  | 'energy'
  | 'analytics'
  | 'lectures'
  | 'notes'
  | 'ai-assistant'
  | 'settings';

export type ThemeMode = 'indigo-dark' | 'oled-black' | 'light';
export type AccentPreset = 'indigo' | 'emerald' | 'cyan' | 'amber' | 'rose';

interface AppState {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  activeProfileId: string;
  setActiveProfileId: (id: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  isWhatNowOpen: boolean;
  setIsWhatNowOpen: (open: boolean) => void;
  isQuickAddOpen: boolean;
  setIsQuickAddOpen: (open: boolean) => void;
  isCommandPaletteOpen: boolean;
  setIsCommandPaletteOpen: (open: boolean) => void;
  isPasscodeLocked: boolean;
  setIsPasscodeLocked: (locked: boolean) => void;
  activeRescheduleProposal: RescheduleProposal | null;
  setActiveRescheduleProposal: (proposal: RescheduleProposal | null) => void;
  // Focus / Pomodoro global state
  activeFocusTaskId: string | null;
  setActiveFocusTaskId: (id: string | null) => void;
  isFocusRunning: boolean;
  setIsFocusRunning: (running: boolean) => void;
  focusSecondsLeft: number;
  setFocusSecondsLeft: (updater: number | ((prev: number) => number)) => void;
  focusMode: 'work' | 'break';
  setFocusMode: (mode: 'work' | 'break') => void;
  pomodoroWorkMinutes: number;
  setPomodoroWorkMinutes: (mins: number) => void;
  pomodoroBreakMinutes: number;
  setPomodoroBreakMinutes: (mins: number) => void;
  // Theme & Accent state
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  accentPreset: AccentPreset;
  setAccentPreset: (accent: AccentPreset) => void;
  // Browser Notification Reminder preferences
  notificationsEnabled: boolean;
  setNotificationsEnabled: (enabled: boolean) => void;
  notifyOnPomodoroEnd: boolean;
  setNotifyOnPomodoroEnd: (enabled: boolean) => void;
  notifyOnBlockStart: boolean;
  setNotifyOnBlockStart: (enabled: boolean) => void;
  blockReminderMinutesBefore: number;
  setBlockReminderMinutesBefore: (mins: number) => void;
  soundAlertsEnabled: boolean;
  setSoundAlertsEnabled: (enabled: boolean) => void;
}

const getInitialTheme = (): ThemeMode => {
  const saved = localStorage.getItem('routineos_theme_mode') as ThemeMode;
  return saved === 'oled-black' || saved === 'light' ? saved : 'indigo-dark';
};

const getInitialAccent = (): AccentPreset => {
  const saved = localStorage.getItem('routineos_accent_preset') as AccentPreset;
  return ['indigo', 'emerald', 'cyan', 'amber', 'rose'].includes(saved) ? saved : 'indigo';
};

const getSavedBool = (key: string, fallback: boolean): boolean => {
  const val = localStorage.getItem(key);
  if (val === 'true') return true;
  if (val === 'false') return false;
  return fallback;
};

const getSavedInt = (key: string, fallback: number): number => {
  const val = Number(localStorage.getItem(key));
  return Number.isFinite(val) && val >= 0 ? val : fallback;
};

export const useAppStore = create<AppState>((set) => ({
  activeTab: 'dashboard',
  setActiveTab: (tab) => set({ activeTab: tab }),
  activeProfileId: 'bootcamp',
  setActiveProfileId: (id) => set({ activeProfileId: id }),
  searchQuery: '',
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  isWhatNowOpen: false,
  setIsWhatNowOpen: (isWhatNowOpen) => set({ isWhatNowOpen }),
  isQuickAddOpen: false,
  setIsQuickAddOpen: (isQuickAddOpen) => set({ isQuickAddOpen }),
  isCommandPaletteOpen: false,
  setIsCommandPaletteOpen: (isCommandPaletteOpen) => set({ isCommandPaletteOpen }),
  isPasscodeLocked: false,
  setIsPasscodeLocked: (isPasscodeLocked) => set({ isPasscodeLocked }),
  activeRescheduleProposal: null,
  setActiveRescheduleProposal: (activeRescheduleProposal) => set({ activeRescheduleProposal }),
  activeFocusTaskId: null,
  setActiveFocusTaskId: (activeFocusTaskId) => set({ activeFocusTaskId }),
  isFocusRunning: false,
  setIsFocusRunning: (isFocusRunning) => set({ isFocusRunning }),
  focusSecondsLeft: getSavedInt('routineos_pomo_work_mins', 25) * 60,
  setFocusSecondsLeft: (updater) =>
    set((state) => ({
      focusSecondsLeft: typeof updater === 'function' ? updater(state.focusSecondsLeft) : updater,
    })),
  focusMode: 'work',
  setFocusMode: (focusMode) => set({ focusMode }),
  pomodoroWorkMinutes: getSavedInt('routineos_pomo_work_mins', 25),
  setPomodoroWorkMinutes: (pomodoroWorkMinutes) => {
    const safe = Math.max(1, Math.min(180, Math.round(pomodoroWorkMinutes)));
    localStorage.setItem('routineos_pomo_work_mins', String(safe));
    set((state) => ({
      pomodoroWorkMinutes: safe,
      focusSecondsLeft:
        !state.isFocusRunning && state.focusMode === 'work' ? safe * 60 : state.focusSecondsLeft,
    }));
  },
  pomodoroBreakMinutes: getSavedInt('routineos_pomo_break_mins', 5),
  setPomodoroBreakMinutes: (pomodoroBreakMinutes) => {
    const safe = Math.max(1, Math.min(60, Math.round(pomodoroBreakMinutes)));
    localStorage.setItem('routineos_pomo_break_mins', String(safe));
    set((state) => ({
      pomodoroBreakMinutes: safe,
      focusSecondsLeft:
        !state.isFocusRunning && state.focusMode === 'break' ? safe * 60 : state.focusSecondsLeft,
    }));
  },
  themeMode: getInitialTheme(),
  setThemeMode: (themeMode) => {
    localStorage.setItem('routineos_theme_mode', themeMode);
    set({ themeMode });
  },
  accentPreset: getInitialAccent(),
  setAccentPreset: (accentPreset) => {
    localStorage.setItem('routineos_accent_preset', accentPreset);
    set({ accentPreset });
  },
  notificationsEnabled: getSavedBool('routineos_notify_enabled', true),
  setNotificationsEnabled: (notificationsEnabled) => {
    localStorage.setItem('routineos_notify_enabled', String(notificationsEnabled));
    set({ notificationsEnabled });
  },
  notifyOnPomodoroEnd: getSavedBool('routineos_notify_pomodoro', true),
  setNotifyOnPomodoroEnd: (notifyOnPomodoroEnd) => {
    localStorage.setItem('routineos_notify_pomodoro', String(notifyOnPomodoroEnd));
    set({ notifyOnPomodoroEnd });
  },
  notifyOnBlockStart: getSavedBool('routineos_notify_block', true),
  setNotifyOnBlockStart: (notifyOnBlockStart) => {
    localStorage.setItem('routineos_notify_block', String(notifyOnBlockStart));
    set({ notifyOnBlockStart });
  },
  blockReminderMinutesBefore: getSavedInt('routineos_notify_lead_mins', 5),
  setBlockReminderMinutesBefore: (blockReminderMinutesBefore) => {
    localStorage.setItem('routineos_notify_lead_mins', String(blockReminderMinutesBefore));
    set({ blockReminderMinutesBefore });
  },
  soundAlertsEnabled: getSavedBool('routineos_notify_sound', true),
  setSoundAlertsEnabled: (soundAlertsEnabled) => {
    localStorage.setItem('routineos_notify_sound', String(soundAlertsEnabled));
    set({ soundAlertsEnabled });
  },
}));
