import { useEffect, useRef, useState } from 'react';
import { haptic } from '../../lib/navigationHaptics';
import { limit } from './words';

export type Spot = { x: number; y: number; size: number; turn: number };

/**
 * Moves one thing on a story: drag it, pinch or scroll to size and turn it, drop it on the bin to remove it.
 * The second finger may land anywhere, so small stickers can be pinched too.
 */
export function useMovable<T extends Spot>({ item, spot, sizes, onChange, onTap, onDrop, onRemove }: { item: React.RefObject<HTMLElement | null>; spot: T; sizes: [number, number]; onChange: (spot: T) => void; onTap?: () => void; onDrop?: () => void; onRemove: () => void }) {
  const [dragging, setDragging] = useState(false);
  const [bin, setBin] = useState(false);
  const latest = useRef({ spot, onChange, onTap, onDrop, onRemove }); latest.current = { spot, onChange, onTap, onDrop, onRemove };
  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => release.current?.(), []);

  const onPointerDown = (first: React.PointerEvent) => {
    first.stopPropagation();
    if (first.button || release.current) return;
    const points = new Map([[first.pointerId, { x: first.clientX, y: first.clientY }]]);
    let from = { spot: latest.current.spot, x: first.clientX, y: first.clientY, gap: 0, angle: 0 };
    let moved = false; let over = false;
    const measure = () => { const [a, b] = [...points.values()]; return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI } : { ...a, gap: 0, angle: 0 }; };
    const add = (event: PointerEvent) => {
      if (points.size > 1) return;
      event.stopPropagation(); event.preventDefault();
      points.set(event.pointerId, { x: event.clientX, y: event.clientY });
      moved = true; from = { spot: latest.current.spot, ...measure() };
    };
    const drag = (event: PointerEvent) => {
      const frame = item.current?.closest('.st-media')?.getBoundingClientRect();
      if (!points.has(event.pointerId) || !frame) return;
      points.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const now = measure();
      if (!moved && Math.hypot(now.x - from.x, now.y - from.y) < 6) return;
      moved = true; setDragging(true);
      let x = from.spot.x + (now.x - from.x) / frame.width * 100; const y = from.spot.y + (now.y - from.y) / frame.height * 100;
      if (Math.abs(x - 50) < 1.5) { if (Math.abs(latest.current.spot.x - 50) >= .1) haptic(); x = 50; }
      let turn = from.spot.turn + (from.gap ? now.angle - from.angle : 0);
      if (Math.abs((((turn + 45) % 90) + 90) % 90 - 45) < 4) turn = Math.round(turn / 90) * 90;
      const onBin = points.size === 1 && now.y > frame.bottom - 84 && Math.abs(now.x - frame.left - frame.width / 2) < 60;
      if (onBin !== over) { over = onBin; haptic(); setBin(onBin); }
      latest.current.onChange({ ...latest.current.spot, x: limit(x, 2, 98), y: limit(y, 3, 97), size: from.gap ? limit(from.spot.size * now.gap / from.gap, ...sizes) : from.spot.size, turn });
    };
    const up = (event: PointerEvent) => {
      if (!points.delete(event.pointerId)) return;
      if (points.size) { from = { spot: latest.current.spot, ...measure() }; return; }
      release.current?.(); setDragging(false); setBin(false);
      if (event.type === 'pointercancel') return;
      // Dropped on something else, the browser still sends a click to the picture below, which would open the text.
      if (moved) { const stop = (click: MouseEvent) => click.stopPropagation(); window.addEventListener('click', stop, { capture: true, once: true }); window.setTimeout(() => window.removeEventListener('click', stop, true), 60); }
      if (over) latest.current.onRemove(); else if (moved) latest.current.onDrop?.(); else latest.current.onTap?.();
    };
    window.addEventListener('pointerdown', add, true); window.addEventListener('pointermove', drag); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true);
    release.current = () => { window.removeEventListener('pointerdown', add, true); window.removeEventListener('pointermove', drag); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', up, true); release.current = null; };
  };
  const onWheel = (event: React.WheelEvent) => { event.stopPropagation(); onChange({ ...spot, size: limit(spot.size * (event.deltaY < 0 ? 1.06 : .94), ...sizes) }); };
  return { dragging, bin, handlers: { onPointerDown, onWheel, onClick: (event: React.MouseEvent) => event.stopPropagation() } };
}
