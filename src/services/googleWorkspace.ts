import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { CalendarEvent } from '../types';

export const SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/drive.file',
];

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));

// In-memory access token cache (never stored in localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;
const authListeners = new Set<(user: User | null, token: string | null) => void>();

const notifyListeners = (user: User | null, token: string | null) => {
  authListeners.forEach((cb) => cb(user, token));
};

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  const listener = (user: User | null, token: string | null) => {
    if (user && token) {
      onAuthSuccess?.(user, token);
    } else {
      onAuthFailure?.();
    }
  };
  authListeners.add(listener);

  const unsubscribe = onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });

  return () => {
    authListeners.delete(listener);
    unsubscribe();
  };
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to obtain Google OAuth access token.');
    }
    cachedAccessToken = credential.accessToken;
    notifyListeners(result.user, cachedAccessToken);
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error) {
    console.error('Google Sign-In error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const getCurrentUser = (): User | null => {
  return auth.currentUser;
};

export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
  notifyListeners(null, null);
};

// ============================================================================
// Google Calendar API Helpers
// ============================================================================

export interface GoogleCalendarItem {
  id: string;
  summary?: string;
  description?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  htmlLink?: string;
}

export async function fetchGoogleCalendarEvents(
  timeMinIso?: string,
  timeMaxIso?: string
): Promise<GoogleCalendarItem[]> {
  const token = await getAccessToken();
  if (!token) throw new Error('AUTH_REQUIRED');

  const now = new Date();
  const minDate = timeMinIso || new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();
  const maxDate = timeMaxIso || new Date(now.getFullYear(), now.getMonth() + 2, 0).toISOString();

  const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
  url.searchParams.set('timeMin', minDate);
  url.searchParams.set('timeMax', maxDate);
  url.searchParams.set('singleEvents', 'true');
  url.searchParams.set('orderBy', 'startTime');
  url.searchParams.set('maxResults', '50');

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.status === 401 || res.status === 403) {
    cachedAccessToken = null;
    throw new Error('AUTH_REQUIRED');
  }
  if (!res.ok) {
    throw new Error(`Failed to fetch Google Calendar events (${res.status})`);
  }

  const data = await res.json();
  return data.items || [];
}

export async function pushEventsToGoogleCalendar(
  events: CalendarEvent[]
): Promise<{ createdCount: number }> {
  const token = await getAccessToken();
  if (!token) throw new Error('AUTH_REQUIRED');

  let createdCount = 0;
  for (const ev of events) {
    const startIso = new Date(ev.startDate).toISOString();
    const endIso = new Date(
      ev.endDate || new Date(new Date(ev.startDate).getTime() + 3600 * 1000).toISOString()
    ).toISOString();

    const body = {
      summary: `[Routine OS] ${ev.title}`,
      description: `Synced from Personal Routine OS (${ev.category})`,
      start: { dateTime: startIso },
      end: { dateTime: endIso },
    };

    const res = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      }
    );

    if (res.ok) {
      createdCount++;
    } else if (res.status === 401 || res.status === 403) {
      cachedAccessToken = null;
      throw new Error('AUTH_REQUIRED');
    }
  }

  return { createdCount };
}

// ============================================================================
// Google Drive Cloud Backup & Sync Helpers
// ============================================================================

export interface DriveBackupFile {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
}

const BACKUP_FILENAME = 'personal-routine-os-cloud-backup.json';

export async function listDriveBackups(): Promise<DriveBackupFile[]> {
  const token = await getAccessToken();
  if (!token) throw new Error('AUTH_REQUIRED');

  const url = new URL('https://www.googleapis.com/drive/v3/files');
  url.searchParams.set(
    'q',
    `name = '${BACKUP_FILENAME}' and trashed = false`
  );
  url.searchParams.set('fields', 'files(id, name, modifiedTime, size)');
  url.searchParams.set('orderBy', 'modifiedTime desc');

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.status === 401 || res.status === 403) {
    cachedAccessToken = null;
    throw new Error('AUTH_REQUIRED');
  }
  if (!res.ok) {
    throw new Error(`Google Drive list error (${res.status})`);
  }

  const data = await res.json();
  return data.files || [];
}

export async function saveBackupToGoogleDrive(
  jsonContent: string,
  existingFileId?: string
): Promise<DriveBackupFile> {
  const token = await getAccessToken();
  if (!token) throw new Error('AUTH_REQUIRED');

  const metadata = {
    name: BACKUP_FILENAME,
    mimeType: 'application/json',
    description: 'Personal Routine OS Complete Cloud Sync Snapshot',
  };

  const boundary = 'routineos_multipart_boundary';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelim = `\r\n--${boundary}--`;

  const multipartBody =
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    'Content-Type: application/json\r\n\r\n' +
    jsonContent +
    closeDelim;

  const endpoint = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart&fields=id,name,modifiedTime,size`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size';

  const res = await fetch(endpoint, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (res.status === 401 || res.status === 403) {
    cachedAccessToken = null;
    throw new Error('AUTH_REQUIRED');
  }
  if (!res.ok) {
    throw new Error(`Failed to upload backup to Google Drive (${res.status})`);
  }

  return await res.json();
}

export async function downloadBackupFromGoogleDrive(fileId: string): Promise<string> {
  const token = await getAccessToken();
  if (!token) throw new Error('AUTH_REQUIRED');

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (res.status === 401 || res.status === 403) {
    cachedAccessToken = null;
    throw new Error('AUTH_REQUIRED');
  }
  if (!res.ok) {
    throw new Error(`Failed to download backup from Google Drive (${res.status})`);
  }

  return await res.text();
}
