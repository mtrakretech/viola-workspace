import { useEffect, useRef } from 'react';

function onEdgeSwipe(doc: Document, goBack: () => void) {
  let start: { x: number; y: number; id: number; time: number } | undefined;
  const begin = (event: TouchEvent) => {
    start = undefined;
    const touch = event.touches[0];
    if (event.touches.length !== 1 || touch.clientX > 32) return;
    if ((event.target as Element | null)?.closest?.('input, textarea, select, [contenteditable], [data-no-swipe-back], canvas')) return;
    start = { x: touch.clientX, y: touch.clientY, id: touch.identifier, time: Date.now() };
  };
  const cancel = () => { start = undefined; };
  const end = (event: TouchEvent) => {
    const origin = start;
    cancel();
    if (!origin || event.touches.length || Date.now() - origin.time > 800) return;
    const touch = Array.from(event.changedTouches).find(item => item.identifier === origin.id);
    if (!touch) return;
    const dx = touch.clientX - origin.x;
    if (dx >= 72 && Math.abs(touch.clientY - origin.y) < dx * 0.45) goBack();
  };
  doc.addEventListener('touchstart', begin, { passive: true });
  doc.addEventListener('touchend', end, { passive: true });
  doc.addEventListener('touchcancel', cancel);
  return () => {
    doc.removeEventListener('touchstart', begin);
    doc.removeEventListener('touchend', end);
    doc.removeEventListener('touchcancel', cancel);
  };
}

export function useSwipeBack(goBack: (frame?: HTMLIFrameElement) => void) {
  const callback = useRef(goBack);
  callback.current = goBack;
  useEffect(() => {
    const cleanup = onEdgeSwipe(document, () => callback.current());
    const frames = new Map<HTMLIFrameElement, () => void>();
    const attach = (frame: HTMLIFrameElement) => {
      frames.get(frame)?.();
      frames.delete(frame);
      try {
        const doc = frame.contentDocument;
        if (doc) frames.set(frame, onEdgeSwipe(doc, () => callback.current(frame)));
      } catch { /* External embeds retain their own browser navigation. */ }
    };
    const onLoad = (event: Event) => {
      if (event.target instanceof HTMLIFrameElement) attach(event.target);
    };
    const prune = new MutationObserver(() => {
      for (const [frame, dispose] of frames) if (!frame.isConnected) { dispose(); frames.delete(frame); }
    });
    prune.observe(document.body, { childList: true, subtree: true });
    document.querySelectorAll('iframe').forEach(attach);
    document.addEventListener('load', onLoad, true);
    return () => {
      cleanup();
      prune.disconnect();
      document.removeEventListener('load', onLoad, true);
      frames.forEach(dispose => dispose());
    };
  }, []);
}
