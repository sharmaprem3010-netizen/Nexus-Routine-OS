import { NavTab } from '../store/useAppStore';

export interface InAppNotificationPayload {
  id: string;
  title: string;
  body: string;
  type: 'pomodoro' | 'routine' | 'test';
  actionTab?: NavTab;
  actionLabel?: string;
  timestamp: string;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export function playNotificationChime(type: 'pomodoro' | 'routine' | 'test' = 'pomodoro') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes =
      type === 'pomodoro'
        ? [523.25, 659.25, 783.99, 1046.5] // C5 - E5 - G5 - C6 ascending triumph chord
        : [587.33, 880.0]; // D5 - A5 gentle two-tone chime

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);

      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.11 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.48);
    });
  } catch {
    // Ignore audio context autoplay errors if user hasn't interacted yet
  }
}

export async function sendAppNotification(options: {
  title: string;
  body: string;
  tag?: string;
  type: 'pomodoro' | 'routine' | 'test';
  playSound?: boolean;
  actionTab?: NavTab;
  actionLabel?: string;
}) {
  const { title, body, tag, type, playSound = true, actionTab, actionLabel } = options;

  if (playSound) {
    playNotificationChime(type);
  }

  // Always dispatch an in-app notification banner so user sees it even inside an iframe or when OS DND is active
  const payload: InAppNotificationPayload = {
    id: `${tag || type}-${Date.now()}`,
    title,
    body,
    type,
    actionTab,
    actionLabel,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
  window.dispatchEvent(new CustomEvent('routineos-notification', { detail: payload }));

  // Dispatch native Desktop / Mobile Browser Notification if permission is granted
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && 'showNotification' in reg) {
          await reg.showNotification(title, {
            body,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: tag || `routineos-${type}`,
          });
          return;
        }
      }
      new Notification(title, {
        body,
        icon: '/pwa-192x192.png',
        tag: tag || `routineos-${type}`,
      });
    } catch {
      // Fallback handled by in-app notification banner above
    }
  }
}
