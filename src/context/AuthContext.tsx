import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  signInWithGoogleAccount,
  signOutAccount,
  formatAuthError,
  type FormattedAuthError,
} from '../firebase';
import {
  syncUserWorkspaceOnSignIn,
  stopCloudSyncAndClearLocal,
  pushAllLocalToCloud,
  clearUserCloudWorkspace,
  saveUserProfilePatch,
  onCloudSyncStatus,
} from '../services/cloudSync';
import { useAppStore } from '../store/useAppStore';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isSigningIn: boolean;
  guestMode: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt: string | null;
  authError: FormattedAuthError | null;
  needsOnboarding: boolean;
  clearAuthError: () => void;
  enterGuestMode: () => void;
  signInWithGoogle: () => Promise<boolean>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  resetPrivateWorkspace: () => Promise<void>;
  completeOnboarding: (activeProfileId?: string) => Promise<void>;
  reopenOnboarding: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { setActiveProfileId } = useAppStore();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [guestMode, setGuestMode] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [authError, setAuthError] = useState<FormattedAuthError | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  useEffect(() => {
    const unsubStatus = onCloudSyncStatus((status, time) => {
      setSyncStatus(status);
      if (time) setLastSyncedAt(time);
    });
    return unsubStatus;
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        setGuestMode(false);
        try {
          const result = await syncUserWorkspaceOnSignIn(firebaseUser);
          setActiveProfileId(result.activeProfileId || '');
          setNeedsOnboarding(!result.onboardingCompleted);
        } catch (err) {
          console.error('[AuthProvider] Cloud sync warning:', err);
          setSyncStatus('error');
          setNeedsOnboarding(true);
        }
      } else {
        setActiveProfileId('');
        setSyncStatus('idle');
        setNeedsOnboarding(false);
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, [setActiveProfileId]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const enterGuestMode = useCallback(() => {
    setGuestMode(true);
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogleAccount();
      return true;
    } catch (err) {
      setAuthError(formatAuthError(err));
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await stopCloudSyncAndClearLocal(true);
    await signOutAccount();
    setGuestMode(false);
    setActiveProfileId('');
    setNeedsOnboarding(false);
  }, [setActiveProfileId]);

  const syncNow = useCallback(async () => {
    if (!user) return;
    await pushAllLocalToCloud(user);
  }, [user]);

  const resetPrivateWorkspace = useCallback(async () => {
    if (user) {
      await clearUserCloudWorkspace(user);
    } else {
      await stopCloudSyncAndClearLocal(true);
    }
    setActiveProfileId('');
    setNeedsOnboarding(true);
  }, [user, setActiveProfileId]);

  const completeOnboarding = useCallback(
    async (activeProfileId?: string) => {
      localStorage.setItem('routineos_onboarding_done', 'true');
      setNeedsOnboarding(false);
      if (activeProfileId) {
        setActiveProfileId(activeProfileId);
      }
      if (user) {
        await saveUserProfilePatch(user.uid, {
          onboardingCompleted: true,
          ...(activeProfileId ? { activeProfileId } : {}),
        }).catch(() => {});
      }
    },
    [user, setActiveProfileId]
  );

  const reopenOnboarding = useCallback(() => {
    setNeedsOnboarding(true);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isSigningIn,
        guestMode,
        syncStatus,
        lastSyncedAt,
        authError,
        needsOnboarding,
        clearAuthError,
        enterGuestMode,
        signInWithGoogle,
        signOut,
        syncNow,
        resetPrivateWorkspace,
        completeOnboarding,
        reopenOnboarding,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
