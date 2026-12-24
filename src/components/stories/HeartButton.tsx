import { useEffect, useRef, useState } from 'react';
import { Heart } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { evenSize } from './stories';
import { useLeaving } from './useLeaving';

/** The heart. A tap opens the emojis; holding it and sliding to one chooses it when the finger is lifted. */
export function HeartButton({ emojis, chosen, onReact, onPicking }: { emojis: string[]; chosen?: string | null; onReact: (emoji: string, from?: HTMLElement, always?: boolean) => void; onPicking: (value: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const [over, setOver] = useState<number | null>(null);
  const [row, gone] = useLeaving(open);
  const heart = useRef<HTMLButtonElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number; wasOpen: boolean; slid: boolean; over: number | null } | null>(null);
  const show = (value: boolean) => { setOpen(value); setOver(null); onPicking(value); };
  const close = useRef(show); close.current = show;

  useEffect(() => () => close.current(false), []);
  useEffect(() => {
    if (!open) return;
    // A touch anywhere else only puts the emojis away; it must not change the story as well.
    const away = (event: PointerEvent) => {
      const target = event.target as Node;
      if (heart.current?.contains(target) || bar.current?.contains(target)) return;
      event.stopPropagation(); close.current(false);
    };
    const escape = (event: KeyboardEvent) => { if (event.key !== 'Escape') return; event.preventDefault(); event.stopImmediatePropagation(); close.current(false); heart.current?.focus(); };
    window.addEventListener('pointerdown', away, true); window.addEventListener('keydown', escape, true);
    return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', escape, true); };
  }, [open]);

  const only = emojis.length < 2;
  const toggle = () => { haptic(); if (only) onReact(chosen ?? emojis[0], heart.current!); else show(!open); };
  /** The emoji above or beside the finger. Back on the heart means none. */
  const under = (x: number, y: number) => {
    const area = bar.current?.getBoundingClientRect(); const own = heart.current!.getBoundingClientRect();
    if (!area || y < area.top - 80 || y > own.bottom + 40 || x < area.left - 16 || x > area.right + 16) return null;
    if (y >= own.top && x >= own.left && x <= own.right) return null;
    return Math.min(emojis.length - 1, Math.max(0, Math.floor((x - area.left) / area.width * emojis.length)));
  };
  const down = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button || only) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    press.current = { x: event.clientX, y: event.clientY, wasOpen: open, slid: false, over: null };
    if (!open) { haptic(); show(true); }
  };
  const slide = (event: React.PointerEvent) => {
    const start = press.current;
    if (!start) return;
    if (!start.slid && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 10) return;
    start.slid = true;
    const next = under(event.clientX, event.clientY);
    if (next === start.over) return;
    start.over = next; setOver(next); if (next !== null) haptic();
  };
  const up = (event: React.PointerEvent) => {
    const start = press.current; press.current = null;
    if (!start) return;
    if (event.type === 'pointerup' && start.over !== null) { onReact(emojis[start.over], bar.current?.children[start.over] as HTMLElement, true); show(false); return; }
    // A tap leaves the emojis open to choose from; a second tap, or a slide that ended nowhere, puts them away.
    if (start.wasOpen || start.slid) show(false);
  };

  return <>
    {row && <div ref={bar} className={`st-choices${gone ? ' is-gone' : ''}`} inert={gone} role="group" aria-label="Choose a reaction">
      {emojis.map((emoji, index) => <button key={emoji} type="button" className={`st-choice${over === index ? ' is-over' : ''}`} style={{ animationDelay: `${index * 28}ms` }} aria-pressed={chosen === emoji} aria-label={`React ${emoji}`}
        onClick={event => { onReact(emoji, event.currentTarget); show(false); }}><i style={{ fontSize: `${evenSize(emoji)}em` }}>{emoji}</i></button>)}</div>}
    <button ref={heart} type="button" className="st-icon st-like" aria-label={only ? (chosen ? 'Remove like' : 'Like') : 'React'} aria-pressed={Boolean(chosen)} aria-expanded={only ? undefined : open}
      onPointerDown={down} onPointerMove={slide} onPointerUp={up} onPointerCancel={up} onContextMenu={event => event.preventDefault()}
      // Fingers and mice are handled above; this is for the keyboard and screen readers.
      onClick={event => { if (only || event.detail === 0) toggle(); }}>
      {chosen && !chosen.startsWith('❤') ? <span>{chosen}</span> : <Heart size={24} strokeWidth={1.75} />}</button>
  </>;
}
