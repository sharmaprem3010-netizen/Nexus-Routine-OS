import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LogIn,
  LogOut,
  Cloud,
  RefreshCw,
  AlertCircle,
  Copy,
  Check,
  ExternalLink,
  X,
  Loader2,
  User as UserIcon,
} from 'lucide-react';

interface AccountButtonProps {
  variant?: 'header' | 'sidebar';
}

export const AccountButton: React.FC<AccountButtonProps> = ({ variant = 'header' }) => {
  const {
    user,
    isSigningIn,
    syncStatus,
    lastSyncedAt,
    authError,
    signInWithGoogle,
    signOut,
    syncNow,
    clearAuthError,
  } = useAuth();

  const [menuOpen, setMenuOpen] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const handleCopyDomain = async (domain: string) => {
    try {
      await navigator.clipboard.writeText(domain);
      setCopiedDomain(true);
      setTimeout(() => setCopiedDomain(false), 2500);
    } catch {
      // ignore
    }
  };

  const errorModal = authError ? (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={clearAuthError}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 p-5 shadow-2xl space-y-4 text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <h3 className="text-sm font-bold">{authError.title}</h3>
          </div>
          <button
            type="button"
            onClick={clearAuthError}
            className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          {authError.message}
        </p>

        {authError.unauthorizedDomain && (
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              Add this domain in Firebase Console → Authentication → Settings → Authorized domains:
            </div>
            <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-900 text-emerald-300 font-mono text-xs">
              <span className="truncate">{authError.unauthorizedDomain}</span>
              <button
                type="button"
                onClick={() => handleCopyDomain(authError.unauthorizedDomain!)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 text-white text-[11px] shrink-0 cursor-pointer"
              >
                {copiedDomain ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedDomain ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            {authError.consoleUrl && (
              <a
                href={authError.consoleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Firebase Authorized Domains</span>
              </a>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={clearAuthError}
          className="w-full py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-bold transition cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  ) : null;

  const accountModal = menuOpen && user ? (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={() => setMenuOpen(false)}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 p-5 shadow-2xl space-y-4 text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Account'}
                className="w-10 h-10 rounded-full border border-indigo-400/50 shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-indigo-600 text-white flex items-center justify-center text-sm font-bold shrink-0">
                {(user.displayName || user.email || 'U')[0].toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">{user.displayName || 'Personal Account'}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMenuOpen(false)}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-200">
            <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <div className="font-bold">
                {syncStatus === 'syncing'
                  ? 'Syncing workspace...'
                  : syncStatus === 'error'
                  ? 'Sync retry needed'
                  : 'Private Cloud Sync Active'}
              </div>
              {lastSyncedAt && (
                <div className="text-[10px] opacity-80">Last synced at {lastSyncedAt}</div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => syncNow()}
            disabled={syncStatus === 'syncing'}
            className="p-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 cursor-pointer"
            title="Sync Now"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <button
          type="button"
          onClick={async () => {
            setMenuOpen(false);
            await signOut();
          }}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/70 border border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-200 text-xs font-bold transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out &amp; Switch Account</span>
        </button>
      </div>
    </div>
  ) : null;

  if (variant === 'sidebar') {
    return (
      <>
        {user ? (
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-indigo-500/40 transition text-left cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User'}
                  className="w-6 h-6 rounded-full shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-slate-200 truncate">
                  {user.displayName || 'My Account'}
                </div>
                <div className="text-[10px] text-emerald-400 truncate">
                  {syncStatus === 'syncing' ? 'Syncing...' : 'Cloud Synced'}
                </div>
              </div>
            </div>
            <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            disabled={isSigningIn}
            onClick={signInWithGoogle}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-bold transition shadow-sm cursor-pointer"
          >
            {isSigningIn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogIn className="w-3.5 h-3.5" />}
            <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>
        )}
        {accountModal && typeof document !== 'undefined' ? createPortal(accountModal, document.body) : null}
        {errorModal && typeof document !== 'undefined' ? createPortal(errorModal, document.body) : null}
      </>
    );
  }

  return (
    <>
      {user ? (
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/80 transition shrink-0 cursor-pointer"
          title={`Signed in as ${user.email || user.displayName} (Click for sync & account)`}
        >
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Account'}
              className="w-5 h-5 rounded-full shrink-0"
              referrerPolicy="no-referrer"
            />
          ) : (
            <UserIcon className="w-4 h-4 text-indigo-400 shrink-0" />
          )}
          <span className="hidden xl:inline text-xs font-semibold text-slate-200 max-w-[90px] truncate">
            {user.displayName?.split(' ')[0] || 'Account'}
          </span>
        </button>
      ) : (
        <button
          type="button"
          disabled={isSigningIn}
          onClick={signInWithGoogle}
          className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-bold transition shrink-0 cursor-pointer shadow-sm"
          title="Sign in with Google to save & sync your personal routine"
        >
          {isSigningIn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogIn className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{isSigningIn ? 'Signing in...' : 'Sign In'}</span>
        </button>
      )}
      {accountModal && typeof document !== 'undefined' ? createPortal(accountModal, document.body) : null}
      {errorModal && typeof document !== 'undefined' ? createPortal(errorModal, document.body) : null}
    </>
  );
};
