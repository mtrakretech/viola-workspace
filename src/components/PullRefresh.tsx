import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { RefreshCw } from 'lucide-react';
import { haptic } from '../lib/navigationHaptics';

const FAR = 72;
const WRITES = 'input,textarea,select,[contenteditable=true]';
const KEEP = 'input[type=range],[role=dialog],.workspace-dialog,.leaflet-container';

/**
 * Pull Home down from its top, as in Chrome, and the whole app loads again. Home lives in its own frame, so the finger is
 * followed there and on the shell's header. Nothing is drawn or listened to until a finger goes down.
 */
export function PullRefresh({ onOffline }: { onOffline: () => void }) {
  const mark = useRef<HTMLDivElement>(null);
  const offline = useRef(onOffline); offline.current = onOffline;
  useEffect(() => {
    let from: { x: number; y: number } | null = null; let pulling = false; let far = 0; let busy = false;
    const show = (distance: number, settle: boolean) => {
      const item = mark.current; if (!item) return;
      item.style.transition = settle ? 'transform .2s ease-out, opacity .2s' : 'none';
      item.style.transform = `translate(-50%,${distance - 52}px)`; item.style.opacity = String(Math.min(1, distance / 40));
      (item.firstElementChild as SVGElement).style.transform = `rotate(${distance * 3.4}deg)`;
      item.classList.toggle('is-ready', distance >= FAR);
    };
    /** Only when nothing under the finger can still scroll up. */
    const atTop = (target: Element) => {
      const view = target.ownerDocument.defaultView!;
      if ((target.ownerDocument.scrollingElement?.scrollTop ?? 0) > 0) return false;
      for (let item: Element | null = target; item; item = item.parentElement) if (item.scrollTop > 0 && /auto|scroll/.test(view.getComputedStyle(item).overflowY)) return false;
      return true;
    };
    const pages = new Set<Document>();
    const start = (event: TouchEvent) => {
      from = null; pulling = false;
      const target = event.target as Element;
      if (busy || event.touches.length > 1 || !target.closest || target.closest(KEEP)) return;
      if (document.querySelector('.viola-intro,.st-viewer') || target.ownerDocument.querySelector('[role=dialog],[aria-modal=true]') || !atTop(target)) return;
      // Never while someone writes, and from the header only when Home itself is at its top.
      if ([...pages].some(page => page.activeElement?.matches(WRITES) || (page.scrollingElement?.scrollTop ?? 0) > 0)) return;
      from = { x: event.touches[0].screenX, y: event.touches[0].screenY };
    };
    const move = (event: TouchEvent) => {
      if (!from) return;
      const dx = event.touches[0].screenX - from.x; const dy = event.touches[0].screenY - from.y;
      if (event.touches.length > 1) { from = null; if (pulling) show(0, true); pulling = false; return; }
      if (!pulling) {
        if (Math.hypot(dx, dy) < 8) return;
        // Up, or sideways through the stories: the page scrolls as usual.
        if (dy <= 0 || Math.abs(dx) > dy * .8) { from = null; return; }
        pulling = true; far = 0;
      }
      if (event.cancelable) event.preventDefault();
      const next = Math.min(110, Math.max(0, dy - 8) * .5);
      if (far < FAR && next >= FAR) haptic();
      far = next; show(far, false);
    };
    const end = (event: TouchEvent) => {
      if (!from || !pulling) { from = null; return; }
      from = null; pulling = false;
      if (event.type !== 'touchend' || far < FAR) { show(0, true); return; }
      if (!navigator.onLine) { show(0, true); offline.current(); return; }
      busy = true; show(FAR, true); mark.current?.classList.add('is-loading');
      // One turn of the icon first, so it is clear that something happens.
      window.setTimeout(() => window.location.reload(), 350);
    };
    const follow = (page: Document) => { page.addEventListener('touchstart', start, { passive: true }); page.addEventListener('touchmove', move, { passive: false }); page.addEventListener('touchend', end); page.addEventListener('touchcancel', end); };
    const leave = (page: Document) => { page.removeEventListener('touchstart', start); page.removeEventListener('touchmove', move); page.removeEventListener('touchend', end); page.removeEventListener('touchcancel', end); };
    const find = () => {
      const now = new Set<Document>([document]);
      document.querySelectorAll('iframe').forEach(frame => { try { if (frame.contentWindow?.location.pathname === '/clients-calendar/dashboard' && frame.contentDocument) now.add(frame.contentDocument); } catch { /* Another origin. */ } });
      pages.forEach(page => { if (!now.has(page)) { leave(page); pages.delete(page); } });
      now.forEach(page => { if (!pages.has(page)) { follow(page); pages.add(page); } });
    };
    find();
    document.addEventListener('load', find, true); // Frames announce their load only in the capture phase.
    return () => { document.removeEventListener('load', find, true); pages.forEach(leave); };
  }, []);
  return createPortal(<div ref={mark} className="pull-refresh" aria-hidden="true"><RefreshCw size={20} strokeWidth={2.4} /></div>, document.body);
}
