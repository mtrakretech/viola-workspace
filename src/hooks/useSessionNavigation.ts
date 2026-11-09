import { useEffect, useState } from 'react';

/** Restore navigation within this browser tab without storing page content. */
export function useSessionNavigation<T extends string>(key: string, fallback: T, allowed: readonly T[]) {
  const [value, setValue] = useState<T>(() => {
    try {
      const linked = key === 'viola_active_tab' ? new URLSearchParams(window.location.search).get('tab') : null;
      if (linked && allowed.includes(linked as T)) return linked as T;
      const saved = sessionStorage.getItem(key);
      if (saved && allowed.includes(saved as T)) return saved as T;
    } catch { /* Storage can be unavailable in private browsing. */ }
    return fallback;
  });
  useEffect(() => {
    try { sessionStorage.setItem(key, value); } catch { /* Navigation still works for this session. */ }
  }, [key, value]);
  return [value, setValue] as const;
}

export function useOptionalSessionNavigation(key: string, initial: string | null = null, allowed?: readonly string[]) {
  const [value, setValue] = useState<string | null>(() => {
    if (initial) return initial;
    try {
      const saved = sessionStorage.getItem(key);
      if (saved && (!allowed || allowed.includes(saved))) return saved;
    } catch { /* Storage may be unavailable. */ }
    return null;
  });
  useEffect(() => {
    try { if (value) sessionStorage.setItem(key, value); else sessionStorage.removeItem(key); } catch { /* Storage may be unavailable. */ }
  }, [key, value]);
  return [value, setValue] as const;
}
