import { useEffect, useState, useCallback } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[];
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PWAManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

export interface PWAManifestData {
  id?: string;
  name: string;
  short_name: string;
  description: string;
  start_url: string;
  scope?: string;
  display: string;
  background_color: string;
  theme_color: string;
  icons: PWAManifestIcon[];
}

declare global {
  interface Window {
    __deferredPWAInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

const DEFAULT_MANIFEST: PWAManifestData = {
  id: '/',
  name: 'Personal Routine OS',
  short_name: 'RoutineOS',
  description:
    'Private, local-first personal routine OS with YouTube-style lecture library, notes, habits, routines, and AI planner.',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  background_color: '#090d16',
  theme_color: '#090d16',
  icons: [
    {
      src: '/pwa-192x192.png',
      sizes: '192x192',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/pwa-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/pwa-maskable-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
};

// Module-level listener so even if multiple components use the hook, they share state
let globalDeferredPrompt: BeforeInstallPromptEvent | null =
  typeof window !== 'undefined' && window.__deferredPWAInstallPrompt
    ? window.__deferredPWAInstallPrompt
    : null;

const listeners = new Set<(prompt: BeforeInstallPromptEvent | null) => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    window.__deferredPWAInstallPrompt = globalDeferredPrompt;
    listeners.forEach((fn) => fn(globalDeferredPrompt));
  });

  window.addEventListener('appinstalled', () => {
    globalDeferredPrompt = null;
    window.__deferredPWAInstallPrompt = null;
    listeners.forEach((fn) => fn(null));
  });
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => globalDeferredPrompt || (typeof window !== 'undefined' ? window.__deferredPWAInstallPrompt || null : null)
  );
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);
  const [swReady, setSwReady] = useState(false);
  const [manifest, setManifest] = useState<PWAManifestData>(DEFAULT_MANIFEST);

  useEffect(() => {
    // Sync with module-level captured prompt if it arrived early
    if (window.__deferredPWAInstallPrompt && !globalDeferredPrompt) {
      globalDeferredPrompt = window.__deferredPWAInstallPrompt;
      setDeferredPrompt(globalDeferredPrompt);
    }

    const subscriber = (prompt: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(prompt);
    };
    listeners.add(subscriber);

    // Detect standalone mode (already installed on mobile or desktop)
    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const wcoQuery = window.matchMedia('(display-mode: window-controls-overlay)');
    const checkStandalone = () => {
      const standalone =
        mediaQuery.matches ||
        wcoQuery.matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true;
      setIsInstalled(standalone);
    };
    checkStandalone();
    mediaQuery.addEventListener?.('change', checkStandalone);
    wcoQuery.addEventListener?.('change', checkStandalone);

    // Detect iframe environment
    try {
      setIsInIframe(window.self !== window.top);
    } catch {
      setIsInIframe(true);
    }

    // Detect iOS and general mobile devices
    const userAgent = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(userAgent);
    const mobile = ios || /android|webos|blackberry|iemobile|opera mini|mobile/.test(userAgent);
    setIsIOS(ios);
    setIsMobile(mobile);

    // Dynamically load Web App Manifest from <link rel="manifest"> or fallback URLs
    const loadManifest = async () => {
      try {
        const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
        const manifestUrl = manifestLink?.href || '/manifest.webmanifest';
        const res = await fetch(manifestUrl);
        if (res.ok) {
          const data = await res.json();
          if (data && data.name) {
            setManifest({
              ...DEFAULT_MANIFEST,
              ...data,
              icons: Array.isArray(data.icons) && data.icons.length > 0 ? data.icons : DEFAULT_MANIFEST.icons,
            });
            return;
          }
        }
      } catch {
        // Try fallback /manifest.json
      }

      try {
        const fallbackRes = await fetch('/manifest.json');
        if (fallbackRes.ok) {
          const data = await fallbackRes.json();
          if (data && data.name) {
            setManifest({
              ...DEFAULT_MANIFEST,
              ...data,
              icons: Array.isArray(data.icons) && data.icons.length > 0 ? data.icons : DEFAULT_MANIFEST.icons,
            });
          }
        }
      } catch {
        // Keep DEFAULT_MANIFEST
      }
    };
    loadManifest();

    // Track Service Worker readiness (registered via vite-plugin-pwa in main.tsx)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => {
          if (regs.length > 0) {
            setSwReady(true);
          }
        })
        .catch(() => {});

      navigator.serviceWorker.ready
        .then(() => setSwReady(true))
        .catch(() => {});
    }

    const handleAppInstalled = () => {
      setIsInstalled(true);
      globalDeferredPrompt = null;
      window.__deferredPWAInstallPrompt = null;
      setDeferredPrompt(null);
      listeners.forEach((fn) => fn(null));
    };

    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      listeners.delete(subscriber);
      mediaQuery.removeEventListener?.('change', checkStandalone);
      wcoQuery.removeEventListener?.('change', checkStandalone);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const promptEvent = deferredPrompt || globalDeferredPrompt || window.__deferredPWAInstallPrompt;
    if (!promptEvent) {
      return 'unavailable';
    }
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      // Browser consumes the BeforeInstallPromptEvent once prompt() is called
      globalDeferredPrompt = null;
      window.__deferredPWAInstallPrompt = null;
      setDeferredPrompt(null);
      listeners.forEach((fn) => fn(null));

      if (outcome === 'accepted') {
        setIsInstalled(true);
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      globalDeferredPrompt = null;
      window.__deferredPWAInstallPrompt = null;
      setDeferredPrompt(null);
      listeners.forEach((fn) => fn(null));
      return 'unavailable';
    }
  }, [deferredPrompt]);

  const primaryIcon =
    manifest.icons.find((i) => i.sizes.includes('192x192'))?.src ||
    manifest.icons[0]?.src ||
    '/pwa-192x192.png';

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    isMobile,
    isInIframe,
    swReady,
    manifest,
    primaryIcon,
    install,
  };
}
