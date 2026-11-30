import { useEffect, useRef } from 'react';

/**
 * Periodically invokes a refresh callback while the tab is visible and triggers
 * an immediate silent sync whenever the browser window or tab regains focus.
 */
export default function useAutoRefresh(callback, intervalMs = 3000, deps = []) {
  const savedCallback = useRef(callback);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    const runIfVisible = () => {
      if (typeof document === 'undefined' || !document.hidden) {
        savedCallback.current();
      }
    };

    const interval = setInterval(runIfVisible, intervalMs);
    window.addEventListener('focus', runIfVisible);
    document.addEventListener('visibilitychange', runIfVisible);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', runIfVisible);
      document.removeEventListener('visibilitychange', runIfVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intervalMs, ...deps]);
}
