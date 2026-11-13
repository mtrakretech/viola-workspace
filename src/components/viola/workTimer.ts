export function workTimerProgress(seconds: number | undefined) {
  const safe = typeof seconds === 'number' && Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  return { progress: Math.min(safe / (8 * 3600), 1), overtime: safe >= 8.5 * 3600 };
}
export function formatWorkTimer(seconds: number) {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return Math.floor(safe / 3600) + ':' + String(Math.floor(safe % 3600 / 60)).padStart(2, '0') + ':' + String(safe % 60).padStart(2, '0');
}

export function elapsedWorkSeconds(seconds: number | undefined, running: boolean, updatedAt: number, now: number) {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return undefined;
  return Math.floor(seconds) + (running ? Math.max(0, Math.floor((now - updatedAt) / 1000)) : 0);
}
