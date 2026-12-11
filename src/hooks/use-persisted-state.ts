'use client';

import { useCallback, useState, useSyncExternalStore } from 'react';

type Listener = () => void;

const listeners = new Map<string, Set<Listener>>();
const cache = new Map<string, unknown>();

function read(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? undefined : (JSON.parse(raw) as unknown);
  } catch {
    return undefined;
  }
}

/** Snapshot for a key, cached so repeated reads return the same reference. */
function snapshot<T>(key: string, fallback: T): T {
  if (cache.has(key)) return cache.get(key) as T;
  const stored = read(key);
  const value = stored === undefined ? fallback : (stored as T);
  cache.set(key, value);
  return value;
}

function emit(key: string) {
  const set = listeners.get(key);
  if (set) set.forEach((listener) => listener());
}

function subscribeKey(key: string, listener: Listener) {
  let set = listeners.get(key);
  if (!set) {
    set = new Set();
    listeners.set(key, set);
  }
  set.add(listener);

  // Keep other tabs in step: a change there invalidates our cached value.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== key) return;
    cache.delete(key);
    listener();
  };
  window.addEventListener('storage', onStorage);

  return () => {
    set!.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function noopSubscribe() {
  return () => {};
}

/**
 * A drop-in replacement for `useState` that mirrors the value into
 * `localStorage`, so a half-filled form survives a refresh, a crash or a lost
 * connection.
 *
 * The value is read through `useSyncExternalStore`, which the server renders
 * with the default and the client swaps for the stored draft after hydration —
 * no markup mismatch and no setState-in-effect. Pass `enabled: false` to keep
 * the value in memory only, e.g. when editing an existing record rather than
 * composing a new one.
 */
export function usePersistedState<T>(
  key: string,
  initial: T,
  enabled = true,
): [T, (value: T | ((previous: T) => T)) => void] {
  // Freeze the first initial value so array/object defaults keep a stable
  // identity across renders (useSyncExternalStore compares snapshots by ref).
  const [fallback] = useState<T>(initial);
  const [local, setLocal] = useState<T>(fallback);

  const subscribe = useCallback(
    (listener: Listener) => (enabled ? subscribeKey(key, listener) : noopSubscribe()),
    [enabled, key],
  );
  const getSnapshot = useCallback(
    () => (enabled ? snapshot(key, fallback) : fallback),
    [enabled, key, fallback],
  );
  const getServerSnapshot = useCallback(() => fallback, [fallback]);

  const external = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setValue = useCallback(
    (next: T | ((previous: T) => T)) => {
      if (!enabled) {
        setLocal(next);
        return;
      }
      const previous = snapshot(key, fallback);
      const resolved =
        typeof next === 'function' ? (next as (value: T) => T)(previous) : next;
      cache.set(key, resolved);
      try {
        window.localStorage.setItem(key, JSON.stringify(resolved));
      } catch {
        /* storage full or unavailable — persistence is best-effort */
      }
      emit(key);
    },
    [enabled, key, fallback],
  );

  return [enabled ? external : local, setValue];
}

/** Remove every saved draft under a prefix, e.g. after a successful submit. */
export function clearPersistedState(prefix: string) {
  try {
    const keys: string[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key && key.startsWith(prefix)) keys.push(key);
    }
    keys.forEach((key) => {
      window.localStorage.removeItem(key);
      cache.delete(key);
    });
  } catch {
    /* storage unavailable — nothing to clear */
  }
}
