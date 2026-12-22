/**
 * Live updates: the server marks every saved change by area (LiveSignal.php). This asks for the marks every
 * three seconds, which costs no database work, and wakes only the parts that show what changed.
 */
type Listener = { areas: string[]; run: () => void };
const listeners = new Set<Listener>();
let known: Record<string, number> | null = null;
let busy = false;
let failures = 0;
let retryAt = 0;

export function onLive(areas: string[], run: () => void): () => void {
  const listener = { areas, run };
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// Apps inside a frame on this address; each reloads its own data.
const FRAMES = /^\/(?:clients-calendar|branding-presentation|monthly-report|logo-brief|bio-link)(?:\/|$)/;

function announce(changed: string[]) {
  listeners.forEach(listener => { if (listener.areas.some(area => changed.includes(area))) listener.run(); });
  document.querySelectorAll('iframe').forEach(frame => {
    try { if (frame.contentWindow && FRAMES.test(frame.contentWindow.location.pathname)) frame.contentWindow.postMessage({ type: 'viola:live', areas: changed }, window.location.origin); } catch { /* Another origin. */ }
  });
}

async function check() {
  if (busy || document.hidden || Date.now() < retryAt) return;
  busy = true;
  try {
    const response = await fetch('/workspace-live', { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error();
    const { areas } = await response.json() as { areas: Record<string, number> };
    const before = known; known = areas; failures = 0;
    const changed = before ? Object.keys(areas).filter(area => areas[area] !== before[area]) : [];
    // Spread out, so the whole team does not ask the server in the same moment.
    if (changed.length) window.setTimeout(() => announce(changed), Math.random() * 1200);
  } catch { failures++; retryAt = Date.now() + Math.min(60000, 3000 * 2 ** failures); } finally { busy = false; }
}

export function startLive(): () => void {
  const now = () => { retryAt = 0; void check(); };
  void check();
  const timer = window.setInterval(check, 3000);
  document.addEventListener('visibilitychange', now);
  window.addEventListener('focus', now);
  window.addEventListener('online', now);
  return () => { known = null; window.clearInterval(timer); document.removeEventListener('visibilitychange', now); window.removeEventListener('focus', now); window.removeEventListener('online', now); };
}
