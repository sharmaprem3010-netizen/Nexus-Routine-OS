import React, { useState } from 'react';
import {
  ShieldCheck,
  Cloud,
  Sparkles,
  LogIn,
  Loader2,
  AlertCircle,
  Copy,
  Check,
  ExternalLink,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';

export const PrivateSpaceGate: React.FC = () => {
  const {
    isSigningIn,
    authError,
    signInWithGoogle,
    clearAuthError,
    enterGuestMode,
  } = useAuth();
  const [copiedDomain, setCopiedDomain] = useState(false);

  const handleCopyDomain = async (domain: string) => {
    try {
      await navigator.clipboard.writeText(domain);
      setCopiedDomain(true);
      setTimeout(() => setCopiedDomain(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#090d16] text-slate-100 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-2xl bg-[#0f172a] border border-white/[0.08] shadow-2xl p-6 sm:p-8 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-indigo-600 to-emerald-500 flex items-center justify-center shadow-lg shadow-indigo-950/50">
            <Lock className="w-6 h-6 text-white" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
              Your Private Routine Space
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Sign in to enter your own personal workspace. No built-in templates or shared data — build your schedule, tasks, habits, and notes from scratch.
            </p>
          </div>
        </div>

        {/* Privacy Guarantees */}
        <div className="space-y-2.5 text-xs text-slate-300 bg-slate-900/80 border border-slate-800 rounded-xl p-4">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              <strong className="text-slate-100">Private per-account storage:</strong> Only your signed-in account can read or edit your routine.
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
            <span>
              <strong className="text-slate-100">Fresh slate on login:</strong> Any temporary local browser data is automatically wiped when you sign in or sign out.
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <Cloud className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <span>
              <strong className="text-slate-100">Cross-device sync:</strong> Your custom routine stays synced between your phone and desktop.
            </span>
          </div>
        </div>

        {/* Auth Error Box */}
        {authError && (
          <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 text-rose-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <div>
                  <div className="font-bold">{authError.title}</div>
                  <p className="text-[11px] text-rose-300 mt-0.5 leading-relaxed">
                    {authError.message}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={clearAuthError}
                className="text-[10px] font-semibold text-rose-300 underline shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>

            {authError.unauthorizedDomain && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleCopyDomain(authError.unauthorizedDomain!)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-[11px] font-mono cursor-pointer"
                >
                  {copiedDomain ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedDomain ? 'Domain Copied!' : authError.unauthorizedDomain}</span>
                </button>
                {authError.consoleUrl && (
                  <a
                    href={authError.consoleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Open Firebase Domains</span>
                  </a>
                )}
              </div>
            )}
          </div>
        )}

        {/* Primary Google Sign-In CTA */}
        <div className="space-y-3">
          <button
            type="button"
            disabled={isSigningIn}
            onClick={signInWithGoogle}
            className="w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-bold shadow-lg shadow-indigo-950/50 transition cursor-pointer"
          >
            {isSigningIn ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogIn className="w-4 h-4" />
            )}
            <span>{isSigningIn ? 'Opening Private Space...' : 'Continue with Google'}</span>
          </button>

          <button
            type="button"
            onClick={enterGuestMode}
            className="w-full py-2 px-3 rounded-xl text-xs font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition cursor-pointer"
          >
            Use temporary local space (cleared when you sign in)
          </button>
        </div>

        {/* Standalone App Install Banner (Mobile, Tablet & Laptop) */}
        <PWAInstallButton variant="gate" />
      </div>
    </div>
  );
};
