import React, { useState, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, resetCalendarEventsSection } from '../db';
import { useAppStore } from '../store/useAppStore';
import { GoogleSignInButton } from '../components/common/GoogleSignInButton';
import {
  initAuth,
  googleSignIn,
  logout,
  fetchGoogleCalendarEvents,
  pushEventsToGoogleCalendar,
} from '../services/googleWorkspace';
import { User } from 'firebase/auth';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Download,
  Upload,
  Plus,
  X,
  RefreshCw,
  CloudUpload,
  Check,
  RotateCcw,
  LogOut,
  AlertCircle,
} from 'lucide-react';

export const CalendarView: React.FC = () => {
  const { activeProfileId } = useAppStore();
  const [viewType, setViewType] = useState<'month' | 'week' | 'day'>('month');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  // Google Calendar OAuth state
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [isPushConfirmOpen, setIsPushConfirmOpen] = useState(false);

  // Add Event modal state
  const [isAddEventOpen, setIsAddEventOpen] = useState(false);
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(new Date().toISOString().split('T')[0]);
  const [evCategory, setEvCategory] = useState<'routine' | 'exam' | 'deadline' | 'personal'>(
    'exam'
  );

  useEffect(() => {
    const unsub = initAuth(
      (user) => {
        setGoogleUser(user);
        setNeedsAuth(false);
      },
      () => {
        setGoogleUser(null);
        setNeedsAuth(true);
      }
    );
    return unsub;
  }, []);

  const tasks = useLiveQuery(() => db.tasks.toArray(), []) || [];
  const events = useLiveQuery(() => db.events.toArray(), []) || [];
  const blocks =
    useLiveQuery(
      () => db.blocks.where('profileId').equals(activeProfileId).toArray(),
      [activeProfileId]
    ) || [];

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const showToast = (msg: string) => {
    setSyncStatus(msg);
    setTimeout(() => setSyncStatus(null), 3500);
  };

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const res = await googleSignIn();
      if (res) {
        setGoogleUser(res.user);
        setNeedsAuth(false);
        showToast(`Connected to Google Calendar as ${res.user.email}`);
      }
    } catch (err: any) {
      showToast('Google Sign-In was cancelled or failed.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handlePullFromGoogleCalendar = async () => {
    setIsSyncing(true);
    try {
      const items = await fetchGoogleCalendarEvents();
      let importedCount = 0;
      for (const item of items) {
        if (!item.summary) continue;
        const startIso =
          item.start?.dateTime ||
          (item.start?.date ? new Date(`${item.start.date}T09:00:00`).toISOString() : null);
        if (!startIso) continue;
        const endIso = item.end?.dateTime || startIso;
        await db.events.put({
          id: `gcal-${item.id}`,
          title: item.summary,
          startDate: startIso,
          endDate: endIso,
          category: 'personal',
          color: '#38bdf8',
        });
        importedCount++;
      }
      showToast(`Imported ${importedCount} event(s) from Google Calendar!`);
    } catch (err: any) {
      if (err.message === 'AUTH_REQUIRED') {
        setNeedsAuth(true);
        showToast('Please sign in with Google to sync calendar events.');
      } else {
        showToast(`Sync failed: ${err.message}`);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleConfirmPushToGoogle = async () => {
    setIsPushConfirmOpen(false);
    setIsSyncing(true);
    try {
      const localEvents = events.filter((e) => !e.id.startsWith('gcal-'));
      const { createdCount } = await pushEventsToGoogleCalendar(localEvents);
      showToast(`Successfully pushed ${createdCount} event(s) to your Google Calendar!`);
    } catch (err: any) {
      if (err.message === 'AUTH_REQUIRED') {
        setNeedsAuth(true);
        showToast('Please sign in with Google to push events.');
      } else {
        showToast(`Push failed: ${err.message}`);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const prevPeriod = () => {
    if (viewType === 'month') setCurrentDate(new Date(year, month - 1, 1));
    else if (viewType === 'week')
      setCurrentDate(new Date(currentDate.getTime() - 7 * 86400000));
    else setCurrentDate(new Date(currentDate.getTime() - 86400000));
  };

  const nextPeriod = () => {
    if (viewType === 'month') setCurrentDate(new Date(year, month + 1, 1));
    else if (viewType === 'week')
      setCurrentDate(new Date(currentDate.getTime() + 7 * 86400000));
    else setCurrentDate(new Date(currentDate.getTime() + 86400000));
  };

  const firstDayIndex = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthName = currentDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const handleDropTaskOnDay = async (dayNum: number) => {
    if (!draggedTaskId) return;
    const targetDate = new Date(year, month, dayNum, 18, 0, 0);
    await db.tasks.update(draggedTaskId, { deadline: targetDate.toISOString() });
    setDraggedTaskId(null);
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    const iso = new Date(`${evDate}T10:00:00`).toISOString();
    await db.events.add({
      id: `ev-${Date.now()}`,
      title: evTitle.trim(),
      startDate: iso,
      endDate: iso,
      category: evCategory,
    });
    setEvTitle('');
    setIsAddEventOpen(false);
  };

  // Export ICS
  const handleExportICS = () => {
    let icsContent = 'BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Personal Routine OS//EN\n';
    tasks.forEach((t) => {
      if (t.deadline) {
        const dStr = t.deadline.replace(/[-:]/g, '').slice(0, 15) + 'Z';
        icsContent += `BEGIN:VEVENT\nSUMMARY:${t.title}\nDTSTART:${dStr}\nDTEND:${dStr}\nDESCRIPTION:${t.category} - Priority: ${t.priority}\nEND:VEVENT\n`;
      }
    });
    events.forEach((ev) => {
      const dStr = ev.startDate.replace(/[-:]/g, '').slice(0, 15) + 'Z';
      icsContent += `BEGIN:VEVENT\nSUMMARY:${ev.title}\nDTSTART:${dStr}\nDTEND:${dStr}\nDESCRIPTION:Category: ${ev.category}\nEND:VEVENT\n`;
    });
    icsContent += 'END:VCALENDAR';

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `RoutineOS-Calendar-${year}-${month + 1}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Import ICS
  const handleImportICS = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const blocksMatch = text.split('BEGIN:VEVENT').slice(1);
    for (const raw of blocksMatch) {
      const summaryMatch = raw.match(/SUMMARY:(.*)/);
      const dtStartMatch = raw.match(/DTSTART(?:;[^:]*)?:(\d{8})/);
      if (summaryMatch) {
        const title = summaryMatch[1].trim();
        let dateIso = new Date().toISOString();
        if (dtStartMatch) {
          const s = dtStartMatch[1];
          dateIso = new Date(
            `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T12:00:00`
          ).toISOString();
        }
        await db.events.add({
          id: `ics-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          startDate: dateIso,
          endDate: dateIso,
          category: 'personal',
        });
      }
    }
  };

  // Compute current week dates for Week View
  const startOfWeek = new Date(currentDate);
  startOfWeek.setDate(currentDate.getDate() - currentDate.getDay());
  const weekDays = Array.from({ length: 7 }).map((_, idx) => {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + idx);
    return d;
  });

  const localPushableEvents = events.filter((e) => !e.id.startsWith('gcal-'));

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col gap-4 p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
              <CalendarIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-100">
                Calendar & 1-Click Google Calendar Sync
              </h1>
              <p className="text-xs text-slate-400">
                Month / Week / Day views · Live Google Calendar OAuth sync · ICS Import & Export
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5">
              {(['month', 'week', 'day'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setViewType(mode)}
                  className={`px-3 py-1 text-xs font-semibold rounded capitalize ${
                    viewType === mode
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <button
              onClick={() => resetCalendarEventsSection()}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg hover:bg-rose-900/60 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            <button
              onClick={() => setIsAddEventOpen(true)}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Event</span>
            </button>

            <button
              onClick={handleExportICS}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-900 border border-slate-800 rounded-lg hover:text-white"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export ICS</span>
            </button>

            <label className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-900 border border-slate-800 rounded-lg hover:text-white cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Import ICS</span>
              <input type="file" accept=".ics" onChange={handleImportICS} className="hidden" />
            </label>
          </div>
        </div>

        {/* Live Google Calendar OAuth Sync Bar */}
        <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="font-semibold text-slate-200">Google Calendar Live Sync:</span>
            {!needsAuth && googleUser ? (
              <span className="text-emerald-400 font-mono">{googleUser.email}</span>
            ) : (
              <span className="text-slate-400">
                Sign in with Google to pull or push calendar events in 1 click
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {needsAuth ? (
              <GoogleSignInButton
                onClick={handleGoogleLogin}
                isLoading={isLoggingIn}
                label="Sign in with Google Calendar"
              />
            ) : (
              <>
                <button
                  onClick={handlePullFromGoogleCalendar}
                  disabled={isSyncing}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-sky-200 bg-sky-950/70 hover:bg-sky-900 border border-sky-500/30 transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>Pull from Google Calendar</span>
                </button>
                <button
                  onClick={() => setIsPushConfirmOpen(true)}
                  disabled={isSyncing}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-200 bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-500/30 transition"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  <span>Push {localPushableEvents.length} Events to Google</span>
                </button>
                <button
                  onClick={() => logout()}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 bg-slate-900 border border-slate-800"
                  title="Sign out of Google"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {syncStatus && (
        <div className="p-3.5 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{syncStatus}</span>
        </div>
      )}

      {/* Calendar Body */}
      <div className="p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <h2 className="text-base font-bold text-slate-100">
            {viewType === 'day'
              ? currentDate.toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })
              : monthName}
          </h2>
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="date"
              value={currentDate.toISOString().split('T')[0]}
              onChange={(e) => {
                if (e.target.value) {
                  setCurrentDate(new Date(`${e.target.value}T12:00:00`));
                }
              }}
              className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-200 font-mono focus:outline-none focus:border-indigo-500"
              title="Jump to specific date"
            />
            <button
              onClick={prevPeriod}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setCurrentDate(new Date())}
              className="px-3 py-1 text-xs font-medium text-slate-300 bg-slate-900 border border-slate-800 rounded-lg hover:text-white"
            >
              Today
            </button>
            <button
              onClick={nextPeriod}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* MONTH VIEW */}
        {viewType === 'month' && (
          <>
            <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center text-[11px] sm:text-xs font-semibold text-slate-400 font-mono py-1">
              <span>Sun</span>
              <span>Mon</span>
              <span>Tue</span>
              <span>Wed</span>
              <span>Thu</span>
              <span>Fri</span>
              <span>Sat</span>
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {Array.from({ length: firstDayIndex }).map((_, i) => (
                <div
                  key={`empty-${i}`}
                  className="min-h-[68px] sm:min-h-[96px] rounded-lg sm:rounded-xl bg-slate-950/30 p-1 sm:p-1.5 opacity-30"
                />
              ))}

              {Array.from({ length: daysInMonth }).map((_, i) => {
                const dayNum = i + 1;
                const dayDate = new Date(year, month, dayNum);
                const isToday =
                  dayDate.getDate() === new Date().getDate() &&
                  dayDate.getMonth() === new Date().getMonth() &&
                  dayDate.getFullYear() === new Date().getFullYear();

                const dayTasks = tasks.filter((t) => {
                  if (!t.deadline) return false;
                  const d = new Date(t.deadline);
                  return (
                    d.getDate() === dayNum &&
                    d.getMonth() === month &&
                    d.getFullYear() === year
                  );
                });

                const dayEvents = events.filter((ev) => {
                  const d = new Date(ev.startDate);
                  return (
                    d.getDate() === dayNum &&
                    d.getMonth() === month &&
                    d.getFullYear() === year
                  );
                });

                return (
                  <div
                    key={dayNum}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropTaskOnDay(dayNum)}
                    className={`min-h-[68px] sm:min-h-[96px] rounded-lg sm:rounded-xl p-1 sm:p-2 border flex flex-col justify-between transition min-w-0 ${
                      isToday
                        ? 'bg-indigo-950/30 border-indigo-500/50 shadow-sm'
                        : 'bg-slate-900/60 border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentDate(new Date(year, month, dayNum, 12, 0, 0));
                          setViewType('day');
                        }}
                        className={`text-xs font-mono font-bold hover:underline ${
                          isToday ? 'text-indigo-400' : 'text-slate-300'
                        }`}
                        title="Open Day View"
                      >
                        {dayNum}
                      </button>
                      {(dayTasks.length > 0 || dayEvents.length > 0) && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      )}
                    </div>

                    <div className="space-y-1 mt-1 overflow-hidden">
                      {dayEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="group flex items-center justify-between gap-1 text-[10px] px-1.5 py-0.5 rounded bg-indigo-950/80 text-indigo-200 border border-indigo-500/30"
                        >
                          <span className="truncate">{ev.title}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              db.events.delete(ev.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 text-indigo-300 hover:text-rose-400 transition shrink-0"
                            title="Delete event"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      ))}
                      {dayTasks.map((t) => (
                        <div
                          key={t.id}
                          draggable
                          onDragStart={() => setDraggedTaskId(t.id)}
                          className="text-[10px] truncate px-1.5 py-0.5 rounded bg-slate-950 text-rose-300 border border-rose-500/30 cursor-grab"
                          title="Drag to another day to reschedule deadline"
                        >
                          ⚑ {t.title}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* WEEK VIEW */}
        {viewType === 'week' && (
          <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
            {weekDays.map((d, idx) => {
              const dTasks = tasks.filter((t) => {
                if (!t.deadline) return false;
                const td = new Date(t.deadline);
                return td.toDateString() === d.toDateString();
              });
              const dEvents = events.filter((ev) => {
                const ed = new Date(ev.startDate);
                return ed.toDateString() === d.toDateString();
              });
              return (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2 min-h-[260px]"
                >
                  <div className="pb-2 border-b border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-mono text-slate-400 block">
                        {d.toLocaleDateString('en-US', { weekday: 'short' })}
                      </span>
                      <span className="text-sm font-bold text-slate-100 font-mono">
                        {d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    {(dEvents.length > 0 || dTasks.length > 0) && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-indigo-500/20 text-indigo-300">
                        {dEvents.length + dTasks.length}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    {dEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-1 p-1.5 rounded bg-indigo-950/70 border border-indigo-500/40 text-[10px] text-indigo-200"
                      >
                        <span className="truncate font-semibold">★ {ev.title}</span>
                        <button
                          type="button"
                          onClick={() => db.events.delete(ev.id)}
                          className="text-indigo-300 hover:text-rose-400 shrink-0"
                          title="Delete event"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    {blocks.slice(0, 4).map((b) => (
                      <div
                        key={b.id}
                        className="p-1.5 rounded bg-slate-950 border border-slate-800/80 text-[10px]"
                      >
                        <span className="font-mono text-indigo-400 block">{b.startTime}</span>
                        <span className="text-slate-300 truncate block">{b.title}</span>
                      </div>
                    ))}
                    {dTasks.map((t) => (
                      <div
                        key={t.id}
                        className="p-1.5 rounded bg-rose-950/50 border border-rose-800/40 text-[10px] text-rose-200"
                      >
                        Due: {t.title}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* DAY VIEW */}
        {viewType === 'day' && (
          <div className="space-y-4">
            {/* Scheduled Calendar Events & Deadlines on this Day */}
            {(() => {
              const dayEvents = events.filter(
                (ev) => new Date(ev.startDate).toDateString() === currentDate.toDateString()
              );
              const dayTasks = tasks.filter(
                (t) => t.deadline && new Date(t.deadline).toDateString() === currentDate.toDateString()
              );
              if (dayEvents.length === 0 && dayTasks.length === 0) return null;
              return (
                <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                  <div className="text-xs font-bold text-indigo-300 uppercase tracking-wider font-mono">
                    Events & Deadlines for {currentDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {dayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-indigo-950/50 border border-indigo-500/30 text-xs text-indigo-100"
                      >
                        <div className="truncate">
                          <span className="font-bold">★ {ev.title}</span>
                          <span className="ml-2 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                            {ev.category}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => db.events.delete(ev.id)}
                          className="text-slate-400 hover:text-rose-400 p-1"
                          title="Delete event"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    {dayTasks.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/30 text-xs text-rose-200"
                      >
                        <span className="truncate font-semibold">⚑ Due: {t.title}</span>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                          {t.priority}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            <div className="space-y-2.5">
              {blocks.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-slate-900 border border-slate-800"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono font-bold text-indigo-400 bg-slate-950 px-2.5 py-1 rounded border border-slate-800">
                      {b.startTime} – {b.endTime}
                    </span>
                    <div>
                      <h4 className="text-xs font-bold text-slate-100">{b.title}</h4>
                      <span className="text-[11px] text-slate-400 capitalize">{b.type}</span>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-slate-400 capitalize">{b.priority}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Add Event Modal */}
      {isAddEventOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-[#0f172a] border border-slate-700 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-bold text-slate-100">Add Calendar Event</h3>
              <button
                onClick={() => setIsAddEventOpen(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddEvent} className="mt-4 space-y-3">
              <div>
                <label className="text-xs text-slate-300 block mb-1">Event Title</label>
                <input
                  type="text"
                  required
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="e.g., Phase 2 Deep Learning Exam"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Date</label>
                  <input
                    type="date"
                    value={evDate}
                    onChange={(e) => setEvDate(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Category</label>
                  <select
                    value={evCategory}
                    onChange={(e) => setEvCategory(e.target.value as any)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200"
                  >
                    <option value="exam">Exam</option>
                    <option value="deadline">Deadline</option>
                    <option value="routine">Routine Milestone</option>
                    <option value="personal">Personal</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddEventOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg"
                >
                  Save Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mandatory Confirmation Dialog before pushing events to Google Calendar */}
      {isPushConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-[#0f172a] border border-slate-700 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-emerald-400" />
                <h3 className="text-base font-bold text-slate-100">
                  Confirm Google Calendar Sync
                </h3>
              </div>
              <button
                onClick={() => setIsPushConfirmOpen(false)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              You are about to add <strong>{localPushableEvents.length} event(s)</strong> from
              Personal Routine OS to your primary Google Calendar ({googleUser?.email}):
            </p>

            <div className="max-h-40 overflow-y-auto space-y-1.5 p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs">
              {localPushableEvents.map((ev) => (
                <div key={ev.id} className="flex items-center justify-between text-slate-200">
                  <span className="truncate font-medium">• {ev.title}</span>
                  <span className="font-mono text-[11px] text-slate-400 shrink-0 ml-2">
                    {ev.startDate.slice(0, 10)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsPushConfirmOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPushToGoogle}
                className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-sm transition"
              >
                Confirm & Push to Google Calendar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
