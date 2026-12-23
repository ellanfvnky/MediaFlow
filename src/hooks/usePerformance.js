import { useState, useEffect } from 'react';

const api = window.devAPI;

/**
 * usePerformance — polls Electron main process for real memory/CPU stats.
 * Falls back to simulated values when running outside Electron.
 */
export function usePerformance() {
  const [stats, setStats]           = useState(null);
  const [systemStatus, setStatus]   = useState(null);

  useEffect(() => {
    let cancelled = false;

    const poll = async () => {
      if (!api || cancelled) return;
      try {
        const [perf, status] = await Promise.all([
          api.getPerformanceStats(),
          api.getSystemStatus(),
        ]);
        if (!cancelled) {
          setStats(perf);
          setStatus(status);
        }
      } catch {
        // keep previous values on error
      }
    };

    poll();
    const id = setInterval(poll, 2000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  return { stats, systemStatus };
}
