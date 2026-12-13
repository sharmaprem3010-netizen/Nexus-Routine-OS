import React, { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import { useAppStore } from '../../store/useAppStore';
import { sendAppNotification } from '../../utils/notifications';
import { Play, Pause, Maximize2, RotateCcw, Sparkles } from 'lucide-react';

export const MiniFocusPlayer: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    activeFocusTaskId,
    isFocusRunning,
    setIsFocusRunning,
    focusSecondsLeft,
    setFocusSecondsLeft,
    focusMode,
    setFocusMode,
    pomodoroWorkMinutes,
    pomodoroBreakMinutes,
    notificationsEnabled,
    notifyOnPomodoroEnd,
    soundAlertsEnabled,
  } = useAppStore();

  const activeTask = useLiveQuery(
    () => (activeFocusTaskId ? db.tasks.get(activeFocusTaskId) : undefined),
    [activeFocusTaskId]
  );

  // Keep Pomodoro timer ticking even when user navigates away from FocusView
  useEffect(() => {
    if (activeTab === 'focus' || !isFocusRunning) return;

    const timer = setInterval(() => {
      setFocusSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsFocusRunning(false);
          if (focusMode === 'work') {
            db.sessions.add({
              id: `sess-${Date.now()}`,
              durationMinutes: pomodoroWorkMinutes,
              date: new Date().toISOString().split('T')[0],
              pomodorosCompleted: 1,
            });
            if (notificationsEnabled && notifyOnPomodoroEnd) {
              sendAppNotification({
                title: 'Pomodoro Sprint Complete!',
                body: `${pomodoroWorkMinutes}m logged! Time for a ${pomodoroBreakMinutes}-minute restorative break.`,
                type: 'pomodoro',
                playSound: soundAlertsEnabled,
                actionTab: 'focus',
                actionLabel: 'Open Focus Mode',
              });
            }
            setFocusMode('break');
            return pomodoroBreakMinutes * 60;
          } else {
            if (notificationsEnabled && notifyOnPomodoroEnd) {
              sendAppNotification({
                title: 'Rest Break Finished',
                body: `Ready to launch your next ${pomodoroWorkMinutes}-minute deep work sprint!`,
                type: 'pomodoro',
                playSound: soundAlertsEnabled,
                actionTab: 'focus',
                actionLabel: 'Start Sprint',
              });
            }
            setFocusMode('work');
            return pomodoroWorkMinutes * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [
    activeTab,
    isFocusRunning,
    focusMode,
    pomodoroWorkMinutes,
    pomodoroBreakMinutes,
    notificationsEnabled,
    notifyOnPomodoroEnd,
    soundAlertsEnabled,
    setFocusMode,
    setFocusSecondsLeft,
    setIsFocusRunning,
  ]);

  const defaultFullSeconds =
    focusMode === 'work' ? pomodoroWorkMinutes * 60 : pomodoroBreakMinutes * 60;
  const isTimerModified = focusSecondsLeft !== defaultFullSeconds;

  // Show mini player only when not on 'focus' view AND timer is either running or mid-session
  if (activeTab === 'focus' || (!isFocusRunning && !isTimerModified)) {
    return null;
  }

  const mins = Math.floor(focusSecondsLeft / 60);
  const secs = focusSecondsLeft % 60;
  const timeFormatted = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

  return (
    <div className="fixed bottom-16 lg:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-40 sm:w-80 rounded-2xl bg-[#0f172a]/95 backdrop-blur-md border border-indigo-500/40 p-3 shadow-2xl flex items-center justify-between gap-3">
      <div
        onClick={() => setActiveTab('focus')}
        className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1"
      >
        <div
          className={`p-2 rounded-xl border shrink-0 ${
            isFocusRunning
              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
              : 'bg-indigo-500/20 border-indigo-500/40 text-indigo-400'
          }`}
        >
          <Sparkles className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-sm font-black text-slate-100 tabular-nums">
              {timeFormatted}
            </span>
            <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-800 text-indigo-300">
              {focusMode === 'work' ? 'Sprint' : 'Break'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 truncate">
            {activeTask ? activeTask.title : 'Deep Work Focus Session'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setIsFocusRunning(!isFocusRunning)}
          className={`p-2 rounded-xl text-white transition ${
            isFocusRunning
              ? 'bg-amber-600 hover:bg-amber-500'
              : 'bg-emerald-600 hover:bg-emerald-500'
          }`}
          title={isFocusRunning ? 'Pause Timer' : 'Resume Timer'}
        >
          {isFocusRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => {
            setIsFocusRunning(false);
            setFocusSecondsLeft(defaultFullSeconds);
          }}
          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
          title="Reset Timer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('focus')}
          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-300 transition"
          title="Open Full Focus View"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
