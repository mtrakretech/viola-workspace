import { useEffect } from 'react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import type { WorkspaceAccount } from '../../lib/workspace-access';

const IDLE_LIMIT = 5 * 60_000;
const HEARTBEAT_INTERVAL = 60_000;

function createSourceId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
    const value = Math.random() * 16 | 0;
    return (char === 'x' ? value : (value & 3 | 8)).toString(16);
  });
}

export function WorkspaceActivityHeartbeat({ account }: { account: WorkspaceAccount | null }) {
  useEffect(() => {
    if (!account) return;
    const source = createSourceId();
    let lastActivity = Date.now();
    let alive = true;
    let busy = false;
    let queued: { active: boolean; flush: boolean } | null = null;
    let idleScheduledFor = 0;
    let idle = false;
    const send = (active: boolean, flush = false) => {
      if (!alive) return;
      if (busy) { queued = { active, flush }; return; }
      busy = true;
      void workspaceRequest('activity/heartbeat', { active, flush, source }).catch(() => {}).finally(() => {
        busy = false;
        if (queued !== null) { const next = queued; queued = null; send(next.active, next.flush); }
      });
    };
    const isActive = () => document.visibilityState === 'visible' && Date.now() - lastActivity <= IDLE_LIMIT;
    let idleTimeout = 0;
    const scheduleIdle = () => {
      window.clearTimeout(idleTimeout);
      idleScheduledFor = lastActivity + IDLE_LIMIT;
      idleTimeout = window.setTimeout(() => {
        idleTimeout = 0;
        if (document.visibilityState !== 'visible') return;
        if (Date.now() - lastActivity >= IDLE_LIMIT) { idle = true; send(false, true); }
        else scheduleIdle();
      }, Math.max(0, idleScheduledFor - Date.now()) + 10);
    };
    const touch = () => {
      lastActivity = Date.now();
      if (idle && document.visibilityState === 'visible') { idle = false; send(true); }
      // Avoid repeatedly allocating timers during high-frequency pointer movement.
      if (!idleTimeout || lastActivity + IDLE_LIMIT - idleScheduledFor >= 30_000) scheduleIdle();
    };
    const attachDocument = (target: Document) => {
      target.addEventListener('pointerdown', touch, { passive: true });
      target.addEventListener('pointermove', touch, { passive: true });
      target.addEventListener('keydown', touch, { passive: true });
      target.addEventListener('input', touch, { passive: true });
      target.addEventListener('scroll', touch, { passive: true, capture: true });
      target.addEventListener('touchstart', touch, { passive: true });
      return () => {
        target.removeEventListener('pointerdown', touch);
        target.removeEventListener('pointermove', touch);
        target.removeEventListener('keydown', touch);
        target.removeEventListener('input', touch);
        target.removeEventListener('scroll', touch, true);
        target.removeEventListener('touchstart', touch);
      };
    };
    const frameBindings = new Map<HTMLIFrameElement, { detachDocument: (() => void) | null; onLoad: () => void }>();
    const registerFrame = (frame: HTMLIFrameElement) => {
      if (frameBindings.has(frame)) return;
      const binding = { detachDocument: null as (() => void) | null, onLoad: () => {} };
      binding.onLoad = () => {
        binding.detachDocument?.();
        binding.detachDocument = null;
        try { if (frame.contentDocument) binding.detachDocument = attachDocument(frame.contentDocument); }
        catch { /* Cross-origin frames cannot be observed; top-level activity still works. */ }
      };
      frameBindings.set(frame, binding);
      frame.addEventListener('load', binding.onLoad);
      binding.onLoad();
    };
    const scanFrames = () => {
      const current = new Set(document.querySelectorAll('iframe'));
      current.forEach(registerFrame);
      frameBindings.forEach((binding, frame) => {
        if (current.has(frame)) return;
        frame.removeEventListener('load', binding.onLoad);
        binding.detachDocument?.();
        frameBindings.delete(frame);
      });
    };
    const observer = new MutationObserver(scanFrames);
    const stopDocument = attachDocument(document);
    scanFrames();
    observer.observe(document.documentElement, { childList: true, subtree: true });
    const visibility = () => {
      if (document.visibilityState !== 'visible') { window.clearTimeout(idleTimeout); send(false, true); }
      else { lastActivity = Date.now(); idle = false; scheduleIdle(); send(true); }
    };
    const heartbeat = () => send(isActive());
    scheduleIdle();
    send(isActive());
    const interval = window.setInterval(heartbeat, HEARTBEAT_INTERVAL);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      alive = false;
      observer.disconnect();
      stopDocument();
      frameBindings.forEach((binding, frame) => { frame.removeEventListener('load', binding.onLoad); binding.detachDocument?.(); });
      frameBindings.clear();
      window.clearInterval(interval);
      window.clearTimeout(idleTimeout);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [account?.id, account?.accountType]);

  return null;
}
