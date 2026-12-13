import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export const firestoreDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const firebaseProjectId = firebaseConfig.projectId;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(firestoreDb, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

// Clean Google Auth provider with NO restricted Workspace scopes so ANY user can sign in cleanly
const basicGoogleProvider = new GoogleAuthProvider();
basicGoogleProvider.setCustomParameters({ prompt: 'select_account' });

export interface FormattedAuthError {
  code: string;
  title: string;
  message: string;
  unauthorizedDomain?: string;
  consoleUrl?: string;
}

export function formatAuthError(err: unknown): FormattedAuthError {
  const code = (err as { code?: string })?.code || 'auth/unknown';
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const consoleUrl = `https://console.firebase.google.com/project/${firebaseProjectId}/authentication/settings`;

  if (code === 'auth/unauthorized-domain') {
    return {
      code,
      title: 'Add this domain to Firebase Authorized Domains',
      message: `Google Sign-In is blocked on "${hostname}" until you add it in Firebase Console → Authentication → Settings → Authorized domains.`,
      unauthorizedDomain: hostname,
      consoleUrl,
    };
  }
  if (code === 'auth/popup-blocked') {
    return {
      code,
      title: 'Sign-In Popup Was Blocked',
      message: 'Please allow popups for this site in your browser settings and tap Sign in with Google again.',
    };
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      code,
      title: 'Sign-In Canceled',
      message: 'The Google sign-in window was closed before completing sign-in.',
    };
  }
  return {
    code,
    title: 'Google Sign-In Failed',
    message: err instanceof Error ? err.message : 'Unable to complete Google Sign-In. Please try again.',
  };
}

export async function signInWithGoogleAccount(): Promise<User> {
  const result = await signInWithPopup(auth, basicGoogleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await firebaseSignOut(auth);
}
