import { useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { linePath, MAX_DRAWING, thin, type Line } from './extras';
import { Drawing } from './StoryStickers';
import { INKS } from './words';

/** Drawing with a finger or the mouse. Lines are kept as points, so they stay sharp on photos, videos and text. */
export function DrawingPad({ lines, onLines, onDone }: { lines: Line[]; onLines: (lines: Line[]) => void; onDone: () => void }) {
  const [color, setColor] = useState(INKS[0]);
  const [width, setWidth] = useState(14);
  const now = useRef<{ id: number; points: number[] } | null>(null);
  const live = useRef<SVGPathElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const full = lines.length >= 300 || JSON.stringify(lines).length > MAX_DRAWING;
  const point = (event: { clientX: number; clientY: number }, area: DOMRect) => [Math.round((event.clientX - area.x) / area.width * 1000), Math.round((event.clientY - area.y) / area.height * 1778)].map((value, index) => Math.min(index ? 1900 : 1100, Math.max(-100, value)));
  const down = (event: React.PointerEvent) => {
    if (event.button || now.current || full) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    now.current = { id: event.pointerId, points: point(event, sheet.current!.getBoundingClientRect()) };
    draw();
  };
  // The line being drawn is changed directly: a React update per movement would lag behind the finger.
  const draw = () => { const path = live.current; if (!path) return; path.setAttribute('d', now.current ? linePath(now.current.points) : ''); path.setAttribute('stroke', color); path.setAttribute('stroke-width', String(width)); };
  const drag = (event: React.PointerEvent) => {
    const line = now.current;
    if (!line || line.id !== event.pointerId || line.points.length > 4000) return;
    const area = sheet.current!.getBoundingClientRect();
    const steps = event.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const step of steps.length ? steps : [event]) { const [x, y] = point(step, area); if (Math.hypot(x - line.points.at(-2)!, y - line.points.at(-1)!) >= 3) line.points.push(x, y); }
    draw();
  };
  const up = (event: React.PointerEvent) => {
    const line = now.current;
    if (!line || line.id !== event.pointerId) return;
    now.current = null; draw();
    onLines([...lines, { color, width, points: thin(line.points) }]);
  };
  return <div className="st-pad" onClick={event => event.stopPropagation()}>
    <div className="st-pad-field" onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up}><div ref={sheet} className="st-pad-sheet"><Drawing lines={lines} live={live} /></div></div>
    <header><button type="button" className="st-icon" aria-label="Undo" disabled={!lines.length} onClick={() => { haptic(); onLines(lines.slice(0, -1)); }}><Undo2 size={24} /></button><button type="button" className="st-done" onClick={onDone}>Done</button></header>
    <input className="st-size" type="range" min={4} max={60} value={width} aria-label="Line thickness" onChange={event => setWidth(Number(event.target.value))} />
    <footer>{full && <p className="st-notice">The drawing is full. Undo a line to draw more.</p>}<div className="st-inks">{INKS.map(ink => <button key={ink} type="button" aria-label={`Colour ${ink}`} aria-pressed={color === ink} style={{ background: ink }} onClick={() => { haptic(); setColor(ink); }} />)}</div></footer>
  </div>;
}
