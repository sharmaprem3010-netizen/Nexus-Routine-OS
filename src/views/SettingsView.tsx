import React, { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { User } from 'firebase/auth';
import {
  db,
  exportDatabaseToJSON,
  importDatabaseFromJSON,
  resetDatabaseToDefault,
  resetHealthScoreSection,
  resetTasksSection,
  resetBootcampSection,
  resetHabitsSection,
  resetMoodsSection,
} from '../db';
import { useAppStore, ThemeMode, AccentPreset } from '../store/useAppStore';
import { SEED_PROFILES } from '../db/seedBootcamp';
import {
  initAuth,
  googleSignIn,
  logout,
  getAccessToken,
  listDriveBackups,
  saveBackupToGoogleDrive,
  downloadBackupFromGoogleDrive,
  DriveBackupFile,
} from '../services/googleWorkspace';
import { GoogleSignInButton } from '../components/common/GoogleSignInButton';
import { PWAInstallButton } from '../components/common/PWAInstallButton';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendAppNotification,
} from '../utils/notifications';
import {
  Settings as SettingsIcon,
  Download,
  Upload,
  Lock,
  RotateCcw,
  Clock,
  Layers,
  Check,
  Plus,
  Trash2,
  Edit3,
  Eye,
  EyeOff,
  Palette,
  Cloud,
  RefreshCw,
  LogOut,
  AlertTriangle,
  Sun,
  Moon,
  Monitor,
  Bell,
  Smartphone,
} from 'lucide-react';

const THEME_MODES: { id: ThemeMode; label: string; subtitle: string; icon: React.FC<{ className?: string }> }[] = [
  {
    id: 'indigo-dark',
    label: 'Dark Indigo / Slate',
    subtitle: 'Default deep slate command center',
    icon: Monitor,
  },
  {
    id: 'oled-black',
    label: 'Midnight OLED Black',
    subtitle: 'True pitch-black zero-glare canvas',
    icon: Moon,
  },
  {
    id: 'light',
    label: 'Daylight Light Mode',
    subtitle: 'Crisp high-contrast daytime workspace',
    icon: Sun,
  },
];

const ACCENT_PRESETS: { id: AccentPreset; label: string; hex: string }[] = [
  { id: 'indigo', label: 'Indigo', hex: '#6366f1' },
  { id: 'emerald', label: 'Emerald', hex: '#10b981' },
  { id: 'cyan', label: 'Cyan', hex: '#06b6d4' },
  { id: 'amber', label: 'Amber', hex: '#f59e0b' },
  { id: 'rose', label: 'Rose', hex: '#f43f5e' },
];

export const SettingsView: React.FC = () => {
  const {
    activeProfileId,
    setActiveProfileId,
    setActiveTab,
    setIsPasscodeLocked,
    isFocusRunning,
    setFocusSecondsLeft,
    pomodoroWorkMinutes,
    setPomodoroWorkMinutes,
    pomodoroBreakMinutes,
    setPomodoroBreakMinutes,
    themeMode,
    setThemeMode,
    accentPreset,
    setAccentPreset,
    notificationsEnabled,
    setNotificationsEnabled,
    notifyOnPomodoroEnd,
    setNotifyOnPomodoroEnd,
    notifyOnBlockStart,
    setNotifyOnBlockStart,
    blockReminderMinutesBefore,
    setBlockReminderMinutesBefore,
    soundAlertsEnabled,
    setSoundAlertsEnabled,
  } = useAppStore();

  const [browserPerm, setBrowserPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermission()
  );

  const routines = useLiveQuery(() => db.routines.toArray(), []);
  const profileList = routines && routines.length > 0 ? routines : SEED_PROFILES;

  const [passcodeEnabled, setPasscodeEnabled] = useState(
    () => localStorage.getItem('routineos_passcode_enabled') === 'true'
  );
  const [pinCode, setPinCode] = useState(
    () => localStorage.getItem('routineos_passcode') || '1234'
  );
  const [showPin, setShowPin] = useState(false);

  // Create / Edit Routine state inside Settings
  const [newRoutineName, setNewRoutineName] = useState('');
  const [newRoutineDesc, setNewRoutineDesc] = useState('');
  const [newRoutineBlank, setNewRoutineBlank] = useState(true);
  const [editingRoutineId, setEditingRoutineId] = useState<string | null>(null);

  const [pomodoroWork, setPomodoroWork] = useState(pomodoroWorkMinutes);
  const [pomodoroBreak, setPomodoroBreak] = useState(pomodoroBreakMinutes);
  const [wakeTarget, setWakeTarget] = useState('06:30');
  const [sleepTarget, setSleepTarget] = useState('23:00');
  const [statusMessage, setStatusMessage] = useState('');
  const [isResetting, setIsResetting] = useState(false);

  // Google Drive Cloud Sync state
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [driveBackups, setDriveBackups] = useState<DriveBackupFile[]>([]);
  const [isSyncingDrive, setIsSyncingDrive] = useState(false);
  const [driveError, setDriveError] = useState('');
  const [confirmOverwriteModal, setConfirmOverwriteModal] = useState<DriveBackupFile | null>(null);
  const [confirmRestoreModal, setConfirmRestoreModal] = useState<DriveBackupFile | null>(null);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 3500);
  };

  useEffect(() => {
    db.settings.get('user-settings').then((saved) => {
      if (saved) {
        if (saved.pomodoroWorkMinutes) {
          setPomodoroWork(saved.pomodoroWorkMinutes);
          setPomodoroWorkMinutes(saved.pomodoroWorkMinutes);
        }
        if (saved.pomodoroBreakMinutes) {
          setPomodoroBreak(saved.pomodoroBreakMinutes);
          setPomodoroBreakMinutes(saved.pomodoroBreakMinutes);
        }
        if (saved.wakeTime) setWakeTarget(saved.wakeTime);
        if (saved.sleepTime) setSleepTarget(saved.sleepTime);
      }
    });
    const unsub = initAuth(
      (user) => {
        setGoogleUser(user);
        setNeedsAuth(false);
        refreshDriveBackups();
      },
      () => {
        setNeedsAuth(true);
      }
    );
    return () => unsub();
  }, []);

  const refreshDriveBackups = async () => {
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    try {
      setIsSyncingDrive(true);
      setDriveError('');
      const files = await listDriveBackups();
      setDriveBackups(files);
    } catch (err: any) {
      setDriveError(err.message || 'Unable to list Google Drive backups.');
    } finally {
      setIsSyncingDrive(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsSigningIn(true);
    setDriveError('');
    try {
      const res = await googleSignIn();
      if (res) {
        setGoogleUser(res.user);
        setNeedsAuth(false);
        const files = await listDriveBackups();
        setDriveBackups(files);
        showToast(`Connected Google Drive (${res.user.email || res.user.displayName})`);
      }
    } catch (err: any) {
      setDriveError(err.message || 'Google Sign-In was cancelled or failed.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    await logout();
    setGoogleUser(null);
    setNeedsAuth(true);
    setDriveBackups([]);
    showToast('Disconnected from Google Drive');
  };

  const initiateCloudBackup = async () => {
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    // Check if an existing backup file already exists so we can ask explicit user confirmation before overwriting
    if (driveBackups.length > 0) {
      setConfirmOverwriteModal(driveBackups[0]);
    } else {
      await executeCloudBackup();
    }
  };

  const executeCloudBackup = async (existingFileId?: string) => {
    setConfirmOverwriteModal(null);
    setIsSyncingDrive(true);
    setDriveError('');
    try {
      const jsonContent = await exportDatabaseToJSON();
      await saveBackupToGoogleDrive(jsonContent, existingFileId);
      const updated = await listDriveBackups();
      setDriveBackups(updated);
      showToast(
        existingFileId
          ? 'Cloud backup updated in Google Drive!'
          : 'New backup saved to Google Drive!'
      );
    } catch (err: any) {
      setDriveError(err.message || 'Failed to upload backup to Google Drive.');
    } finally {
      setIsSyncingDrive(false);
    }
  };

  const executeCloudRestore = async (file: DriveBackupFile) => {
    setConfirmRestoreModal(null);
    setIsSyncingDrive(true);
    setDriveError('');
    try {
      const rawJson = await downloadBackupFromGoogleDrive(file.id);
      const ok = await importDatabaseFromJSON(rawJson);
      if (ok) {
        showToast(`Restored "${file.name}" from Google Drive!`);
      } else {
        setDriveError('Downloaded file had an invalid backup format.');
      }
    } catch (err: any) {
      setDriveError(err.message || 'Failed to download backup from Google Drive.');
    } finally {
      setIsSyncingDrive(false);
    }
  };

  // Auto-save Passcode settings immediately when toggled or edited
  const handleTogglePasscode = (enabled: boolean) => {
    setPasscodeEnabled(enabled);
    localStorage.setItem('routineos_passcode_enabled', enabled ? 'true' : 'false');
    if (!localStorage.getItem('routineos_passcode')) {
      localStorage.setItem('routineos_passcode', pinCode || '1234');
    }
    showToast(
      enabled
        ? `Passcode lock enabled (PIN: ${pinCode || '1234'})`
        : 'Passcode auto-lock disabled'
    );
  };

  const handlePinChange = (val: string) => {
    const cleaned = val.replace(/\D/g, '').slice(0, 4);
    setPinCode(cleaned);
    if (cleaned.length === 4) {
      localStorage.setItem('routineos_passcode', cleaned);
      showToast(`4-Digit PIN saved (${cleaned})`);
    }
  };

  const handleLockNow = () => {
    const validPin = pinCode.length === 4 ? pinCode : '1234';
    localStorage.setItem('routineos_passcode', validPin);
    setPinCode(validPin);
    setIsPasscodeLocked(true);
  };

  const handleSavePreferences = async () => {
    const validPin = pinCode.length === 4 ? pinCode : '1234';
    localStorage.setItem('routineos_passcode_enabled', passcodeEnabled ? 'true' : 'false');
    localStorage.setItem('routineos_passcode', validPin);
    setPomodoroWorkMinutes(pomodoroWork);
    setPomodoroBreakMinutes(pomodoroBreak);
    await db.settings.put({
      id: 'user-settings',
      theme: themeMode === 'light' ? 'light' : 'dark',
      aiProvider: 'gemini',
      passcodeEnabled,
      passcodeHash: validPin,
      pomodoroWorkMinutes: pomodoroWork,
      pomodoroBreakMinutes: pomodoroBreak,
      wakeTime: wakeTarget,
      sleepTime: sleepTarget,
      ambientSound: 'rain',
    });
    if (!isFocusRunning) {
      setFocusSecondsLeft(pomodoroWork * 60);
    }
    showToast(`Preferences saved! Focus timer set to ${pomodoroWork}m / ${pomodoroBreak}m.`);
  };

  const handleExportData = async () => {
    const jsonString = await exportDatabaseToJSON();
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `personal-routine-os-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('Database exported to JSON file!');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const ok = await importDatabaseFromJSON(text);
    if (ok) {
      showToast('Database imported and restored successfully!');
    } else {
      showToast('Failed to import database. Please check the JSON format.');
    }
  };

  const handleResetToDefaultSeed = async () => {
    setIsResetting(true);
    try {
      await resetDatabaseToDefault();
      window.dispatchEvent(new Event('routineos-health-reset'));
      showToast('All routine, task, habit, and bootcamp data restored to default state!');
    } finally {
      setIsResetting(false);
    }
  };

  const handleResetAllToZero = async () => {
    setIsResetting(true);
    try {
      localStorage.setItem('routineos_health_reset', 'true');
      await Promise.all([
        resetHealthScoreSection(),
        resetTasksSection(),
        resetBootcampSection(),
        resetHabitsSection(),
        resetMoodsSection(),
      ]);
      window.dispatchEvent(new Event('routineos-health-reset'));
      showToast('All progress metrics reset to 0!');
    } finally {
      setIsResetting(false);
    }
  };

  const handleCreateOrUpdateRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoutineName.trim()) return;

    if (editingRoutineId) {
      const existing = profileList.find((p) => p.id === editingRoutineId);
      if (existing) {
        await db.routines.put({
          ...existing,
          name: newRoutineName.trim(),
          description: newRoutineDesc.trim() || 'Custom routine profile',
        });
        showToast(`Updated routine "${newRoutineName.trim()}"!`);
      }
      setEditingRoutineId(null);
      setNewRoutineName('');
      setNewRoutineDesc('');
    } else {
      const newId = `routine-${Date.now()}`;
      await db.routines.add({
        id: newId,
        name: newRoutineName.trim(),
        description: newRoutineDesc.trim() || 'My custom personal routine',
        color: '#10b981',
      });

      if (!newRoutineBlank) {
        const currentBlocks = await db.blocks
          .where('profileId')
          .equals(activeProfileId)
          .toArray();
        await db.blocks.bulkPut(
          currentBlocks.map((b, idx) => ({
            ...b,
            id: `${newId}-b-${idx}`,
            profileId: newId,
          }))
        );
      }

      setActiveProfileId(newId);
      setNewRoutineName('');
      setNewRoutineDesc('');
      showToast(`Created and activated "${newRoutineName.trim()}"!`);
    }
  };

  const handleDeleteRoutine = async (id: string) => {
    if (profileList.length <= 1) return;
    await db.routines.delete(id);
    const keys = await db.blocks.where('profileId').equals(id).primaryKeys();
    await db.blocks.bulkDelete(keys);
    const next = profileList.find((p) => p.id !== id);
    if (next) setActiveProfileId(next.id);
    showToast('Routine profile deleted.');
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07]">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
            <SettingsIcon className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-100">
              Settings, Cloud Sync & Appearance
            </h1>
            <p className="text-xs text-slate-400">
              Theme & Accent Picker · Google Drive Cloud Sync · Personal Routines · Passcode Lock
            </p>
          </div>
        </div>

        <button
          onClick={handleResetToDefaultSeed}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-300 bg-rose-950/50 border border-rose-500/30 hover:bg-rose-900/60 transition self-start sm:self-center"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset All</span>
        </button>
      </div>

      {statusMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center gap-2 shadow-lg animate-in fade-in duration-150">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* 1. Custom Theme & Accent Picker */}
      <div className="p-6 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-5">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <Palette className="w-4 h-4 text-indigo-400" />
            <span>Appearance: Theme Mode & Accent Color</span>
          </h3>
          <button
            onClick={() => {
              setThemeMode('indigo-dark');
              setAccentPreset('indigo');
              showToast('Reset appearance to Default Dark Indigo');
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-300 bg-slate-800/90 hover:bg-slate-700 border border-slate-700 transition"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>

        {/* Surface Mode Selector */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-300 block">
            Workspace Surface Theme
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {THEME_MODES.map((m) => {
              const Icon = m.icon;
              const active = themeMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setThemeMode(m.id);
                    showToast(`Switched theme to ${m.label}`);
                  }}
                  className={`p-3.5 rounded-xl border text-left transition flex items-start gap-3 ${
                    active
                      ? 'bg-indigo-950/50 border-indigo-500/60 ring-1 ring-indigo-500/30'
                      : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div
                    className={`p-2 rounded-lg shrink-0 ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                      <span>{m.label}</span>
                      {active && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                      {m.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Accent Color Swatches */}
        <div className="space-y-2 pt-1">
          <label className="text-xs font-semibold text-slate-300 block">
            Primary Brand Accent Color
          </label>
          <div className="flex flex-wrap items-center gap-2.5">
            {ACCENT_PRESETS.map((preset) => {
              const active = accentPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setAccentPreset(preset.id);
                    showToast(`Accent color set to ${preset.label}`);
                  }}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition ${
                    active
                      ? 'bg-slate-800 border-white/40 text-slate-100 shadow-sm'
                      : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: preset.hex }}
                  />
                  <span>{preset.label}</span>
                  {active && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Google Drive Cloud Sync (Backup & Restore) */}
      <div className="p-6 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <Cloud className="w-4 h-4 text-sky-400" />
            <span>Google Drive Cloud Sync (Cross-Device Backup & Restore)</span>
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('calendar')}
              className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
            >
              Google Calendar Sync →
            </button>
          </div>
        </div>

        <p className="text-xs text-slate-400 leading-relaxed">
          Sync your complete Personal Routine OS database (routines, tasks, habits, 40-day AI bootcamp progress, study logs, and notes) to your personal <strong>Google Drive</strong> so you can restore it across your phone, tablet, or laptop with 1 click.
        </p>

        {driveError && (
          <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{driveError}</span>
          </div>
        )}

        {needsAuth ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="space-y-1">
              <div className="text-xs font-bold text-slate-100">
                Connect your Google Account
              </div>
              <p className="text-[11px] text-slate-400">
                Sign in with Google to save and restore encrypted JSON snapshots in your Google Drive.
              </p>
            </div>
            <GoogleSignInButton
              onClick={handleGoogleLogin}
              isLoading={isSigningIn}
              label="Sign in with Google"
            />
          </div>
        ) : (
          <div className="space-y-4">
            {/* Connected Account Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-900/90 border border-slate-800">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <div>
                  <div className="text-xs font-bold text-slate-100">
                    Connected to Google Drive
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {googleUser?.email || googleUser?.displayName || 'Authenticated User'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={initiateCloudBackup}
                  disabled={isSyncingDrive}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 transition"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>
                    {isSyncingDrive
                      ? 'Syncing...'
                      : driveBackups.length > 0
                      ? 'Update Cloud Backup in Drive'
                      : 'Save Backup to Google Drive'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={refreshDriveBackups}
                  disabled={isSyncingDrive}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
                  title="Refresh Drive backups list"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingDrive ? 'animate-spin' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={handleGoogleLogout}
                  className="flex items-center gap-1 px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-rose-950/60 text-slate-300 hover:text-rose-300 border border-slate-700 text-xs transition"
                  title="Sign out of Google"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>

            {/* Cloud Backups List */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">
                Saved Snapshots in Your Google Drive ({driveBackups.length})
              </div>
              {driveBackups.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800/80 text-xs text-slate-400">
                  No cloud backups found in your Google Drive yet. Click <strong>Save Backup to Google Drive</strong> above to create your first cloud snapshot.
                </div>
              ) : (
                <div className="space-y-2">
                  {driveBackups.map((file) => (
                    <div
                      key={file.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-900/70 border border-slate-800"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-100 truncate">
                          {file.name}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          Last synced:{' '}
                          {file.modifiedTime
                            ? new Date(file.modifiedTime).toLocaleString()
                            : 'Just now'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setConfirmRestoreModal(file)}
                        disabled={isSyncingDrive}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-200 bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-500/40 transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Restore from Drive</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Modal before overwriting existing Google Drive Backup */}
      {confirmOverwriteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0f172a] border border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5 text-amber-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h4 className="text-sm font-bold text-slate-100">
                Update Existing Backup in Google Drive?
              </h4>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              This will overwrite your existing Google Drive backup file{' '}
              <span className="font-mono font-semibold text-slate-100">
                "{confirmOverwriteModal.name}"
              </span>{' '}
              (last modified{' '}
              {confirmOverwriteModal.modifiedTime
                ? new Date(confirmOverwriteModal.modifiedTime).toLocaleString()
                : 'previously'}
              ) with your current local database state.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOverwriteModal(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => executeCloudBackup()}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-600"
              >
                Save as New File Instead
              </button>
              <button
                type="button"
                onClick={() => executeCloudBackup(confirmOverwriteModal.id)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500"
              >
                Confirm Overwrite
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal before restoring from Google Drive */}
      {confirmRestoreModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#0f172a] border border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5 text-emerald-400">
              <Download className="w-5 h-5 shrink-0" />
              <h4 className="text-sm font-bold text-slate-100">
                Restore Database from Google Drive?
              </h4>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              This will replace your current local routine, tasks, habits, and bootcamp state with the snapshot{' '}
              <span className="font-mono font-semibold text-slate-100">
                "{confirmRestoreModal.name}"
              </span>{' '}
              from your Google Drive.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRestoreModal(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => executeCloudRestore(confirmRestoreModal)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500"
              >
                Confirm Restore
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Create & Edit Personal Routine Profiles */}
      <div className="p-6 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-400" />
            <span>Create & Edit Personal Routines</span>
          </h3>
          <button
            onClick={() => setActiveTab('routine')}
            className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
          >
            Open Timeline Builder →
          </button>
        </div>

        <p className="text-xs text-slate-400">
          Switch between your routine profiles or create your own personal routine from scratch. After creating a routine, add or drag time blocks in <strong>Today's Routine</strong>.
        </p>

        {/* Existing Profiles List */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {profileList.map((prof) => {
            const isActive = activeProfileId === prof.id;
            return (
              <div
                key={prof.id}
                className={`p-3 rounded-xl border flex items-center justify-between gap-2 transition ${
                  isActive
                    ? 'bg-indigo-950/40 border-indigo-500/50'
                    : 'bg-slate-900/70 border-slate-800'
                }`}
              >
                <div
                  onClick={() => setActiveProfileId(prof.id)}
                  className="cursor-pointer min-w-0 flex-1"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: prof.color || '#6366f1' }}
                    />
                    <span className="text-xs font-bold text-slate-100 truncate">
                      {prof.name}
                    </span>
                    {isActive && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">
                    {prof.description}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => {
                      setEditingRoutineId(prof.id);
                      setNewRoutineName(prof.name);
                      setNewRoutineDesc(prof.description);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800 transition"
                    title="Rename / Edit routine"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  {profileList.length > 1 && (
                    <button
                      onClick={() => handleDeleteRoutine(prof.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition"
                      title="Delete routine"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Form to Create or Edit Routine */}
        <form
          onSubmit={handleCreateOrUpdateRoutine}
          className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200">
              {editingRoutineId ? 'Edit Selected Routine' : '+ Create New Personal Routine'}
            </span>
            {editingRoutineId && (
              <button
                type="button"
                onClick={() => {
                  setEditingRoutineId(null);
                  setNewRoutineName('');
                  setNewRoutineDesc('');
                }}
                className="text-[11px] text-slate-400 hover:text-slate-200"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={newRoutineName}
              onChange={(e) => setNewRoutineName(e.target.value)}
              placeholder="Routine Name (e.g., My Personal Routine)"
              className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
            />
            <input
              type="text"
              value={newRoutineDesc}
              onChange={(e) => setNewRoutineDesc(e.target.value)}
              placeholder="Short description (e.g., Morning gym + coding)"
              className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {!editingRoutineId ? (
              <div className="flex items-center gap-3 text-xs text-slate-300">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={newRoutineBlank}
                    onChange={() => setNewRoutineBlank(true)}
                    className="text-indigo-600"
                  />
                  <span>Start Blank (Empty Schedule)</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={!newRoutineBlank}
                    onChange={() => setNewRoutineBlank(false)}
                    className="text-indigo-600"
                  />
                  <span>Copy Current Blocks</span>
                </label>
              </div>
            ) : (
              <div />
            )}

            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{editingRoutineId ? 'Save Routine Changes' : 'Create Personal Routine'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* 4. Data Backup & Local-First Management */}
      <div className="p-6 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-4">
        <h3 className="text-sm font-bold text-slate-100 pb-2 border-b border-slate-800 flex items-center gap-2">
          <Download className="w-4 h-4 text-emerald-400" />
          <span>Local Data Ownership (Export, Import & Reset)</span>
        </h3>
        <p className="text-xs text-slate-400 leading-relaxed">
          You fully own and control your data. Everything is stored directly in your browser's IndexedDB. Export a complete snapshot at any time, import a backup, or reset your data below.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            onClick={handleExportData}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Database (JSON)</span>
          </button>

          <label className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-slate-400" />
            <span>Import Database (JSON)</span>
            <input
              type="file"
              accept=".json"
              onChange={handleImportFile}
              className="hidden"
            />
          </label>

          <button
            onClick={handleResetToDefaultSeed}
            disabled={isResetting}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-rose-200 bg-rose-950/80 hover:bg-rose-900 border border-rose-500/40 rounded-lg transition active:scale-95"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? 'animate-spin' : ''}`} />
            <span>{isResetting ? 'Resetting...' : 'Reset to Default State'}</span>
          </button>

          <button
            onClick={handleResetAllToZero}
            disabled={isResetting}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-amber-200 bg-amber-950/70 hover:bg-amber-900/80 border border-amber-500/40 rounded-lg transition active:scale-95"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All Progress to 0</span>
          </button>
        </div>
      </div>

      {/* 5. Passcode Privacy Lock (Always Visible Controls & Instructions) */}
      <div className="p-6 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-400" />
            <span>Passcode Privacy Lock</span>
          </h3>
          <span className="text-[11px] font-mono text-emerald-400">
            Current PIN: {showPin ? pinCode || '1234' : '••••'}
          </span>
        </div>

        {/* How to use guide */}
        <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs text-slate-300 space-y-1">
          <p className="font-semibold text-slate-100">How to use Passcode Lock:</p>
          <p className="text-slate-400">
            1. Set your 4-digit PIN below (default is <code className="text-emerald-400 font-mono">1234</code>).
            2. Click <strong>Lock Screen Now</strong> (or the <Lock className="w-3 h-3 inline" /> icon in the top bar) whenever you step away.
            3. Turn on <strong>Require Passcode on Startup</strong> to automatically lock Routine OS when the page opens.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center pt-1">
          {/* PIN Input */}
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1.5">
              Set 4-Digit PIN (Auto-saves)
            </label>
            <div className="flex items-center gap-2">
              <input
                type={showPin ? 'text' : 'password'}
                maxLength={4}
                value={pinCode}
                onChange={(e) => handlePinChange(e.target.value)}
                placeholder="1234"
                className="w-28 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-center font-mono font-bold text-sm tracking-widest text-slate-100 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={() => setShowPin(!showPin)}
                className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200"
                title={showPin ? 'Hide PIN' : 'Show PIN'}
              >
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Startup Auto-Lock Toggle */}
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1.5">
              Lock on App Startup
            </label>
            <button
              type="button"
              onClick={() => handleTogglePasscode(!passcodeEnabled)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition flex items-center gap-2 ${
                passcodeEnabled
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  passcodeEnabled ? 'bg-emerald-400' : 'bg-slate-500'
                }`}
              />
              <span>{passcodeEnabled ? 'Enabled on Startup' : 'Disabled on Startup'}</span>
            </button>
          </div>

          {/* Instant Lock Button */}
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-1.5">
              Instant Privacy Lock
            </label>
            <button
              type="button"
              onClick={handleLockNow}
              className="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-amber-200 bg-amber-950/70 hover:bg-amber-900 border border-amber-500/40 rounded-lg transition active:scale-95"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock Screen Now</span>
            </button>
          </div>
        </div>
      </div>

      {/* 6. Pomodoro & Routine Targets */}
      <div className="p-6 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-400" />
            <span>Timer Defaults & Pacing</span>
          </h3>
          <button
            type="button"
            onClick={async () => {
              setPomodoroWork(25);
              setPomodoroBreak(5);
              setWakeTarget('06:30');
              setSleepTarget('23:00');
              if (!isFocusRunning) {
                setFocusSecondsLeft(25 * 60);
              }
              showToast('Reset timer defaults to 25m work / 5m break');
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-300 bg-slate-800/90 hover:bg-slate-700 border border-slate-700 transition"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-slate-300 block mb-1">
              Pomodoro Focus Length (Minutes)
            </label>
            <input
              type="number"
              value={pomodoroWork}
              onChange={(e) => setPomodoroWork(Number(e.target.value))}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 font-mono"
            />
          </div>
          <div>
            <label className="text-xs text-slate-300 block mb-1">
              Pomodoro Break Length (Minutes)
            </label>
            <input
              type="number"
              value={pomodoroBreak}
              onChange={(e) => setPomodoroBreak(Number(e.target.value))}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-slate-300 block mb-1">Target Wake-up Time</label>
            <input
              type="time"
              value={wakeTarget}
              onChange={(e) => setWakeTarget(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 font-mono"
            />
          </div>
          <div>
            <label className="text-xs text-slate-300 block mb-1">Target Sleep Time</label>
            <input
              type="time"
              value={sleepTarget}
              onChange={(e) => setSleepTarget(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 font-mono"
            />
          </div>
        </div>

        <div className="pt-2">
          <button
            onClick={handleSavePreferences}
            className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm transition"
          >
            Save All Preferences
          </button>
        </div>
      </div>

      {/* 7. Browser Notification Reminders & PWA Standalone Install */}
      <div className="p-6 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
          <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
            <Bell className="w-4 h-4 text-emerald-400" />
            <span>Browser Notification Reminders & Standalone PWA App</span>
          </h3>
          <span className="text-[11px] font-mono text-slate-400">
            Permission:{' '}
            <strong
              className={
                browserPerm === 'granted'
                  ? 'text-emerald-400'
                  : browserPerm === 'denied'
                  ? 'text-rose-400'
                  : 'text-amber-400'
              }
            >
              {browserPerm.toUpperCase()}
            </strong>
          </span>
        </div>

        <p className="text-xs text-slate-400 leading-relaxed">
          Receive optional desktop and in-app notifications when a <strong>Pomodoro Focus Sprint</strong> finishes or when your next <strong>Routine Time Block</strong> is about to start. You can also install Personal Routine OS as a standalone offline app.
        </p>

        {/* Action Buttons: Enable Browser Permission, Test Notification, Install PWA */}
        <div className="flex flex-wrap items-center gap-2.5">
          {browserPerm !== 'granted' && browserPerm !== 'unsupported' && (
            <button
              type="button"
              onClick={async () => {
                const res = await requestNotificationPermission();
                setBrowserPerm(res);
                setNotificationsEnabled(true);
                showToast(
                  res === 'granted'
                    ? 'Browser desktop notifications enabled!'
                    : 'In-app & audio notification alerts active!'
                );
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 transition"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Grant Browser Notification Permission</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              sendAppNotification({
                title: 'Personal Routine OS Reminder Active 🔔',
                body: 'Pomodoro timer alerts and Routine Time Block transition reminders are working!',
                type: 'test',
                playSound: soundAlertsEnabled,
                actionTab: 'routine',
                actionLabel: 'View Routine',
              });
              showToast('Sent test notification & chime!');
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-indigo-200 bg-indigo-950/70 hover:bg-indigo-900 border border-indigo-500/40 transition"
          >
            <Bell className="w-3.5 h-3.5 text-indigo-400" />
            <span>Send Test Notification</span>
          </button>

          <PWAInstallButton variant="settings" />
        </div>

        {/* Toggle Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-slate-100">Master Reminders Switch</div>
              <div className="text-[11px] text-slate-400">Enable all routine & timer reminders</div>
            </div>
            <button
              type="button"
              onClick={() => setNotificationsEnabled(!notificationsEnabled)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                notificationsEnabled
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              {notificationsEnabled ? 'Enabled' : 'Paused'}
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-slate-100">Pomodoro Session Finish</div>
              <div className="text-[11px] text-slate-400">Notify when 25m sprint or 5m break ends</div>
            </div>
            <button
              type="button"
              onClick={() => setNotifyOnPomodoroEnd(!notifyOnPomodoroEnd)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                notifyOnPomodoroEnd
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              {notifyOnPomodoroEnd ? 'Active' : 'Off'}
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-slate-100">Routine Time Block Transitions</div>
              <div className="text-[11px] text-slate-400">Alert before & when next block starts</div>
            </div>
            <button
              type="button"
              onClick={() => setNotifyOnBlockStart(!notifyOnBlockStart)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                notifyOnBlockStart
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              {notifyOnBlockStart ? 'Active' : 'Off'}
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-slate-100">Advance Warning Lead Time</div>
              <div className="text-[11px] text-slate-400">Minutes before next Routine Block starts</div>
            </div>
            <select
              value={blockReminderMinutesBefore}
              onChange={(e) => setBlockReminderMinutesBefore(Number(e.target.value))}
              className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100"
            >
              <option value={0}>At start time only (0m)</option>
              <option value={5}>5 mins before + start</option>
              <option value={10}>10 mins before + start</option>
              <option value={15}>15 mins before + start</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
};
