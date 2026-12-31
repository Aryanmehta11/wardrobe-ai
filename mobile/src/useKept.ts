import { useCallback, useEffect, useRef, useState } from 'react';
import { phone } from './supabase';

/** A list the server keeps, with a copy on the phone for when it can't be reached. */
export function useKept<T>(key: string, fetchAll: () => Promise<T[]>) {
  const [rows, setRows] = useState<T[] | null | 'unavailable'>(null);
  /** True when these are only the phone's copy. */
  const [old, setOld] = useState(false);
  const changes = useRef(0);
  const loadedAt = useRef(0);

  const load = useCallback(async () => {
    const started = Date.now();
    try {
      let latest, before;
      do { // a list asked for before a change would undo that change on the screen
        before = changes.current;
        latest = await fetchAll();
      } while (before !== changes.current);
      loadedAt.current = Date.now();
      setRows(latest);
      setOld(false);
    } catch {
      if (loadedAt.current > started) return; // a newer try worked
      setRows((shown) => shown ?? 'unavailable');
      setOld(true);
    }
  }, [fetchAll]);
  /** Shows a change the server has confirmed. */
  const change = useCallback(async (next: (shown: T[]) => T[]) => {
    changes.current++;
    if (Array.isArray(rows)) setRows((shown) => next(shown as T[]));
    else await load();
  }, [rows, load]);
  useEffect(() => {
    phone.getItem(key).then((copy) => copy && setRows((shown) => shown ?? JSON.parse(copy))).catch(() => {}).then(load);
  }, [key, load]);
  useEffect(() => {
    if (Array.isArray(rows)) phone.setItem(key, JSON.stringify(rows)).catch(() => {});
  }, [rows, key]);

  return { rows, old, load, change };
}
