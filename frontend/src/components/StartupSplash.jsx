import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { healthApi } from '../api/client';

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
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] px-6 text-center">
      <div className="h-12 w-12 rounded-xl bg-[#26344B] text-white flex items-center justify-center text-lg font-bold mb-5">
        W
      </div>
      <h1 className="text-2xl font-bold text-[#1E293B] mb-2">WorkSphere</h1>
      {status === 'error' ? (
        <div className="space-y-4 max-w-sm">
          <p className="text-sm text-red-600">
            Unable to reach the server right now. Please try again.
          </p>
          <button
            type="button"
            onClick={() => setAttempt((a) => a + 1)}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#26344B] hover:bg-[#1E293B] text-white text-sm font-medium px-5 py-2.5 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 rounded-full border-2 border-[#26344B] border-t-transparent animate-spin" />
          <p className="text-sm text-slate-500">
            {status === 'waking' ? 'Waking up the server...' : 'Connecting to workspace...'}
          </p>
        </div>
      )}
    </div>
  );
}

