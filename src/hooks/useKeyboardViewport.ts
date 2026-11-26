import { useEffect } from 'react';

export function useKeyboardViewport(enabled: boolean) {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!enabled || !viewport) return;
    const root = document.documentElement;
    let baseline = viewport.height;
    let width = viewport.width;
    let open = false;
    let frame = 0;
    function clear() {
      delete root.dataset.aiKeyboard;
      root.style.removeProperty('--ai-visible-height');
      root.style.removeProperty('--ai-visible-top');
    }
    function update() {
      const field = document.activeElement;
      const editing = field instanceof HTMLElement && !!field.closest('.ai-studio-shell') &&
        field.matches('textarea, input:is(:not([type]),[type=text],[type=email],[type=password],[type=search],[type=url],[type=number]), [contenteditable=true]');
      if (viewport!.scale !== 1) { open = false; clear(); return; }
      if (Math.abs(width - viewport!.width) > 40) {
        width = viewport!.width;
        baseline = viewport!.height;
      }
      open = (editing || open) && Math.max(baseline, root.clientHeight) - viewport!.height > 100;
      if (open) {
        root.dataset.aiKeyboard = 'open';
        root.style.setProperty('--ai-visible-height', Math.floor(viewport!.height) + 'px');
        root.style.setProperty('--ai-visible-top', Math.round(viewport!.offsetTop) + 'px');
      } else {
        clear();
        if (!editing) baseline = viewport!.height;
      }
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    }
    viewport.addEventListener('resize', schedule);
    viewport.addEventListener('scroll', schedule);
    document.addEventListener('focusin', schedule);
    document.addEventListener('focusout', schedule);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener('resize', schedule);
      viewport.removeEventListener('scroll', schedule);
      document.removeEventListener('focusin', schedule);
      document.removeEventListener('focusout', schedule);
      clear();
    };
  }, [enabled]);
}
