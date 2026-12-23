import { useState, useEffect, useCallback } from 'react';

const api = window.devAPI;

/**
 * useLogs — live log feed from Electron main process.
 */
export function useLogs() {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    if (!api) return;
    api.getLogs('ALL').then((data) => {
      if (Array.isArray(data)) setLogs(data);
    });
  }, []);

  useEffect(() => {
    if (!api?.onLog) return;
    const unsub = api.onLog((entry) => {
      setLogs((prev) => [entry, ...prev].slice(0, 500));
    });
    return unsub;
  }, []);

  const clearLogs = useCallback(async () => {
    if (!api) return;
    await api.clearLogs();
    setLogs([]);
  }, []);

  const getFiltered = useCallback(
    (filter = 'ALL', search = '') => {
      let result = filter === 'ALL' ? logs : logs.filter((l) => l.cat === filter);
      if (search.trim()) {
        const q = search.toLowerCase();
        result = result.filter((l) => l.msg.toLowerCase().includes(q));
      }
      return result;
    },
    [logs]
  );

  return { logs, clearLogs, getFiltered };
}
