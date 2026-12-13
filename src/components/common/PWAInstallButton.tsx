import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import {
  Download,
  Share2,
  X,
  CheckCircle2,
  Smartphone,
  Monitor,
  Copy,
  Check,
  Wifi,
  Sparkles,
  Layers,
  ExternalLink,
} from 'lucide-react';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'banner' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isMobile,
    isInIframe,
    swReady,
    manifest,
    primaryIcon,
    install,
  } = usePWAInstall();

  const [showGuideModal, setShowGuideModal] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(
    () => sessionStorage.getItem('routineos_pwa_banner_dismissed') === 'true'
  );
  const [activePlatformTab, setActivePlatformTab] = useState<'desktop' | 'android' | 'ios'>(
    isIOS ? 'ios' : isMobile ? 'android' : 'desktop'
  );
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!showGuideModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuideModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuideModal]);

  if (isInstalled && (variant === 'header' || variant === 'banner' || variant === 'sidebar')) {
    return null;
  }

  if (variant === 'banner' && bannerDismissed) {
    return null;
  }

  const handleInstallClick = async () => {
    setInstallFeedback(null);
    // Always attempt to trigger the browser's native PWA install prompt first
    const outcome = await install();
    if (outcome === 'accepted') {
      setInstallFeedback('App installation started!');
      setShowGuideModal(false);
      return;
    }
    if (outcome === 'dismissed') {
      setInstallFeedback('Install prompt was dismissed. You can install anytime from your browser address bar or menu.');
      setActivePlatformTab(isIOS ? 'ios' : isMobile ? 'android' : 'desktop');
      setShowGuideModal(true);
      return;
    }
    // Native beforeinstallprompt isn't available yet (e.g., iOS Safari, preview iframe, or browser menu install)
    setActivePlatformTab(isIOS ? 'ios' : isMobile ? 'android' : 'desktop');
    setShowGuideModal(true);
  };

  const handleDismissBanner = (e: React.MouseEvent) => {
    e.stopPropagation();
    sessionStorage.setItem('routineos_pwa_banner_dismissed', 'true');
    setBannerDismissed(true);
  };

  const handleCopyUrl = async () => {
    const url = window.location.href;
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    }
  };

  const standaloneUrl = typeof window !== 'undefined' ? window.location.href : '/';

  const guideModal = showGuideModal ? (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={() => setShowGuideModal(false)}
      role="dialog"
      aria-modal="true"
      aria-label={`Install ${manifest.name}`}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header with Live Manifest Identity */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={primaryIcon}
              alt={manifest.name}
              className="w-11 h-11 rounded-xl border border-emerald-400/50 shadow-md shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                  {manifest.name}
                </h3>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shrink-0">
                  {manifest.short_name}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                Standalone Desktop &amp; Mobile App · 100% Local-First Offline Ready
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowGuideModal(false)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 shrink-0 transition"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {installFeedback && (
          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-500/40 text-xs text-emerald-800 dark:text-emerald-200 font-medium">
            {installFeedback}
          </div>
        )}

        {/* Live PWA Manifest & Service Worker Status */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-900 dark:text-slate-200 truncate">Web Manifest</div>
              <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-mono truncate">
                display: {manifest.display}
              </div>
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <Wifi className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-900 dark:text-slate-200 truncate">Service Worker</div>
              <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-mono truncate">
                {swReady ? 'Offline Cache Active' : 'Initializing...'}
              </div>
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-900 dark:text-slate-200 truncate">App Icons</div>
              <div className="text-[10px] text-indigo-700 dark:text-indigo-300 font-mono truncate">
                {manifest.icons.length} sizes (192/512/maskable)
              </div>
            </div>
          </div>
        </div>

        {/* Direct Native Install Prompt Trigger */}
        {isInstallable && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                One-Click Install Ready
              </div>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300/80">
                Click below to install {manifest.name} directly onto your device.
              </p>
            </div>
            <button
              type="button"
              onClick={handleInstallClick}
              className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow-lg transition shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install Now</span>
            </button>
          </div>
        )}

        {/* Preview Iframe Notice with One-Click Open Standalone Tab */}
        {isInIframe && !isInstallable && (
          <div className="p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-500/40 space-y-2.5">
            <div className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
              Open in Standalone Tab to Download &amp; Install
            </div>
            <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
              Browsers block app installation prompts inside embedded preview windows. Open <strong>{manifest.name}</strong> in its own browser tab below, then click <strong>Install App</strong> (or the install icon in the address bar).
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Standalone Tab</span>
              </a>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Link Copied!' : 'Copy App Link'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Platform Selector Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActivePlatformTab('desktop')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
              activePlatformTab === 'desktop'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Desktop</span>
          </button>
          <button
            type="button"
            onClick={() => setActivePlatformTab('android')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
              activePlatformTab === 'android'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Android</span>
          </button>
          <button
            type="button"
            onClick={() => setActivePlatformTab('ios')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
              activePlatformTab === 'ios'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>iOS / iPad</span>
          </button>
        </div>

        {/* Instructions per platform */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
          {activePlatformTab === 'desktop' && (
            <>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  1
                </span>
                <p>
                  Open <strong className="text-slate-900 dark:text-white">{manifest.name}</strong> in a standalone <strong className="text-slate-900 dark:text-white">Chrome, Edge, or Brave</strong> browser tab.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  2
                </span>
                <p>
                  Click <strong className="text-emerald-700 dark:text-emerald-400">Install App</strong> in the top bar, or click the <strong className="text-slate-900 dark:text-white">Install icon (⊕ / monitor)</strong> on the right side of your browser address bar.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  3
                </span>
                <p>
                  Launch <strong className="text-slate-900 dark:text-white">{manifest.short_name}</strong> anytime from your Desktop, Start Menu, Dock, or Taskbar — even offline.
                </p>
              </div>
            </>
          )}

          {activePlatformTab === 'android' && (
            <>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  1
                </span>
                <p>
                  Open <strong className="text-slate-900 dark:text-white">{manifest.name}</strong> in <strong className="text-slate-900 dark:text-white">Chrome on Android</strong> and tap <strong className="text-emerald-700 dark:text-emerald-400">Install App</strong>, or tap the <strong className="text-slate-900 dark:text-white">⋮ menu</strong> in the top-right corner.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  2
                </span>
                <p>
                  Tap <strong className="text-emerald-700 dark:text-emerald-400">Install app</strong> / <strong className="text-slate-900 dark:text-white">Add to Home screen</strong> and confirm.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  3
                </span>
                <p>
                  <strong className="text-slate-900 dark:text-white">{manifest.short_name}</strong> installs as a full-screen Android app with offline notes, PDFs, and app shortcuts.
                </p>
              </div>
            </>
          )}

          {activePlatformTab === 'ios' && (
            <>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  1
                </span>
                <p>
                  Open <strong className="text-slate-900 dark:text-white">{manifest.name}</strong> in <strong className="text-slate-900 dark:text-white">Safari</strong> on iPhone or iPad and tap the <strong className="text-slate-900 dark:text-white">Share</strong> button.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  2
                </span>
                <p>
                  Scroll down and tap <strong className="text-emerald-700 dark:text-emerald-400">Add to Home Screen</strong>.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  3
                </span>
                <p>
                  Tap <strong className="text-slate-900 dark:text-white">Add</strong> to launch <strong className="text-slate-900 dark:text-white">{manifest.short_name}</strong> in full-screen standalone mode.
                </p>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowGuideModal(false)}
          className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 py-2.5 text-xs font-bold text-white transition"
        >
          Done
        </button>
      </div>
    </div>
  ) : null;

  return (
    <>
      {variant === 'settings' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-50/80 dark:bg-slate-950/70 border border-emerald-200 dark:border-emerald-500/30">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={primaryIcon}
              alt={manifest.short_name}
              className="w-10 h-10 rounded-xl border border-emerald-300 dark:border-emerald-500/30 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{manifest.name}</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  {manifest.display}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
                {manifest.short_name} · Offline Service Worker &amp; Web App Manifest Ready
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleInstallClick}
            className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 border border-emerald-500/40 rounded-xl shadow-md shadow-emerald-950/30 transition active:scale-95 shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{isInstalled ? 'Installed (App Ready)' : 'Install App'}</span>
          </button>
        </div>
      )}

      {variant === 'sidebar' && (
        <button
          type="button"
          onClick={handleInstallClick}
          className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-gradient-to-r from-emerald-50 to-indigo-50 hover:from-emerald-100 hover:to-indigo-100 dark:from-emerald-950/80 dark:to-indigo-950/80 dark:hover:from-emerald-900/80 dark:hover:to-indigo-900/80 border border-emerald-200 dark:border-emerald-500/30 text-xs font-semibold text-emerald-800 dark:text-emerald-200 transition shadow-sm group cursor-pointer"
          title={`Install ${manifest.name} (${manifest.short_name})`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={primaryIcon}
              alt={manifest.short_name}
              className="w-5 h-5 rounded-md border border-emerald-300 dark:border-emerald-400/30 shrink-0"
            />
            <div className="text-left min-w-0">
              <div className="text-xs font-bold text-emerald-800 dark:text-emerald-200 truncate">Install App</div>
              <div className="text-[10px] text-slate-600 dark:text-slate-400 truncate">
                {isInstallable ? 'Ready to install' : `${manifest.short_name} App`}
              </div>
            </div>
          </div>
          <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 group-hover:translate-y-0.5 transition shrink-0" />
        </button>
      )}

      {variant === 'banner' && (
        <div className="mb-3 sm:mb-4 p-2.5 sm:p-3 rounded-2xl bg-gradient-to-r from-emerald-50 via-white to-indigo-50 dark:from-emerald-950/70 dark:via-slate-900/90 dark:to-indigo-950/70 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-between gap-2.5 shadow-sm dark:shadow-lg">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={primaryIcon}
              alt={manifest.short_name}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-emerald-400/40 shrink-0 shadow-sm"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                  Install {manifest.name}
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  <Sparkles className="w-2.5 h-2.5" />
                  {manifest.display} app
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                {isInstallable
                  ? 'One-click install available for offline desktop & mobile access'
                  : 'Install RoutineOS on your Desktop or Phone Home Screen for full offline use'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleInstallClick}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-950/30 transition active:scale-95 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Install App</span>
            </button>
            <button
              type="button"
              onClick={handleDismissBanner}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800/70 transition cursor-pointer"
              title="Dismiss install bar"
              aria-label="Dismiss install bar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {variant === 'header' && (
        <button
          type="button"
          onClick={handleInstallClick}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-500/40 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/80 transition whitespace-nowrap shrink-0 active:scale-95 shadow-sm cursor-pointer"
          title={`Install ${manifest.name} (${manifest.short_name}) on mobile or desktop`}
          aria-label="Install App"
        >
          <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>Install App</span>
        </button>
      )}

      {guideModal && typeof document !== 'undefined' ? createPortal(guideModal, document.body) : null}
    </>
  );
};
