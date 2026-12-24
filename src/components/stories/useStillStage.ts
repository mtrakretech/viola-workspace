import { useLayoutEffect } from 'react';
import { appKeyboard, keepWhole } from './appKeyboard';

const WRITES = 'textarea,[contenteditable=true],input:not([type=range],[type=checkbox],[type=color],[type=file])';

const KEYBOARD = 'viola.keyboard.';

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
    let width = 0; let height = 0; let timer = 0; let frame = 0; let told = ''; let coming = 0; let shown = 0;
    const writing = () => Boolean(item.contains(document.activeElement) && document.activeElement?.matches(WRITES));
    const keep = () => { height = window.innerHeight; width = window.innerWidth; item.style.setProperty('--st-screen', `${height}px`); };
    const last = () => { try { return Number(localStorage.getItem(KEYBOARD + width)) || Math.round(window.screen.height * .42); } catch { return 0; } };
    const settled = () => { coming = 0; cover(); };
    const cover = () => {
      const bottom = item.offsetTop + item.offsetHeight;
      const top = view?.offsetTop ?? 0;
      const gap = Math.max(bottom - (view?.height ?? window.innerHeight), appKeyboard());
      const real = writing() && gap > 60 && (view?.scale ?? 1) < 1.05 ? Math.round(gap) : 0;
      // On its way: the place it had last time is made free at once, not after it has arrived. It also keeps the
      // browser from sliding the page up to look for the field. It is held until the keyboard stands still.
      const keyboard = writing() && coming ? Math.max(real, last()) : real;
      if (real && coming && real !== shown) { window.clearTimeout(coming); coming = window.setTimeout(settled, 220); }
      // Put away with the phone's Back button: the message box lets go too, and the story plays on.
      if (shown && !real && !coming && writing() && document.activeElement?.closest('.st-reply')) window.setTimeout(() => { if (item.contains(document.activeElement)) (document.activeElement as HTMLElement).blur(); });
      shown = real;
      if (real && !coming) try { localStorage.setItem(KEYBOARD + width, String(real)); } catch { /* Only a shortcut. */ }
      // Where the browser does slide the page, the story goes along with it, so its top stays in sight.
      const pan = real ? `0 ${Math.round(top)}px` : '';
      if (item.style.translate !== pan) item.style.translate = pan;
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
    const expect = () => { if (!touch || !writing()) return; window.clearTimeout(coming); coming = window.setTimeout(settled, 900); cover(); };
    const soon = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    measure();
    const release = keepWhole(cover);
    window.addEventListener('resize', measure); view?.addEventListener('resize', measure); view?.addEventListener('scroll', measure);
    item.addEventListener('focusin', expect); item.addEventListener('focusin', soon); item.addEventListener('focusout', soon);
    return () => {
      release(); item.style.translate = ''; window.clearTimeout(timer); window.clearTimeout(coming); cancelAnimationFrame(frame);
      item.removeEventListener('focusin', expect);
      window.removeEventListener('resize', measure); view?.removeEventListener('resize', measure); view?.removeEventListener('scroll', measure);
      item.removeEventListener('focusin', soon); item.removeEventListener('focusout', soon);
    };
  }, [stage]);
}
