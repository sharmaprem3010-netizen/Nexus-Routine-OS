import React, { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, resetHealthScoreSection } from '../db';
import { useAppStore } from '../store/useAppStore';
import {
  sendAppNotification,
  requestNotificationPermission,
} from '../utils/notifications';
import confetti from 'canvas-confetti';
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  ShieldAlert,
  FastForward,
  PlusCircle,
  Clock,
  Bell,
  BellOff,
} from 'lucide-react';

export const FocusView: React.FC = () => {
  const {
    activeFocusTaskId,
    setActiveFocusTaskId,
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
    setNotifyOnPomodoroEnd,
    soundAlertsEnabled,
  } = useAppStore();

  const [isAmbientPlaying, setIsAmbientPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const noiseNodeRef = useRef<AudioNode | null>(null);

  const activeTask = useLiveQuery(
    () => (activeFocusTaskId ? db.tasks.get(activeFocusTaskId) : undefined),
    [activeFocusTaskId]
  );

  const allActiveTasks =
    useLiveQuery(() => db.tasks.where('status').notEqual('done').toArray(), []) || [];
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) || [];

  const totalDuration =
    focusMode === 'work' ? pomodoroWorkMinutes * 60 : pomodoroBreakMinutes * 60;
  const progressRatio = Math.max(0, Math.min(1, 1 - focusSecondsLeft / totalDuration));

  // Timer Tick
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    if (isFocusRunning) {
      timer = setInterval(() => {
        setFocusSecondsLeft((prev) => {
          if (prev <= 1) {
            handleSessionComplete();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isFocusRunning, focusMode, pomodoroWorkMinutes, pomodoroBreakMinutes]);

  // Handle Pomodoro session completion
  const handleSessionComplete = async () => {
    setIsFocusRunning(false);
    confetti({ particleCount: 120, spread: 70, origin: { y: 0.6 } });

    if (focusMode === 'work') {
      await db.sessions.add({
        id: `sess-${Date.now()}`,
        durationMinutes: pomodoroWorkMinutes,
        date: new Date().toISOString().split('T')[0],
        pomodorosCompleted: 1,
      });

      let completedTaskTitle = 'General Focus Session';
      if (activeFocusTaskId) {
        const task = await db.tasks.get(activeFocusTaskId);
        if (task) {
          completedTaskTitle = task.title;
          await db.tasks.update(activeFocusTaskId, {
            actualMinutes: (task.actualMinutes || 0) + pomodoroWorkMinutes,
          });
        }
      }

      if (notificationsEnabled && notifyOnPomodoroEnd) {
        sendAppNotification({
          title: 'Pomodoro Sprint Complete!',
          body: `${pomodoroWorkMinutes}m logged for "${completedTaskTitle}". Time for a ${pomodoroBreakMinutes}-minute restorative break.`,
          type: 'pomodoro',
          playSound: soundAlertsEnabled,
          actionTab: 'focus',
          actionLabel: 'Start Break',
        });
      }

      setFocusMode('break');
      setFocusSecondsLeft(pomodoroBreakMinutes * 60);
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
      setFocusSecondsLeft(pomodoroWorkMinutes * 60);
    }
  };

  // Ambient sound synthesizer via Web Audio API (soothing pink noise / rain filter)
  const toggleAmbientSound = () => {
    if (isAmbientPlaying) {
      if (noiseNodeRef.current) {
        noiseNodeRef.current.disconnect();
        noiseNodeRef.current = null;
      }
      setIsAmbientPlaying(false);
    } else {
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        audioContextRef.current = ctx;

        const bufferSize = ctx.sampleRate * 2;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        let b0 = 0,
          b1 = 0,
          b2 = 0,
          b3 = 0,
          b4 = 0,
          b5 = 0,
          b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
          b6 = white * 0.115926;
        }

        const whiteNoise = ctx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(650, ctx.currentTime);

        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(0.3, ctx.currentTime);

        whiteNoise.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(ctx.destination);
        whiteNoise.start(0);

        noiseNodeRef.current = whiteNoise;
        setIsAmbientPlaying(true);
      } catch (err) {
        console.error('WebAudio pink noise failed:', err);
      }
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const extendTime = (mins: number) => {
    setFocusSecondsLeft((prev) => prev + mins * 60);
  };

  const markTaskDone = async () => {
    if (activeFocusTaskId) {
      await db.tasks.update(activeFocusTaskId, {
        status: 'done',
        completedAt: new Date().toISOString(),
      });
      confetti({ particleCount: 100, spread: 60 });
    }
  };

  const handleResetTimerAndSessions = async () => {
    setIsFocusRunning(false);
    setFocusMode('work');
    setFocusSecondsLeft(pomodoroWorkMinutes * 60);
    await resetHealthScoreSection();
  };

  const mins = Math.floor(focusSecondsLeft / 60);
  const secs = focusSecondsLeft % 60;
  const timeFormatted = `${mins.toString().padStart(2, '0')}:${secs
    .toString()
    .padStart(2, '0')}`;

  return (
    <div className="max-w-4xl mx-auto py-6 space-y-6 pb-20 select-none">
      {/* Top Focus Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2">
        <div className="flex items-center gap-2">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              isFocusRunning ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
            }`}
          />
          <span className="text-xs font-semibold text-slate-300 uppercase tracking-widest font-mono">
            {focusMode === 'work' ? 'Deep Work Sprint' : 'Rest Break'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleResetTimerAndSessions}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg hover:bg-rose-900/60 transition"
            title="Reset timer & completed focus sessions"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <button
            onClick={async () => {
              const next = !notifyOnPomodoroEnd;
              setNotifyOnPomodoroEnd(next);
              if (next) {
                await requestNotificationPermission();
              }
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition ${
              notifyOnPomodoroEnd
                ? 'bg-indigo-950/70 border-indigo-500/40 text-indigo-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
            title="Toggle browser notification when Pomodoro session finishes"
          >
            {notifyOnPomodoroEnd ? (
              <Bell className="w-3.5 h-3.5 text-indigo-400" />
            ) : (
              <BellOff className="w-3.5 h-3.5" />
            )}
            <span>{notifyOnPomodoroEnd ? 'Alerts On' : 'Alerts Off'}</span>
          </button>

          <button
            onClick={toggleAmbientSound}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition ${
              isAmbientPlaying
                ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {isAmbientPlaying ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            <span>{isAmbientPlaying ? 'Rain Sound On' : 'Ambient Noise'}</span>
          </button>

          <button
            onClick={toggleFullscreen}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200"
            title="Toggle Fullscreen"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Main Big Timer Display */}
      <div className="relative p-10 lg:p-14 rounded-3xl bg-gradient-to-b from-white to-slate-50 dark:from-slate-900 dark:to-[#090d16] border border-slate-200 dark:border-white/[0.08] text-center shadow-md dark:shadow-2xl overflow-hidden">
        <div className="absolute inset-0 bg-indigo-500/5 blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-4">
          {/* Active Target Task Selector */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
            <span className="text-xs text-slate-600 dark:text-slate-400">Target:</span>
            <select
              value={activeFocusTaskId || ''}
              onChange={(e) => setActiveFocusTaskId(e.target.value || null)}
              className="bg-transparent text-xs font-semibold text-indigo-700 dark:text-indigo-300 focus:outline-none cursor-pointer max-w-xs truncate"
            >
              <option value="" className="bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-400">
                General Focus Session
              </option>
              {allActiveTasks.map((t) => (
                <option key={t.id} value={t.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-200">
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          {/* Big Digital Numbers with JetBrains Mono */}
          <div className="py-6">
            <div className="text-7xl lg:text-9xl font-black font-mono tracking-tight text-slate-900 dark:text-white tabular-nums">
              {timeFormatted}
            </div>
          </div>

          {/* Progress bar */}
          <div className="max-w-md mx-auto w-full bg-slate-800 h-2 rounded-full overflow-hidden">
            <div
              className="bg-gradient-to-r from-indigo-500 to-emerald-400 h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.round(progressRatio * 100)}%` }}
            />
          </div>

          {/* Controls: Play, Pause, Extend, Skip, Done */}
          <div className="pt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => setIsFocusRunning(!isFocusRunning)}
              className={`flex items-center gap-2 px-8 py-3 rounded-2xl text-sm font-bold text-white shadow-xl transition active:scale-95 ${
                isFocusRunning
                  ? 'bg-amber-600 hover:bg-amber-500 shadow-amber-600/20'
                  : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/20'
              }`}
            >
              {isFocusRunning ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current" />
              )}
              <span>{isFocusRunning ? 'Pause' : 'Start Focus'}</span>
            </button>

            <button
              onClick={() => extendTime(5)}
              className="flex items-center gap-1.5 px-4 py-3 rounded-2xl text-xs font-semibold text-slate-300 bg-slate-800/80 hover:bg-slate-700 border border-slate-700 transition"
              title="Add 5 minutes to current timer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>+5m</span>
            </button>

            <button
              onClick={() => {
                setFocusMode(focusMode === 'work' ? 'break' : 'work');
                setFocusSecondsLeft(
                  focusMode === 'work' ? pomodoroBreakMinutes * 60 : pomodoroWorkMinutes * 60
                );
              }}
              className="flex items-center gap-1.5 px-4 py-3 rounded-2xl text-xs font-semibold text-slate-300 bg-slate-800/80 hover:bg-slate-700 border border-slate-700 transition"
              title="Skip to next phase"
            >
              <FastForward className="w-4 h-4" />
              <span>Skip</span>
            </button>

            <button
              onClick={() =>
                setFocusSecondsLeft(
                  focusMode === 'work' ? pomodoroWorkMinutes * 60 : pomodoroBreakMinutes * 60
                )
              }
              className="flex items-center gap-1.5 px-4 py-3 rounded-2xl text-xs font-semibold text-slate-300 bg-slate-800/80 hover:bg-slate-700 border border-slate-700 transition"
              title="Reset Timer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Timer</span>
            </button>

            {activeFocusTaskId && (
              <button
                onClick={markTaskDone}
                className="flex items-center gap-1.5 px-5 py-3 rounded-2xl text-xs font-semibold text-emerald-300 bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-500/40 transition"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Mark Task Done</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Completed Pomodoro Sessions Log Card */}
      <div className="p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
            <Clock className="w-4 h-4 text-indigo-400" />
            <span>Logged Deep Work Sprints ({sessions.length})</span>
          </div>
          <button
            onClick={() => resetHealthScoreSection()}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-300 bg-slate-800/90 hover:bg-slate-700 border border-slate-700 transition"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>

        {sessions.length === 0 ? (
          <p className="text-xs text-slate-400">
            No Pomodoro sessions logged yet today. Complete a {pomodoroWorkMinutes}-minute focus sprint above to log your deep work.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {sessions.slice(-6).map((s) => (
              <div
                key={s.id}
                className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between text-xs"
              >
                <span className="font-semibold text-slate-200">
                  {s.durationMinutes}m Focus Sprint
                </span>
                <span className="font-mono text-emerald-400">{s.date}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Website Blocking Honesty Note */}
      <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-400 flex items-start gap-3">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-slate-300 block">
            Website & Application Blocker Note
          </span>
          <p className="mt-0.5 leading-relaxed text-[11px] text-slate-400">
            As a privacy-preserving local web application running in a browser sandbox, native operating system applications and external browser tabs cannot be forcefully terminated or blocked without a companion desktop extension. Use browser full-screen mode (<kbd className="font-mono bg-slate-800 px-1 rounded text-slate-300">F11</kbd>) to lock in full focus.
          </p>
        </div>
      </div>
    </div>
  );
};
