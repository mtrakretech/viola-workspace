import { useLayoutEffect } from 'react';

const WRITES = 'textarea,[contenteditable=true],input:not([type=range],[type=checkbox],[type=color],[type=file])';

/**
 * The keyboard slides over the story, as on Instagram, instead of squeezing it. Some phones make the whole page shorter
 * for the keyboard, others only cover it: the story keeps the height it had, and what must stay visible is told how
 * much is covered, measured from the bottom of the stage (--st-keyboard), the picture (--st-covered) and the bar (--st-lift).
 */
export function useStillStage(stage: React.RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const item = stage.current; const view = window.visualViewport;
    if (!item) return;
    const touch = window.matchMedia('(pointer: coarse)').matches;
    let width = 0; let height = 0; let timer = 0; let frame = 0; let told = '';
    const writing = () => Boolean(item.contains(document.activeElement) && document.activeElement?.matches(WRITES));
    const keep = () => { height = window.innerHeight; width = window.innerWidth; item.style.setProperty('--st-screen', `${height}px`); };
    const cover = () => {
      const bottom = item.offsetTop + item.offsetHeight;
      const gap = bottom - (view ? view.offsetTop + view.height : window.innerHeight);
      const keyboard = writing() && gap > 60 && (view?.scale ?? 1) < 1.05 ? Math.round(gap) : 0;
      const over = (name: string) => { const part = item.querySelector<HTMLElement>(name); return Math.max(0, keyboard - (part ? item.offsetHeight - part.offsetTop - part.offsetHeight : 0)); };
      const covered = over('.st-frame'); const lift = over('.st-bar');
      if (told === `${keyboard} ${covered}`) return;
      told = `${keyboard} ${covered}`;
      item.style.setProperty('--st-keyboard', `${keyboard}px`); item.style.setProperty('--st-covered', `${covered}px`); item.style.setProperty('--st-lift', `${lift}px`);
    };
    const measure = () => {
      window.clearTimeout(timer);
      if (window.innerWidth !== width || window.innerHeight > height || !touch) keep();
      // Shorter without the keyboard: a real change, unless the keyboard is only just leaving.
      else if (window.innerHeight < height && !writing()) timer = window.setTimeout(() => { if (!writing()) { keep(); cover(); } }, 450);
      cover();
    };
    const soon = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('resize', measure); view?.addEventListener('resize', measure); view?.addEventListener('scroll', measure);
    item.addEventListener('focusin', soon); item.addEventListener('focusout', soon);
    return () => {
      window.clearTimeout(timer); cancelAnimationFrame(frame);
      window.removeEventListener('resize', measure); view?.removeEventListener('resize', measure); view?.removeEventListener('scroll', measure);
      item.removeEventListener('focusin', soon); item.removeEventListener('focusout', soon);
    };
  }, [stage]);
}
