import { useEffect, useRef } from 'react';
import { calm } from './stories';

/**
 * A page that goes away when it is pulled down from its top. Everything else in it scrolls as usual, and the phone's own
 * "pull to refresh" never starts, which on a short list would take over the whole screen.
 */
export function usePullDown(page: React.RefObject<HTMLElement | null>, onClose: () => void) {
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const item = page.current;
    if (!item) return;
    let from: { x: number; y: number; time: number; list: HTMLElement | null } | null = null; let way: 'pull' | 'still' | 'free' | null = null; let moved = 0; let gone = false;
    const start = (event: TouchEvent) => {
      if (event.touches.length > 1 || gone) return;
      const { clientX: x, clientY: y } = event.touches[0];
      from = { x, y, time: Date.now(), list: (event.target as Element).closest<HTMLElement>('.st-sheet-body') }; way = null; moved = 0;
    };
    const move = (event: TouchEvent) => {
      if (!from || gone) return;
      const dx = event.touches[0].clientX - from.x; const dy = event.touches[0].clientY - from.y;
      if (!way) {
        if (Math.hypot(dx, dy) < 6) return;
        const { list } = from; const scrolls = list && list.scrollHeight > list.clientHeight + 1;
        way = Math.abs(dx) > Math.abs(dy) ? 'free' : dy > 0 && (!scrolls || list.scrollTop <= 0) ? 'pull' : scrolls ? 'free' : 'still';
        if (way === 'pull') item.getAnimations().forEach(animation => animation.finish());
      }
      if (way === 'free') return;
      if (event.cancelable) event.preventDefault();
      if (way === 'pull') { moved = Math.max(0, dy); item.style.transform = `translateY(${moved}px)`; }
    };
    const end = (event: TouchEvent) => {
      if (!from || way !== 'pull') { from = null; return; }
      const fast = moved / (Date.now() - from.time) > .5; from = null; way = null;
      const leave = event.type === 'touchend' && (moved > 120 || (fast && moved > 30));
      const now = item.style.transform; item.style.transform = leave ? 'translateY(100%)' : '';
      const finish = () => { if (leave) close.current(); };
      if (leave) gone = true;
      if (calm()) { finish(); return; }
      item.animate([{ transform: now }, { transform: leave ? 'translateY(100%)' : 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' });
      if (leave) window.setTimeout(finish, 190);
    };
    item.addEventListener('touchstart', start, { passive: true }); item.addEventListener('touchmove', move, { passive: false });
    item.addEventListener('touchend', end); item.addEventListener('touchcancel', end);
    return () => { item.removeEventListener('touchstart', start); item.removeEventListener('touchmove', move); item.removeEventListener('touchend', end); item.removeEventListener('touchcancel', end); };
  }, [page]);
}
