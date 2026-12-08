import { useSyncExternalStore } from 'react';

const preferenceKey = 'viola.snow-mode';
const changed = 'viola:snow-mode';
let fallback = true;
export function isSnowSeason(date = new Date()) {
  return date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 7);
}
export function isSnowModeEnabled() {
  if (!isSnowSeason()) return false;
  try { return window.localStorage.getItem(preferenceKey) !== 'off'; }
  catch { return fallback; }
}
export function setSnowMode(enabled: boolean) {
  fallback = enabled;
  try { window.localStorage.setItem(preferenceKey, enabled ? 'on' : 'off'); } catch { /* Private browsing. */ }
  window.dispatchEvent(new Event(changed));
}
function subscribe(notify: () => void) {
  const storage = (e: StorageEvent) => { if (!e.key || e.key === preferenceKey) notify(); };
  window.addEventListener(changed, notify);
  window.addEventListener('storage', storage);
  window.addEventListener('focus', notify);
  return () => { window.removeEventListener(changed, notify); window.removeEventListener('storage', storage); window.removeEventListener('focus', notify); };
}
export function useSnowMode() { return useSyncExternalStore(subscribe, isSnowModeEnabled, () => false); }
