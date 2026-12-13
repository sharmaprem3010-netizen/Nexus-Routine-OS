import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  X,
  Share2,
  ExternalLink,
  Copy,
  Check,
  Smartphone,
  Monitor,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

/**
 * Automatically opens when the user arrives via a scanned QR code (`/?install=1`).
 * Mounted at the root of App so it works immediately — even before signing in on PrivateSpaceGate.
 */
export const QRInstallSheet: React.FC = () => {
  const {
    isInstallable,
    isInstalled,
    checkingPrompt,
    isIOS,
    isAndroid,
    isInAppBrowser,
    isSafariOnIOS,
    isMacSafari,
    isInIframe,
    isInstallQueryParam,
    installUrl,
    androidChromeIntentUrl,
    manifest,
    primaryIcon,
    install,
  } = usePWAInstall();

  const [isOpen, setIsOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [installSuccess, setInstallSuccess] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isInstallQueryParam && !isInstalled) {
      setIsOpen(true);
    }
  }, [isInstallQueryParam, isInstalled]);

  const clearInstallParamAndClose = () => {
    setIsOpen(false);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('install')) {
        url.searchParams.delete('install');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      }
    } catch {
      // ignore URL history error
    }
  };

  useEffect(() => {
    if (isInstalled && isOpen) {
      setInstallSuccess(true);
      setStatusMessage(
        `${manifest.short_name} is now installed! Open it directly from your Home Screen or Apps menu without a browser.`
      );
      const timer = window.setTimeout(() => {
        clearInstallParamAndClose();
      }, 2800);
      return () => window.clearTimeout(timer);
    }
  }, [isInstalled, isOpen, manifest.short_name]);

  if (!isOpen) return null;

  const handleDirectInstall = async () => {
    setStatusMessage(null);
    const result = await install();
    if (result === 'accepted') {
      setInstallSuccess(true);
      setStatusMessage(
        `Installing ${manifest.short_name} to your device... You can now launch it like a standalone app without your browser.`
      );
      window.setTimeout(() => {
        clearInstallParamAndClose();
      }, 2500);
    } else if (result === 'dismissed') {
      setStatusMessage(
        'Installation was canceled. You can tap Install again or use your browser menu anytime.'
      );
    } else {
      setStatusMessage(
        'Follow the quick 2-step option below to add the standalone app directly to your device.'
      );
    }
  };

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(installUrl);
      } else {
        const ta = document.createElement('textarea');
        ta.value = installUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  const sheetContent = (
    <div
      className="fixed inset-0 z-[10000] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      onClick={clearInstallParamAndClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Install ${manifest.name} App`}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#0f172a] border border-emerald-500/35 shadow-2xl p-5 sm:p-6 space-y-4 text-slate-100 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* App Identity Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={primaryIcon}
              alt={manifest.name}
              className="w-12 h-12 rounded-2xl border border-emerald-400/40 shadow-lg shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-white truncate">
                  Install {manifest.short_name}
                </h2>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                  Standalone App
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Runs full-screen on mobile, tablet, or laptop — no browser bar needed.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={clearInstallParamAndClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer shrink-0"
            aria-label="Close install prompt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Success / Feedback Banner */}
        {statusMessage && (
          <div
            className={`p-3 rounded-xl border text-xs font-medium flex items-start gap-2 ${
              installSuccess
                ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
                : 'bg-indigo-950/70 border-indigo-500/40 text-indigo-200'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Primary Action Area */}
        {!installSuccess && (
          <>
            {/* Case A: Native 1-Tap OS Install Ready */}
            {isInstallable && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleDirectInstall}
                  className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white text-sm font-extrabold shadow-lg shadow-emerald-950/50 transition cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Install {manifest.short_name} App Now</span>
                </button>
                <p className="text-[11px] text-center text-slate-400">
                  One tap converts this site into a standalone app on your Home Screen / Apps menu.
                </p>
              </div>
            )}

            {/* Case B: Briefly waiting for SW + beforeinstallprompt */}
            {!isInstallable && checkingPrompt && !isIOS && !isInAppBrowser && !isInIframe && (
              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center gap-2.5 text-xs text-slate-300">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-400 shrink-0" />
                <span>Preparing 1-tap native app installer...</span>
              </div>
            )}

            {/* Case C: In-App QR Scanner / WebView Detected */}
            {!isInstallable && isInAppBrowser && (
              <div className="p-4 rounded-xl bg-amber-950/50 border border-amber-500/40 space-y-3">
                <div className="flex items-start gap-2 text-amber-200 text-xs">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">Opened inside an in-app QR scanner</div>
                    <p className="text-[11px] text-amber-200/85 mt-0.5 leading-relaxed">
                      In-app browsers block app installation. Open this page in{' '}
                      <strong>{isIOS ? 'Safari' : 'Google Chrome'}</strong> to install{' '}
                      {manifest.short_name} as a standalone app.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isAndroid && androidChromeIntentUrl && (
                    <a
                      href={androidChromeIntentUrl}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open in Chrome &amp; Install</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-semibold transition cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Link Copied!' : 'Copy Install Link'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Case D: iPhone / iPad (iOS Safari / iOS Chrome) */}
            {!isInstallable && isIOS && !isInAppBrowser && (
              <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3 text-xs text-slate-300">
                <div className="flex items-center gap-2 font-bold text-white">
                  <Share2 className="w-4 h-4 text-emerald-400" />
                  <span>
                    {isSafariOnIOS
                      ? 'Install on iPhone / iPad (2 Taps)'
                      : 'Open in Safari or Tap Share to Install'}
                  </span>
                </div>
                <ol className="space-y-2 text-[11px] leading-relaxed">
                  <li className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-indigo-600/30 text-indigo-300 font-mono font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <span>
                      Tap the <strong className="text-white">Share</strong> button (square with up-arrow) in your browser toolbar.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-indigo-600/30 text-indigo-300 font-mono font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <span>
                      Scroll down and tap <strong className="text-emerald-400">Add to Home Screen</strong>, then tap <strong className="text-white">Add</strong>.
                    </span>
                  </li>
                </ol>
                <p className="text-[11px] text-slate-400">
                  {manifest.short_name} will appear on your Home Screen and launch full-screen without Safari&apos;s address bar.
                </p>
              </div>
            )}

            {/* Case E: Android / Desktop manual fallback when browser hasn't offered beforeinstallprompt */}
            {!isInstallable && !checkingPrompt && !isIOS && !isInAppBrowser && (
              <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3 text-xs text-slate-300">
                <div className="flex items-center gap-2 font-bold text-white">
                  {isAndroid ? (
                    <Smartphone className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Monitor className="w-4 h-4 text-emerald-400" />
                  )}
                  <span>
                    {isAndroid
                      ? 'Install on Android (2 Taps)'
                      : isMacSafari
                      ? 'Install on Mac Safari'
                      : 'Install on Laptop / Desktop'}
                  </span>
                </div>

                {isAndroid ? (
                  <ol className="space-y-2 text-[11px] leading-relaxed">
                    <li className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-indigo-600/30 text-indigo-300 font-mono font-bold flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>
                        Tap the <strong className="text-white">⋮</strong> menu button in the top-right corner of Chrome.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-indigo-600/30 text-indigo-300 font-mono font-bold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span>
                        Tap <strong className="text-emerald-400">Install app</strong> (or <strong className="text-emerald-400">Add to Home screen → Install</strong>).
                      </span>
                    </li>
                  </ol>
                ) : isMacSafari ? (
                  <p className="text-[11px] leading-relaxed">
                    In Safari&apos;s top menu bar, click <strong className="text-white">File → Add to Dock</strong> (or click Share → Add to Dock) to run {manifest.short_name} as a standalone Mac app.
                  </p>
                ) : (
                  <ol className="space-y-2 text-[11px] leading-relaxed">
                    <li className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-indigo-600/30 text-indigo-300 font-mono font-bold flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>
                        Click the <strong className="text-emerald-400">Install App icon</strong> on the right side of the browser address bar (or open browser menu <strong className="text-white">⋮ → Cast, save, and share → Install page as app</strong>).
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-indigo-600/30 text-indigo-300 font-mono font-bold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span>
                        Click <strong className="text-white">Install</strong> — {manifest.short_name} will open in its own app window and appear in your Start Menu, Dock, or Desktop.
                      </span>
                    </li>
                  </ol>
                )}

                {isAndroid && androidChromeIntentUrl && (
                  <a
                    href={androidChromeIntentUrl}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Not in Chrome? Open in Google Chrome</span>
                  </a>
                )}
              </div>
            )}
          </>
        )}

        <button
          type="button"
          onClick={clearInstallParamAndClose}
          className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer"
        >
          {installSuccess ? 'Done' : 'Continue to RoutineOS'}
        </button>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(sheetContent, document.body)
    : null;
};
