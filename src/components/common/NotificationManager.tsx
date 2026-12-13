import React, { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import { useAppStore } from '../../store/useAppStore';
import {
  InAppNotificationPayload,
  sendAppNotification,
} from '../../utils/notifications';
import { Bell, Clock, Flame, X, ArrowRight } from 'lucide-react';

export const NotificationManager: React.FC = () => {
  const {
    activeProfileId,
    notificationsEnabled,
    notifyOnBlockStart,
    blockReminderMinutesBefore,
    soundAlertsEnabled,
    setActiveTab,
  } = useAppStore();

  const [banners, setBanners] = useState<InAppNotificationPayload[]>([]);

  const blocks =
    useLiveQuery(
      () => db.blocks.where('profileId').equals(activeProfileId).toArray(),
      [activeProfileId]
    ) || [];

  // Listen for in-app notification events
  useEffect(() => {
    const handleCustomNotification = (e: Event) => {
      const customEvent = e as CustomEvent<InAppNotificationPayload>;
      if (!customEvent.detail) return;
      setBanners((prev) => [customEvent.detail, ...prev.slice(0, 2)]);
    };

    window.addEventListener('routineos-notification', handleCustomNotification);
    return () => {
      window.removeEventListener('routineos-notification', handleCustomNotification);
    };
  }, []);

  // Auto-dismiss banners after 9 seconds
  useEffect(() => {
    if (banners.length === 0) return;
    const timer = setTimeout(() => {
      setBanners((prev) => prev.slice(0, -1));
    }, 9000);
    return () => clearTimeout(timer);
  }, [banners]);

  // Background Routine Time Block Reminder Watcher (checks every 20 seconds)
  useEffect(() => {
    if (!notificationsEnabled || !notifyOnBlockStart || blocks.length === 0) {
      return;
    }

    const checkUpcomingBlocks = () => {
      const now = new Date();
      const todayDay = now.getDay();
      const todayDateStr = now.toISOString().split('T')[0];
      const currentTotalMinutes = now.getHours() * 60 + now.getMinutes();

      blocks.forEach((block) => {
        if (block.daysOfWeek && !block.daysOfWeek.includes(todayDay)) {
          return;
        }
        const [startH, startM] = block.startTime.split(':').map(Number);
        if (!Number.isFinite(startH) || !Number.isFinite(startM)) return;

        const blockStartMinutes = startH * 60 + startM;
        const diffMinutes = blockStartMinutes - currentTotalMinutes;

        // 1) Lead-time reminder (e.g., 5 minutes before block starts)
        if (
          blockReminderMinutesBefore > 0 &&
          diffMinutes === blockReminderMinutesBefore
        ) {
          const dedupKey = `routineos_notified_lead_${todayDateStr}_${block.id}_${blockReminderMinutesBefore}`;
          if (!sessionStorage.getItem(dedupKey)) {
            sessionStorage.setItem(dedupKey, '1');
            sendAppNotification({
              title: `Upcoming Block in ${blockReminderMinutesBefore}m: ${block.title}`,
              body: `Scheduled ${block.startTime} – ${block.endTime} (${block.type.toUpperCase()}). Wrap up your current task and prepare!`,
              tag: dedupKey,
              type: 'routine',
              playSound: soundAlertsEnabled,
              actionTab: 'routine',
              actionLabel: 'View Timeline',
            });
          }
        }

        // 2) Exact block start time notification (0 minutes)
        if (diffMinutes === 0) {
          const startKey = `routineos_notified_start_${todayDateStr}_${block.id}`;
          if (!sessionStorage.getItem(startKey)) {
            sessionStorage.setItem(startKey, '1');
            sendAppNotification({
              title: `Starting Now: ${block.title}`,
              body: `Your ${block.startTime} – ${block.endTime} routine time block is starting now.`,
              tag: startKey,
              type: 'routine',
              playSound: soundAlertsEnabled,
              actionTab: block.type === 'study' ? 'focus' : 'routine',
              actionLabel: block.type === 'study' ? 'Launch Focus Timer' : 'Open Routine',
            });
          }
        }
      });
    };

    checkUpcomingBlocks();
    const interval = setInterval(checkUpcomingBlocks, 20000);
    return () => clearInterval(interval);
  }, [
    blocks,
    notificationsEnabled,
    notifyOnBlockStart,
    blockReminderMinutesBefore,
    soundAlertsEnabled,
  ]);

  if (banners.length === 0) return null;

  return (
    <div className="fixed top-16 right-3 sm:right-6 z-50 flex flex-col gap-2.5 w-[calc(100vw-1.5rem)] max-w-sm pointer-events-none">
      {banners.map((item) => (
        <div
          key={item.id}
          className="pointer-events-auto rounded-2xl bg-[#0f172a]/95 border border-indigo-500/40 p-4 shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-top-2 duration-200"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <div
                className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                  item.type === 'pomodoro'
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
                }`}
              >
                {item.type === 'pomodoro' ? (
                  <Flame className="w-4 h-4" />
                ) : item.type === 'routine' ? (
                  <Clock className="w-4 h-4" />
                ) : (
                  <Bell className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-400 font-semibold">
                    {item.type === 'pomodoro'
                      ? 'Pomodoro Timer'
                      : item.type === 'routine'
                      ? 'Routine Reminder'
                      : 'Notification Active'}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">
                    {item.timestamp}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-slate-100 mt-0.5">
                  {item.title}
                </h4>
                <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                  {item.body}
                </p>

                {item.actionTab && (
                  <button
                    type="button"
                    onClick={() => {
                      if (item.actionTab) setActiveTab(item.actionTab);
                      setBanners((prev) => prev.filter((b) => b.id !== item.id));
                    }}
                    className="mt-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-[11px] font-semibold text-white transition"
                  >
                    <span>{item.actionLabel || 'Open'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                setBanners((prev) => prev.filter((b) => b.id !== item.id))
              }
              className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
