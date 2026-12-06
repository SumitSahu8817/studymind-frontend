import { BookOpen, RefreshCw, ServerCrash } from 'lucide-react';
import { useHealthStatus } from '../hooks/useHealthStatus.js';

/**
 * Prevents first-click Network Errors during Render cold starts or local backend startup
 * by holding interactive auth/app actions until /api/health confirms backend + DB are online.
 */
export default function ColdStartGate({ children }) {
  const health = useHealthStatus();

  if (health.status === 'waking') {
    const progress = Math.min(95, Math.max(12, Math.round((health.elapsedSeconds / 30) * 100)));

    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center dark:bg-slate-950">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm animate-pulse">
            <BookOpen className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-xl font-bold text-slate-900 dark:text-white">
            Waking up the AI engine&hellip;
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Takes ~30s on first load while the server and database connect. Everything will open automatically.
          </p>

          <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Connecting&hellip; ({health.elapsedSeconds}s)
          </p>
        </div>
      </div>
    );
  }

  if (health.status === 'error') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center dark:bg-slate-950">
        <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white p-8 shadow-sm dark:border-rose-900/60 dark:bg-slate-900">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
            <ServerCrash className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-xl font-bold text-slate-900 dark:text-white">
            Backend server is not responding
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {health.error} Make sure the backend server is running (`npm run dev` in `server/`) and MongoDB Atlas is reachable.
          </p>
          <button
            type="button"
            onClick={health.retry}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <RefreshCw className="h-4 w-4" />
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return children;
}
