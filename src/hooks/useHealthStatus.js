import { useCallback, useEffect, useState } from 'react';
import { checkHealth } from '../api/axios.js';

const MAX_WAKE_WAIT_MS = 90000;
const RETRY_INTERVAL_MS = 2500;

/**
 * Pings /api/health on app load, detects Render cold starts (> 2s),
 * and retries automatically until backend + MongoDB are ready.
 */
export function useHealthStatus() {
  const [attemptKey, setAttemptKey] = useState(0);
  const [state, setState] = useState({
    status: 'checking', // checking | waking | ready | error
    data: null,
    error: null,
    elapsedSeconds: 0,
  });

  const retry = useCallback(() => {
    setState({
      status: 'checking',
      data: null,
      error: null,
      elapsedSeconds: 0,
    });
    setAttemptKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const startedAt = Date.now();
    let retryTimer = null;

    const coldStartTimer = setTimeout(() => {
      if (active) {
        setState((prev) => (prev.status === 'checking' ? { ...prev, status: 'waking' } : prev));
      }
    }, 2000);

    const elapsedInterval = setInterval(() => {
      if (!active) return;
      const secs = Math.floor((Date.now() - startedAt) / 1000);
      setState((prev) => (prev.status === 'ready' ? prev : { ...prev, elapsedSeconds: secs }));
    }, 1000);

    const probe = async () => {
      try {
        const data = await checkHealth();
        if (!active) return;
        clearTimeout(coldStartTimer);
        clearInterval(elapsedInterval);
        setState({
          status: 'ready',
          data,
          error: null,
          elapsedSeconds: Math.floor((Date.now() - startedAt) / 1000),
        });
      } catch (err) {
        if (!active) return;
        const elapsed = Date.now() - startedAt;

        if (elapsed < MAX_WAKE_WAIT_MS) {
          setState((prev) => ({
            ...prev,
            status: elapsed >= 2000 ? 'waking' : prev.status,
            data: err.response?.data || null,
          }));
          retryTimer = setTimeout(probe, RETRY_INTERVAL_MS);
        } else {
          clearTimeout(coldStartTimer);
          clearInterval(elapsedInterval);
          setState({
            status: 'error',
            data: err.response?.data || null,
            error:
              err.response?.data?.db ||
              'Unable to reach the StudyMind backend server.',
            elapsedSeconds: Math.floor(elapsed / 1000),
          });
        }
      }
    };

    probe();

    return () => {
      active = false;
      clearTimeout(coldStartTimer);
      clearTimeout(retryTimer);
      clearInterval(elapsedInterval);
    };
  }, [attemptKey]);

  return { ...state, retry };
}
