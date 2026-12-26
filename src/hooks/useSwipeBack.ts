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

declare global { interface Window { violaBack?: () => boolean } }

/** A tool that is already closing is still on the page for its animation. */
const closing = (element: Element) => Boolean(element.closest('.tool-motion-layer') && element.ownerDocument.querySelector('.workspace-tools-content:not([inert])'));
const shown = (element: Element) => element.getClientRects().length > 0 && !closing(element);
const DIALOGS = '[role="dialog"][aria-modal="true"], dialog[open], .modal, .calendar-day-sheet, #ai-chat-settings';
/** A window that would not close must not catch every Back for ever. */
let stuck: Element | undefined;

/** The first visible Back, Close or Exit button. */
export function backButton(root: ParentNode) {
  return Array.from(root.querySelectorAll<HTMLButtonElement>('[data-workspace-back], button[aria-label^="Back"], button[aria-label^="Close"], button[aria-label^="Exit"]'))
    .find(button => !button.disabled && shown(button));
}

/** Closes the window on top of a page through its own button or its Escape handler. False: no window is open. */
export function closeTopWindow(doc: Document): boolean {
  const dialog = Array.from(doc.querySelectorAll(DIALOGS)).filter(shown).at(-1);
  if (!dialog) {
    // The small Calendar menu above the navigation bar closes with Escape.
    if (!doc.querySelector('nav[data-appearance-shell="navigation"][data-menu-open="true"]')) return false;
    doc.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    return true;
  }
  const escape = () => {
    const View = doc.defaultView as (Window & typeof globalThis) | null;
    if (!View) return;
    const from = dialog.contains(doc.activeElement) ? doc.activeElement! : dialog;
    from.dispatchEvent(new View.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  };
  // Stories close one page at a time: the open sheet first, then the player or camera.
  if (dialog.closest('.st-viewer, .st-stage')) { escape(); return true; }
  if (dialog.id === 'ai-chat-settings') { doc.querySelector<HTMLButtonElement>('[aria-controls="ai-chat-settings"][aria-expanded="true"]')?.click(); return true; }
  const button = backButton(dialog);
  if (button) { button.click(); return true; }
  if (stuck === dialog) return false;
  stuck = dialog; escape();
  return true;
}

/** One step back, for a swipe from the edge and for Android's Back (the app calls window.violaBack). False: already at the start. */
export function useSwipeBack(goBack: (frame?: HTMLIFrameElement) => boolean) {
  const callback = useRef(goBack);
  callback.current = goBack;
  useEffect(() => {
    const back = () => callback.current(Array.from(document.querySelectorAll<HTMLIFrameElement>('main iframe')).filter(frame => shown(frame) && !frame.closest('[inert]')).at(-1));
    window.violaBack = back;
    return () => { if (window.violaBack === back) delete window.violaBack; };
  }, []);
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
