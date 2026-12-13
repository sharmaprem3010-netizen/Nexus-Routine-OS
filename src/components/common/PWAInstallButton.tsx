import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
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
  QrCode,
  AlertTriangle,
} from 'lucide-react';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'banner' | 'settings' | 'gate';
}

function normalizeInstallUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '/';
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    parsed.searchParams.set('install', '1');
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isAndroid,
    isMobile,
    isInAppBrowser,
    isMacSafari,
    isInIframe,
    isDevPreviewHost,
    installUrl,
    androidChromeIntentUrl,
    swReady,
    manifest,
    primaryIcon,
    install,
  } = usePWAInstall();

  const [showGuideModal, setShowGuideModal] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(
    () => sessionStorage.getItem('routineos_pwa_banner_dismissed') === 'true'
  );
  const [activePlatformTab, setActivePlatformTab] = useState<
    'android' | 'ios' | 'desktop'
  >(isIOS ? 'ios' : isAndroid ? 'android' : isMobile ? 'android' : 'desktop');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);
  const [customQrHost, setCustomQrHost] = useState<string>(
    () => localStorage.getItem('routineos_custom_pwa_url') || ''
  );

  useEffect(() => {
    if (!showGuideModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuideModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuideModal]);

  if (
    isInstalled &&
    (variant === 'header' ||
      variant === 'banner' ||
      variant === 'sidebar' ||
      variant === 'gate')
  ) {
    return null;
  }

  if (variant === 'banner' && bannerDismissed) {
    return null;
  }

  const qrTargetUrl = customQrHost.trim()
    ? normalizeInstallUrl(customQrHost)
    : installUrl;

  const handleInstallClick = async () => {
    setInstallFeedback(null);
    // Always attempt to trigger the browser's native 1-tap PWA install prompt first
    const outcome = await install();
    if (outcome === 'accepted') {
      setInstallFeedback(
        `${manifest.short_name} is installing! You can launch it directly from your Home Screen, Dock, or Start Menu without a browser.`
      );
      setShowGuideModal(false);
      return;
    }
    if (outcome === 'dismissed') {
      setInstallFeedback(
        'Install prompt was canceled. Tap Install anytime or use the 2-step option below.'
      );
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
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(qrTargetUrl);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = qrTargetUrl;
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

  const handleShareLink = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: manifest.name,
          text: `Install ${manifest.name} as a standalone app on your device`,
          url: qrTargetUrl,
        });
        return;
      } catch {
        // Fall back to copy
      }
    }
    await handleCopyUrl();
  };

  const guideModal = showGuideModal ? (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 p-3 sm:p-4 backdrop-blur-sm"
      onClick={() => setShowGuideModal(false)}
      role="dialog"
      aria-modal="true"
      aria-label={`Install ${manifest.name}`}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 p-4 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto text-slate-900 dark:text-slate-100"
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
                Standalone App · Mobile, Tablet &amp; Laptop · Works Offline
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowGuideModal(false)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 shrink-0 transition cursor-pointer"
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

        {/* Direct Native 1-Tap Install Prompt Trigger */}
        {isInstallable && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                One-Tap Standalone Install Ready
              </div>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300/80">
                Installs {manifest.short_name} as a dedicated app window — no browser bar needed.
              </p>
            </div>
            <button
              type="button"
              onClick={handleInstallClick}
              className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow-lg transition shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install Now</span>
            </button>
          </div>
        )}

        {/* In-App Browser Warning on Mobile */}
        {isInAppBrowser && isMobile && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-500/40 space-y-2.5">
            <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Open in {isIOS ? 'Safari' : 'Chrome'} to Install</div>
                <p className="text-[11px] text-amber-800 dark:text-amber-200/80 mt-0.5">
                  You&apos;re inside an in-app browser/QR viewer which disables app installation.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {isAndroid && androidChromeIntentUrl && (
                <a
                  href={androidChromeIntentUrl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open in Chrome</span>
                </a>
              )}
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition cursor-pointer"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Copied!' : 'Copy Install Link'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Phone QR Code Transfer Card */}
        {!isMobile && (
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 space-y-3">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="p-2 rounded-xl bg-white border border-slate-200 shadow-sm shrink-0">
                <QRCodeSVG
                  value={qrTargetUrl}
                  size={112}
                  bgColor="#ffffff"
                  fgColor="#090d16"
                  level="M"
                />
              </div>
              <div className="min-w-0 flex-1 text-center sm:text-left space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <QrCode className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>Scan with Phone or Tablet Camera</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Scanning opens the <strong>1-tap {manifest.short_name} installer</strong> directly on your phone (use your phone&apos;s native Camera app so it opens in Chrome or Safari, not a third-party QR viewer).
                </p>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <a
                    href={qrTargetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shadow-sm transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Standalone Tab</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold transition cursor-pointer"
                  >
                    {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedUrl ? 'Link Copied!' : 'Copy Install Link'}</span>
                  </button>
                </div>
              </div>
            </div>

            {isDevPreviewHost && (
              <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    You&apos;re in the private dev preview. For phone QR installs without login walls, paste your live deployed URL (e.g. your Vercel link) below:
                  </span>
                </div>
                <input
                  type="url"
                  value={customQrHost}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomQrHost(val);
                    if (val.trim()) {
                      localStorage.setItem('routineos_custom_pwa_url', val.trim());
                    } else {
                      localStorage.removeItem('routineos_custom_pwa_url');
                    }
                  }}
                  placeholder="https://your-app.vercel.app"
                  className="w-full rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>
            )}
          </div>
        )}

        {/* Mobile Preview Iframe Notice */}
        {isMobile && isInIframe && !isInstallable && (
          <div className="p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-500/40 space-y-2.5">
            <div className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
              Open in Phone Browser to Install
            </div>
            <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
              Tap below to open <strong>{manifest.name}</strong> outside the preview frame, then tap <strong>Install {manifest.short_name} App Now</strong>.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={qrTargetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in Browser Tab</span>
              </a>
              <button
                type="button"
                onClick={handleShareLink}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition cursor-pointer"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Copied!' : 'Share / Copy Link'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Live PWA Manifest & Service Worker Status */}
        <div className="grid grid-cols-3 gap-2">
          <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-slate-900 dark:text-slate-200 truncate">
                Mode
              </div>
              <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-mono truncate">
                {manifest.display}
              </div>
            </div>
          </div>
          <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 flex items-center gap-1.5">
            <Wifi className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-slate-900 dark:text-slate-200 truncate">
                Offline SW
              </div>
              <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-mono truncate">
                {swReady ? 'Active' : 'Ready'}
              </div>
            </div>
          </div>
          <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-slate-900 dark:text-slate-200 truncate">
                Icons
              </div>
              <div className="text-[10px] text-indigo-700 dark:text-indigo-300 font-mono truncate">
                {manifest.icons.length} adaptive
              </div>
            </div>
          </div>
        </div>

        {/* Platform Selector Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActivePlatformTab('android')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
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
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activePlatformTab === 'ios'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>iPhone / iPad</span>
          </button>
          <button
            type="button"
            onClick={() => setActivePlatformTab('desktop')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activePlatformTab === 'desktop'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Laptop / PC</span>
          </button>
        </div>

        {/* Instructions per platform */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
          {activePlatformTab === 'android' && (
            <>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  1
                </span>
                <p>
                  Scan the QR code with your camera to open in <strong className="text-slate-900 dark:text-white">Google Chrome</strong> (or Samsung Internet / Edge).
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  2
                </span>
                <p>
                  Tap <strong className="text-emerald-700 dark:text-emerald-400">Install RoutineOS App Now</strong> on the popup, or open Chrome&apos;s <strong className="text-slate-900 dark:text-white">⋮ menu → Install app</strong>.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  3
                </span>
                <p>
                  <strong className="text-slate-900 dark:text-white">{manifest.short_name}</strong> installs into your Android app drawer &amp; Home Screen and runs full-screen without a browser bar.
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
                  Scan the QR code with your iPhone/iPad Camera to open in <strong className="text-slate-900 dark:text-white">Safari</strong>.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  2
                </span>
                <p>
                  Tap the <strong className="text-slate-900 dark:text-white">Share</strong> button at the bottom of Safari, scroll down, and tap <strong className="text-emerald-700 dark:text-emerald-400">Add to Home Screen</strong>.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  3
                </span>
                <p>
                  Tap <strong className="text-slate-900 dark:text-white">Add</strong> — <strong className="text-slate-900 dark:text-white">{manifest.short_name}</strong> launches as a full-screen standalone app from your Home Screen.
                </p>
              </div>
            </>
          )}

          {activePlatformTab === 'desktop' && (
            <>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  1
                </span>
                <p>
                  Open <strong className="text-slate-900 dark:text-white">{manifest.name}</strong> in a standalone{' '}
                  <strong className="text-slate-900 dark:text-white">
                    {isMacSafari ? 'Safari (macOS), Chrome, or Edge' : 'Chrome, Edge, or Brave'}
                  </strong>{' '}
                  tab.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  2
                </span>
                <p>
                  {isMacSafari ? (
                    <>
                      Click <strong className="text-emerald-700 dark:text-emerald-400">File → Add to Dock</strong> in Safari&apos;s menu bar.
                    </>
                  ) : (
                    <>
                      Click <strong className="text-emerald-700 dark:text-emerald-400">Install App</strong> in the top bar, or click the <strong className="text-slate-900 dark:text-white">Install icon</strong> on the right edge of your address bar.
                    </>
                  )}
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-mono text-[11px] font-bold shrink-0">
                  3
                </span>
                <p>
                  Launch <strong className="text-slate-900 dark:text-white">{manifest.short_name}</strong> in its own standalone app window from your Start Menu, Dock, Taskbar, or Desktop — even offline.
                </p>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowGuideModal(false)}
          className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 py-2.5 text-xs font-bold text-white transition cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  ) : null;

  return (
    <>
      {variant === 'gate' && (
        <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/35 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={primaryIcon}
              alt={manifest.short_name}
              className="w-8 h-8 rounded-lg border border-emerald-400/40 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-emerald-200 truncate">
                Install {manifest.short_name} App
              </div>
              <p className="text-[11px] text-emerald-300/80 truncate">
                {isInstallable
                  ? 'Tap to install — runs without a browser'
                  : 'Use as a standalone app on mobile, tablet or laptop'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleInstallClick}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install</span>
          </button>
        </div>
      )}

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
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                  {manifest.name}
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  {manifest.display}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
                {manifest.short_name} · Standalone Mobile, Tablet &amp; Laptop App
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleInstallClick}
            className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 border border-emerald-500/40 rounded-xl shadow-md shadow-emerald-950/30 transition active:scale-95 shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              {isInstalled
                ? 'Installed (View QR & Info)'
                : isInstallable
                ? 'Install Standalone App'
                : 'Install on Mobile / PC'}
            </span>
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
              <div className="text-xs font-bold text-emerald-800 dark:text-emerald-200 truncate">
                Install Standalone App
              </div>
              <div className="text-[10px] text-slate-600 dark:text-slate-400 truncate">
                {isInstallable ? '1-tap install ready' : 'Mobile, Tablet & PC'}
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
                  Install {manifest.short_name} App
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  <Sparkles className="w-2.5 h-2.5" />
                  Mobile, Tablet &amp; PC
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                {isInstallable
                  ? 'Tap Install App to run standalone without your browser'
                  : 'Scan QR or install on Android, iPhone, iPad, or Laptop'}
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
          className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-500/40 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/80 transition whitespace-nowrap shrink-0 active:scale-95 shadow-sm cursor-pointer"
          title={`Install ${manifest.name} (${manifest.short_name}) on mobile, tablet, or desktop`}
          aria-label="Install App"
        >
          <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="sm:hidden">App</span>
          <span className="hidden sm:inline">Install App</span>
        </button>
      )}

      {guideModal && typeof document !== 'undefined'
        ? createPortal(guideModal, document.body)
        : null}
    </>
  );
};
