import React, { useState, useEffect } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-emerald-950/90 border border-emerald-500/40 px-3 py-1.5 text-xs font-medium text-emerald-200 shadow-xl backdrop-blur-md">
      <WifiOff className="w-3.5 h-3.5 text-emerald-400" />
      <span>Offline Mode — All local routines, notes, and study logs are active and cached.</span>
    </div>
  );
};
