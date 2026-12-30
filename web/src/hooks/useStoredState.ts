import { useState } from "react";

const PREFIX = "aleph.viewSettings.";

/** The name a view-settings key has in localStorage, as a `storage` event says it. */
export const storedKey = (key: string) => PREFIX + key;

/**
 * Guarded localStorage JSON read for a view-settings key. Returns `undefined` when absent,
 * unreadable, or corrupt — persistence is best-effort and must never break a page. Shared by
 * [useStoredState] and `usePagedSort`'s paging persistence.
 */
export function readStoredJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(storedKey(key));
    return raw == null ? undefined : (JSON.parse(raw) as unknown);
  } catch {
    return undefined;
  }
}

/** Guarded localStorage JSON write for a view-settings key (best-effort, errors swallowed). */
export function writeStoredJson(key: string, value: unknown) {
  try {
    localStorage.setItem(storedKey(key), JSON.stringify(value));
  } catch {
    // Best-effort persistence only.
  }
}

/**
 * A `useState` that persists to localStorage (under `aleph.viewSettings.<key>`) and restores
 * on mount, so a list view's filters survive navigation and reloads. `isValid` guards against
 * stale or corrupt stored values — anything failing it falls back to `initial`.
 */
export function useStoredState<T>(key: string, initial: T, isValid: (v: unknown) => boolean): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => {
    const stored = readStoredJson(key);
    return stored !== undefined && isValid(stored) ? (stored as T) : initial;
  });

  function set(next: T) {
    setValue(next);
    writeStoredJson(key, next);
  }

  return [value, set];
}

/** Validator for plain string state (the text filters). */
export const isString = (v: unknown): v is string => typeof v === "string";

/** Validator for plain boolean state (e.g. the FilterPanel open flag). */
export const isBoolean = (v: unknown): v is boolean => typeof v === "boolean";

/** Validator for a list of strings (the values a chip row has switched off). */
export const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isString);
