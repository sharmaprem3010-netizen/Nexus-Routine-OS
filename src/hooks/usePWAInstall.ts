import { useEffect, useState, useCallback } from 'react';
import { SITE_CONFIG } from '../config/site';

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

// Module-level store so all components stay synchronized with beforeinstallprompt
let globalDeferredPrompt: BeforeInstallPromptEvent | null =
  typeof window !== 'undefined' && window.__deferredPWAInstallPrompt
    ? window.__deferredPWAInstallPrompt
    : null;

const listeners = new Set<(prompt: BeforeInstallPromptEvent | null) => void>();

function notifyListeners(prompt: BeforeInstallPromptEvent | null) {
  globalDeferredPrompt = prompt;
  if (typeof window !== 'undefined') {
    window.__deferredPWAInstallPrompt = prompt;
  }
  listeners.forEach((fn) => fn(prompt));
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    notifyListeners(e as BeforeInstallPromptEvent);
  });

  window.addEventListener('routineos-pwa-prompt-ready', () => {
    if (window.__deferredPWAInstallPrompt) {
      notifyListeners(window.__deferredPWAInstallPrompt);
    }
  });

  window.addEventListener('appinstalled', () => {
    notifyListeners(null);
  });

  window.addEventListener('routineos-pwa-installed', () => {
    notifyListeners(null);
  });
}

function detectEnvironment() {
  if (typeof window === 'undefined') {
    return {
      isIOS: false,
      isAndroid: false,
      isMobile: false,
      isInAppBrowser: false,
      isSafariOnIOS: false,
      isMacSafari: false,
      isInIframe: false,
      isDevPreviewHost: false,
      isInstallQueryParam: false,
      installUrl: '/?install=1',
      androidChromeIntentUrl: '',
    };
  }

  const ua = window.navigator.userAgent || '';
  const uaLower = ua.toLowerCase();
  const platform = (window.navigator.platform || '').toLowerCase();

  const isIPadDesktopUA =
    platform === 'macintel' && (window.navigator.maxTouchPoints || 0) > 1;
  const isIOS = /iphone|ipad|ipod/.test(uaLower) || isIPadDesktopUA;
  const isAndroid = /android/.test(uaLower);
  const isMobile =
    isIOS ||
    isAndroid ||
    /webos|blackberry|iemobile|opera mini|mobile/.test(uaLower);

  // Embedded QR scanners, social apps, and WebViews cannot trigger native PWA install
  const isInAppBrowser =
    /; wv\)/i.test(ua) ||
    /\b(FBAN|FBAV|Instagram|Line\/|MicroMessenger|GSA\/|Snapchat|Twitter|LinkedInApp|TikTok|BytedanceWebview)\b/i.test(
      ua
    );

  const isSafariOnIOS =
    isIOS &&
    /safari/i.test(ua) &&
    !/crios|fxios|edgios|opios/i.test(ua) &&
    !isInAppBrowser;

  const isMacSafari =
    !isIOS &&
    /macintosh/i.test(ua) &&
    /safari/i.test(ua) &&
    !/chrome|chromium|edg|opr|brave/i.test(ua);

  let isInIframe = false;
  try {
    isInIframe = window.self !== window.top;
  } catch {
    isInIframe = true;
  }

  const hostname = window.location.hostname;
  const isDevPreviewHost =
    hostname.startsWith('ais-dev-') ||
    hostname.startsWith('ais-pre-') ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1';
  const params = new URLSearchParams(window.location.search);
  const isInstallQueryParam = params.get('install') === '1';

  // Always point QR codes to the published Vercel production domain when viewed inside private previews
  const publicOrigin = isDevPreviewHost
    ? SITE_CONFIG.url
    : window.location.origin;
  const publicHost = isDevPreviewHost
    ? SITE_CONFIG.domain
    : window.location.host;
  const installUrl = `${publicOrigin}/?install=1`;
  const scheme = isDevPreviewHost
    ? 'https'
    : window.location.protocol.replace(':', '') || 'https';
  const androidChromeIntentUrl = `intent://${publicHost}/?install=1#Intent;scheme=${scheme};package=com.android.chrome;end`;

  return {
    isIOS,
    isAndroid,
    isMobile,
    isInAppBrowser,
    isSafariOnIOS,
    isMacSafari,
    isInIframe,
    isDevPreviewHost,
    isInstallQueryParam,
    installUrl,
    androidChromeIntentUrl,
  };
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(
      () =>
        globalDeferredPrompt ||
        (typeof window !== 'undefined'
          ? window.__deferredPWAInstallPrompt || null
          : null)
    );
  const [isInstalled, setIsInstalled] = useState(false);
  const [swReady, setSwReady] = useState(false);
  const [checkingPrompt, setCheckingPrompt] = useState(true);
  const [manifest, setManifest] = useState<PWAManifestData>(DEFAULT_MANIFEST);
  const [env] = useState(() => detectEnvironment());

  useEffect(() => {
    // Sync immediately if the early index.html listener already captured the prompt
    if (window.__deferredPWAInstallPrompt) {
      globalDeferredPrompt = window.__deferredPWAInstallPrompt;
      setDeferredPrompt(window.__deferredPWAInstallPrompt);
      setCheckingPrompt(false);
    }

    const subscriber = (prompt: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(prompt);
      if (prompt) {
        setCheckingPrompt(false);
      }
    };
    listeners.add(subscriber);

    // Give Chrome/Edge up to 2.5s after SW activation to emit beforeinstallprompt
    const promptTimer = window.setTimeout(() => {
      setCheckingPrompt(false);
    }, 2500);

    // Detect standalone mode (already installed on mobile, tablet, or laptop)
    const standaloneQuery = window.matchMedia('(display-mode: standalone)');
    const wcoQuery = window.matchMedia('(display-mode: window-controls-overlay)');
    const checkStandalone = () => {
      const standalone =
        standaloneQuery.matches ||
        wcoQuery.matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone ===
          true;
      setIsInstalled(standalone);
      if (standalone) {
        setCheckingPrompt(false);
      }
    };
    checkStandalone();
    standaloneQuery.addEventListener?.('change', checkStandalone);
    wcoQuery.addEventListener?.('change', checkStandalone);

    // Load Web App Manifest dynamically so UI always reflects active manifest metadata
    const loadManifest = async () => {
      try {
        const manifestLink = document.querySelector<HTMLLinkElement>(
          'link[rel="manifest"]'
        );
        const manifestUrl = manifestLink?.href || '/manifest.webmanifest';
        const res = await fetch(manifestUrl);
        if (res.ok) {
          const data = await res.json();
          if (data && data.name) {
            setManifest({
              ...DEFAULT_MANIFEST,
              ...data,
              icons:
                Array.isArray(data.icons) && data.icons.length > 0
                  ? data.icons
                  : DEFAULT_MANIFEST.icons,
            });
            return;
          }
        }
      } catch {
        // Fallback to /manifest.json
      }

      try {
        const fallbackRes = await fetch('/manifest.json');
        if (fallbackRes.ok) {
          const data = await fallbackRes.json();
          if (data && data.name) {
            setManifest({
              ...DEFAULT_MANIFEST,
              ...data,
              icons:
                Array.isArray(data.icons) && data.icons.length > 0
                  ? data.icons
                  : DEFAULT_MANIFEST.icons,
            });
          }
        }
      } catch {
        // Keep DEFAULT_MANIFEST
      }
    };
    loadManifest();

    // Track Service Worker readiness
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

    const handleInstalled = () => {
      setIsInstalled(true);
      setCheckingPrompt(false);
      notifyListeners(null);
    };

    window.addEventListener('appinstalled', handleInstalled);
    window.addEventListener('routineos-pwa-installed', handleInstalled);

    return () => {
      window.clearTimeout(promptTimer);
      listeners.delete(subscriber);
      standaloneQuery.removeEventListener?.('change', checkStandalone);
      wcoQuery.removeEventListener?.('change', checkStandalone);
      window.removeEventListener('appinstalled', handleInstalled);
      window.removeEventListener('routineos-pwa-installed', handleInstalled);
    };
  }, []);

  const install = useCallback(async (): Promise<
    'accepted' | 'dismissed' | 'unavailable'
  > => {
    const promptEvent =
      deferredPrompt || globalDeferredPrompt || window.__deferredPWAInstallPrompt;
    if (!promptEvent) {
      return 'unavailable';
    }
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      // Browser consumes BeforeInstallPromptEvent once prompt() is called
      notifyListeners(null);

      if (outcome === 'accepted') {
        setIsInstalled(true);
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      notifyListeners(null);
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
    checkingPrompt,
    swReady,
    manifest,
    primaryIcon,
    install,
    ...env,
  };
}
