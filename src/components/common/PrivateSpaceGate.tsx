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
  Clock,
  CheckSquare,
  Flame,
  Timer,
  BookOpen,
  Calendar,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';
import { SITE_CONFIG } from '../../config/site';

const PUBLIC_FEATURES = [
  {
    icon: Clock,
    title: 'Daily Time-Block Routines',
    description:
      'Design custom daily schedules with flexible time blocks tailored to your own study, work, and personal goals.',
  },
  {
    icon: CheckSquare,
    title: 'Tasks & Priority Board',
    description:
      'Organize daily to-dos, track progress across status columns, and stay focused on what matters next.',
  },
  {
    icon: Flame,
    title: 'Habit Consistency & Goals',
    description:
      'Build repeatable daily habits, monitor streaks, and align daily actions with long-term personal milestones.',
  },
  {
    icon: Timer,
    title: 'Deep Work Focus Timer',
    description:
      'Run customizable Pomodoro focus sprints with ambient pacing and break reminders inside a distraction-free mode.',
  },
  {
    icon: BookOpen,
    title: 'Notes, Study & Lectures',
    description:
      'Keep structured markdown notes, flashcards, and learning resources organized in one offline-ready workspace.',
  },
  {
    icon: Calendar,
    title: 'Private Sync & Optional Google Backup',
    description:
      'Sync your private routine across mobile, tablet, and desktop, with optional user-initiated Google Calendar and Drive backup.',
  },
];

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
    <div className="min-h-screen w-full bg-[#090d16] text-slate-100 flex flex-col">
      {/* Public Top Navigation Bar */}
      <header className="w-full border-b border-white/[0.07] bg-[#090d16]/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt={SITE_CONFIG.name}
              className="w-9 h-9 rounded-xl border border-indigo-400/30 shadow-md shrink-0"
            />
            <div className="min-w-0">
              <span className="text-base font-extrabold tracking-tight text-white block truncate">
                {SITE_CONFIG.name}
              </span>
              <span className="text-[11px] text-slate-400 block truncate">
                Personal Daily Routine, Tasks, Habits &amp; Focus Workspace
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-4 text-xs text-slate-400 shrink-0">
            <a
              href="/privacy.html"
              className="hover:text-white transition"
            >
              Privacy Policy
            </a>
            <a
              href="/terms.html"
              className="hidden sm:inline hover:text-white transition"
            >
              Terms
            </a>
          </nav>
        </div>
      </header>

      {/* Main Public Overview & Sign-In Section */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
        {/* Hero Grid: Clear App Purpose + Sign-In Card */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Public Purpose & Overview (Visible without login) */}
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Private Personal Productivity Workspace
              </p>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
                {SITE_CONFIG.name}
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                <strong>{SITE_CONFIG.name}</strong> is a personal daily planning and productivity web application that helps you structure your day from scratch. Create custom time-block routines, manage tasks and daily habits, run Pomodoro focus sessions, and organize study notes in a private workspace that runs offline or syncs across your phone, tablet, and laptop.
              </p>
            </div>

            {/* Key Privacy & Data Usage Highlights */}
            <div className="space-y-3 text-xs sm:text-sm text-slate-300 bg-[#0f172a] border border-white/[0.08] rounded-2xl p-5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                How {SITE_CONFIG.name} Protects Your Privacy
              </h2>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-100">Private per-account workspace:</strong> Google Sign-In is used solely to authenticate your identity and isolate your personal routine data so only your account can view or edit it.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-100">Clean slate on every sign-in:</strong> Temporary local browser data is cleared when signing in or signing out, and you start with a completely personal workspace with no shared data.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <Cloud className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-100">Optional Google Workspace sync:</strong> Only if you explicitly connect Google Calendar or Google Drive inside the app does it sync events you choose or save/restore your own personal backup file.
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Sign-In & Quick Start Card */}
          <div className="lg:col-span-5">
            <div className="w-full rounded-2xl bg-[#0f172a] border border-white/[0.08] shadow-2xl p-6 space-y-5">
              <div className="space-y-1.5">
                <h2 className="text-lg font-extrabold tracking-tight text-white">
                  Open Your Private Space
                </h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Sign in with Google to sync your personal routine across devices, or try a temporary local workspace first without an account.
                </p>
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
                  className="w-full py-2.5 px-3 rounded-xl text-xs font-semibold text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-800 transition cursor-pointer"
                >
                  Preview without signing in (local temporary space)
                </button>
              </div>

              {/* Standalone App Install Banner (Mobile, Tablet & Laptop) */}
              <PWAInstallButton variant="gate" />
            </div>
          </div>
        </section>

        {/* Public Feature Overview Section (Explains App Purpose Without Requiring Login) */}
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-bold text-white">
              What You Can Do with {SITE_CONFIG.name}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Everything you need to plan your daily schedule, stay consistent with habits, and manage focus sessions in one standalone app.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {PUBLIC_FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="p-4 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-2"
                >
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-100">
                    {feature.title}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Public Footer with Required Verification Links */}
      <footer className="w-full border-t border-white/[0.07] bg-[#090d16]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <div>
            &copy; {new Date().getFullYear()} {SITE_CONFIG.name} ({SITE_CONFIG.domain})
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <a
              href="/privacy.html"
              className="hover:text-white underline underline-offset-2 transition"
            >
              Privacy Policy
            </a>
            <a
              href="/terms.html"
              className="hover:text-white underline underline-offset-2 transition"
            >
              Terms of Service
            </a>
            <a
              href={`mailto:${SITE_CONFIG.supportEmail}`}
              className="hover:text-white transition"
            >
              {SITE_CONFIG.supportEmail}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
