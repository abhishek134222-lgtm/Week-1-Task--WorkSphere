import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { healthApi } from '../api/client';
import Logo from './Logo';

export default function StartupSplash({ children }) {
  const [status, setStatus] = useState('checking'); // checking | waking | error | ready
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setStatus('checking');

    const wakingTimer = setTimeout(() => {
      if (active) setStatus((prev) => (prev === 'checking' ? 'waking' : prev));
    }, 5000);

    const timeoutTimer = setTimeout(() => {
      if (active) {
        controller.abort();
        setStatus('error');
      }
    }, 90000);

    healthApi
      .check(controller.signal)
      .then(() => {
        if (active) setStatus('ready');
      })
      .catch(() => {
        if (active) setStatus('error');
      })
      .finally(() => {
        clearTimeout(wakingTimer);
        clearTimeout(timeoutTimer);
      });

    return () => {
      active = false;
      controller.abort();
      clearTimeout(wakingTimer);
      clearTimeout(timeoutTimer);
    };
  }, [attempt]);

  if (status === 'ready') {
    return children;
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--ws-page)] px-6 text-center">
      <Logo size={48} className="mb-5" />
      <h1 className="text-2xl font-bold text-[var(--ws-text)] mb-2">WorkSphere</h1>
      {status === 'error' ? (
        <div className="space-y-4 max-w-sm">
          <p className="text-sm text-red-600 dark:text-red-400">
            Unable to reach the server right now. Please try again.
          </p>
          <button
            type="button"
            onClick={() => setAttempt((a) => a + 1)}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#26344B] hover:bg-[#1E293B] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] text-white text-sm font-medium px-5 py-2.5 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 rounded-full border-2 border-[#26344B] dark:border-blue-400 border-t-transparent animate-spin" />
          <p className="text-sm text-[var(--ws-muted)]">
            {status === 'waking' ? 'Waking up the server...' : 'Connecting to workspace...'}
          </p>
        </div>
      )}
    </div>
  );
}

