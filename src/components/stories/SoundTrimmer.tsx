import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { haptic } from '../../lib/navigationHaptics';

const SECOND = 9; // pixels
const EDGE = 26; // pixels from the side where the wave starts to move along
const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** The song's wave with the part that plays in a frame. Only the frame moves; at the side it takes the wave along. */
export function SoundTrimmer({ wave, seconds, start, plays, onChange }: { wave?: number[]; seconds: number; start: number; plays: number; onChange: (start: number) => void }) {
  const strip = useRef<HTMLDivElement>(null);
  const [moving, setMoving] = useState<number | null>(null);
  const grip = useRef<{ id: number; x: number; scroll: number; nowX: number; frame: number } | null>(null);
  const shown = moving ?? start; const end = shown + plays; const width = seconds * SECOND;
  const limit = (value: number) => Math.round(Math.max(0, Math.min(seconds - plays, value)) * 10) / 10;

  // Whatever was chosen stands in the middle.
  const first = useRef(true);
  useLayoutEffect(() => {
    const item = strip.current; if (!item || grip.current) return;
    item.scrollTo({ left: (start + plays / 2) * SECOND - item.clientWidth / 2, behavior: first.current ? 'auto' : 'smooth' }); first.current = false;
  }, [start, plays]);
  useLayoutEffect(() => () => cancelAnimationFrame(grip.current?.frame ?? 0), []);

  const bars = useMemo(() => Array.from({ length: Math.ceil(seconds * 2) }, (_, index) => {
    const half = Math.max(1.5, (wave?.[index] ?? 0) * .17); const x = (index + .5) * SECOND / 2;
    return `M${x} ${(21 - half).toFixed(1)}V${(21 + half).toFixed(1)}`;
  }).join(''), [wave, seconds]);

  const place = () => { const held = grip.current!; return limit(start + (held.nowX - held.x + strip.current!.scrollLeft - held.scroll) / SECOND); };
  const down = (event: React.PointerEvent) => {
    if (event.button || grip.current) return;
    event.currentTarget.setPointerCapture(event.pointerId); haptic();
    // Stops the wave when it is still on its way to the middle.
    strip.current!.scrollTo({ left: strip.current!.scrollLeft, behavior: 'instant' });
    const held = { id: event.pointerId, x: event.clientX, scroll: strip.current!.scrollLeft, nowX: event.clientX, frame: 0 };
    grip.current = held; setMoving(start);
    let last = performance.now(); let slid = held.scroll; // kept apart, as some browsers round scrollLeft
    const step = (clock: number) => {
      const item = strip.current; if (!item || grip.current !== held) return;
      const passed = Math.max(0, Math.min(100, clock - last)); last = clock;
      // The frame's own end at the side counts, not the finger inside it.
      const now = place(); const left = now * SECOND - item.scrollLeft; const right = left + plays * SECOND;
      const speed = held.nowX < held.x && left < EDGE ? -1 : held.nowX > held.x && right > item.clientWidth - EDGE ? 1 : 0;
      if (speed) { slid += speed * passed * .3; item.scrollLeft = slid; setMoving(place()); } else slid = item.scrollLeft;
      held.frame = requestAnimationFrame(step);
    };
    held.frame = requestAnimationFrame(step);
  };
  const move = (event: React.PointerEvent) => { if (grip.current?.id === event.pointerId) { grip.current.nowX = event.clientX; setMoving(place()); } };
  const up = (event: React.PointerEvent) => {
    const held = grip.current; if (held?.id !== event.pointerId) return;
    const next = place(); cancelAnimationFrame(held.frame); grip.current = null; setMoving(null);
    if (next !== start) onChange(next);
  };
  const keys = (event: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key]; if (!step) return;
    event.preventDefault(); event.stopPropagation(); onChange(limit(start + step));
  };
  return <div className="st-trimmer"><h3>Part that plays <b>{time(shown)} – {time(end)} ({Math.round(plays)}s)</b></h3>
    <div ref={strip} className="st-strip"><div style={{ width }}>
      <svg width={width} height={42} aria-hidden="true"><path d={bars} /></svg>
      <svg className="is-chosen" width={width} height={42} aria-hidden="true" style={{ clipPath: `inset(0 ${width - end * SECOND}px 0 ${shown * SECOND}px)` }}><path d={bars} /></svg>
      <div className="st-part" style={{ left: shown * SECOND, width: plays * SECOND }} role="slider" tabIndex={0} aria-label="Part that plays" aria-valuemin={0} aria-valuemax={Math.round(seconds - plays)} aria-valuenow={Math.round(shown)} aria-valuetext={`${time(shown)} to ${time(end)}`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys}><i /><i /></div>
      {Array.from({ length: Math.floor(seconds / 10) + 1 }, (_, index) => <small key={index} style={{ left: index * 10 * SECOND }}>{time(index * 10)}</small>)}
    </div></div></div>;
}
