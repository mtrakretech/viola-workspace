import { useLayoutEffect, useRef, useState } from 'react';

export type Turn = { person: number; story: number; step: 1 | -1 };

/**
 * Two stories on the sides of a cube. "at" goes from -1 (previous person) over 0 to 1 (next person) and can rest
 * anywhere in between while a finger holds it. React only puts the second side in place; the movement goes
 * straight to the elements.
 */
export function useCube(stage: React.RefObject<HTMLElement | null>, onArrive: (turn: Turn) => void) {
  const beside = useRef<HTMLDivElement>(null);
  const at = useRef(0);
  const [turn, setTurnNow] = useState<Turn | null>(null);
  const now = useRef<Turn | null>(null);
  const setTurn = (next: Turn | null) => { now.current = next; setTurnNow(next); };
  const running = useRef<{ end: () => void } | null>(null);
  const alone = useRef(false); // started by a tap or by the clock, not by a finger
  const arrive = useRef(onArrive); arrive.current = onArrive;

  const pose = (value: number) => {
    at.current = value;
    const front = stage.current; const side = beside.current;
    if (!front) return;
    if (!value) { front.style.transform = front.style.zIndex = ''; front.style.removeProperty('--st-shade'); if (!side) return; }
    const half = front.offsetWidth / 2;
    // Pushed back just enough that the edge between the two sides keeps the height of the screen.
    const bend = Math.abs(value) * Math.PI / 2; const depth = half * (Math.cos(bend) + Math.sin(bend));
    const place = (item: HTMLElement, angle: number) => {
      item.style.transform = `translateZ(${-depth}px) rotateY(${angle}deg) translateZ(${half}px)`;
      // The side that faces the viewer more is on top, and the one turning away gets darker.
      item.style.zIndex = Math.abs(angle) < 45 ? '2' : '1'; item.style.setProperty('--st-shade', String(Math.abs(angle) / 90 * .6));
    };
    if (value) place(front, -90 * value);
    if (side && now.current) place(side, 90 * (now.current.step - value));
  };
  const glide = (to: number, then: () => void, speed = 0) => {
    const from = at.current; const began = performance.now(); let frame = 0; let done = false;
    const way = Math.abs(to - from);
    const time = Math.max(140, Math.min(420, way * 420) / (1 + Math.min(1.4, speed)));
    const end = () => { if (done) return; done = true; cancelAnimationFrame(frame); clearTimeout(late); running.current = null; pose(to); then(); };
    const step = (clock: number) => { const part = Math.min(1, Math.max(0, clock - began) / time); pose(from + (to - from) * (1 - (1 - part) ** 3)); if (part < 1) frame = requestAnimationFrame(step); else end(); };
    // A hidden page draws nothing, but the turn must still finish.
    const late = window.setTimeout(end, time + 400);
    running.current = { end }; frame = requestAnimationFrame(step);
  };
  const go = (target: Turn, speed = 0) => glide(target.step, () => { arrive.current(target); setTurn(null); }, speed);

  useLayoutEffect(() => {
    const front = stage.current; const side = beside.current;
    if (!turn || !side || !front) { if (!running.current) pose(0); return; }
    Object.assign(side.style, { left: `${front.offsetLeft}px`, top: `${front.offsetTop}px`, width: `${front.offsetWidth}px`, height: `${front.offsetHeight}px` });
    pose(at.current);
    if (alone.current) { alone.current = false; go(turn); }
  }, [turn]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    beside, turn,
    /** Ends a movement at once, so the next touch starts from a clean state. */
    settle: () => running.current?.end(),
    isMoving: () => Boolean(running.current),
    /** The finger is here; the neighbour appears as soon as it is known. Without one the side gives way only a little. */
    drag: (value: number, target: Turn | null) => { if (now.current?.step !== target?.step || now.current?.person !== target?.person) setTurn(target); pose(target ? value : value * .22); },
    /** The finger left: on to the neighbour, or back. */
    release: (onward: boolean, speed: number, back: () => void) => { const target = now.current; if (onward && target) go(target, speed); else glide(0, () => { setTurn(null); back(); }, speed); },
    play: (target: Turn) => { alone.current = true; setTurn(target); },
  };
}
