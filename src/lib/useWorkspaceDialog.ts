import { useEffect, useRef, type RefObject } from 'react';

export function useWorkspaceDialog(ref: RefObject<HTMLElement | null>, active: boolean, close?: () => void) {
  const callback = useRef(close);
  callback.current = close;
  useEffect(() => {
    const panel = ref.current;
    if (!active || !panel) return;
    const owner = panel.closest<HTMLElement>('.workspace-centered-overlay') ?? panel;
    // The role editor is inside a same-origin frame; mark only that frame while open.
    let roleFrame: Element | null = null;
    if (panel.classList.contains('workspace-role-modal')) {
      try { roleFrame = window.frameElement; } catch { /* Standalone or cross-origin view. */ }
      roleFrame?.setAttribute('data-role-editor-open', 'true');
    }
    const viewport = window.visualViewport;
    const trigger = document.activeElement;
    const resize = () => {
      owner.style.setProperty('--modal-viewport-height', viewport ? viewport.height + 'px' : '100dvh');
      owner.style.setProperty('--modal-viewport-top', (viewport?.offsetTop ?? 0) + 'px');
    };
    resize();
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    const controls = () => [...panel.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], summary')].filter(el => el.tabIndex >= 0 && el.getClientRects().length > 0);
    if (callback.current) (panel.querySelector<HTMLElement>('.workspace-editor-close') ?? controls()[0])?.focus({ preventScroll: true });
    const keys = (event: KeyboardEvent) => {
      if (!callback.current || event.defaultPrevented) return;
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); callback.current(); }
      if (event.key === 'Tab') {
        const items = controls();
        const end = event.shiftKey ? items[0] : items.at(-1);
        if (document.activeElement === end || !panel.contains(document.activeElement)) {
          event.preventDefault(); (event.shiftKey ? items.at(-1) : items[0])?.focus();
        }
      }
    };
    panel.addEventListener('keydown', keys);
    return () => {
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
      panel.removeEventListener('keydown', keys);
      roleFrame?.removeAttribute('data-role-editor-open');
      if (callback.current && trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [ref, active]);
}
