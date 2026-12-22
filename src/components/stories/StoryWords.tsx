import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Trash2 } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { calm } from './stories';
import { FONTS, INKS, inkStyle, letterStyle, limit, type Words } from './words';

const place = (words: Words): React.CSSProperties => ({ ...letterStyle(words), left: `${words.x}%`, top: `${words.y}%`, transform: `translate(-50%,-50%) rotate(${words.turn}deg)` });

export const StoryWords = ({ text, words }: { text: string; words: Words }) => <p dir="auto" className="st-words" style={place(words)}><span style={inkStyle(words)}>{text}</span></p>;

/** The words on the photo before posting: drag, pinch or scroll to size and turn, tap to type again, drop on the bin to remove. */
export function MovableWords({ text, words, onChange, onEdit, onRemove }: { text: string; words: Words; onChange: (words: Words) => void; onEdit: () => void; onRemove: () => void }) {
  const item = useRef<HTMLParagraphElement>(null);
  const points = useRef(new Map<number, { x: number; y: number }>());
  const from = useRef({ words, x: 0, y: 0, gap: 0, angle: 0, moved: false });
  const [dragging, setDragging] = useState(false);
  const [bin, setBin] = useState(false);
  // The words glide from where they were typed to where they stand.
  useLayoutEffect(() => {
    const frame = item.current?.parentElement?.getBoundingClientRect();
    if (!frame || calm()) return;
    const x = frame.width * (50 - words.x) / 100; const y = frame.height * (40 - words.y) / 100;
    item.current!.animate([{ transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y}px))` }, { transform: place(words).transform as string }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const measure = () => { const [a, b] = [...points.current.values()]; return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI } : { ...a, gap: 0, angle: 0 }; };
  const begin = (moved: boolean) => { if (points.current.size) from.current = { words, ...measure(), moved }; };
  const down = (event: React.PointerEvent) => { event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); points.current.set(event.pointerId, { x: event.clientX, y: event.clientY }); begin(points.current.size > 1); };
  const drag = (event: React.PointerEvent) => {
    if (!points.current.has(event.pointerId)) return;
    points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const start = from.current; const now = measure();
    if (!start.moved && Math.hypot(now.x - start.x, now.y - start.y) < 6) return;
    start.moved = true; setDragging(true);
    const frame = item.current!.parentElement!.getBoundingClientRect();
    let x = start.words.x + (now.x - start.x) / frame.width * 100; const y = start.words.y + (now.y - start.y) / frame.height * 100;
    if (Math.abs(x - 50) < 1.5) { if (Math.abs(words.x - 50) >= .1) haptic(); x = 50; }
    let turn = start.gap ? start.words.turn + now.angle - start.angle : start.words.turn;
    if (Math.abs(((turn % 90) + 90) % 90) < 4) turn = Math.round(turn / 90) * 90;
    const over = points.current.size === 1 && now.y > frame.bottom - 84 && Math.abs(now.x - frame.left - frame.width / 2) < 60;
    if (over !== bin) { haptic(); setBin(over); }
    onChange({ ...start.words, x: limit(x, 2, 98), y: limit(y, 3, 97), size: start.gap ? limit(start.words.size * now.gap / start.gap, 10, 99) : start.words.size, turn });
  };
  const up = (event: React.PointerEvent) => {
    if (!points.current.delete(event.pointerId)) return;
    if (points.current.size) { begin(true); return; }
    setDragging(false); setBin(false);
    if (event.type === 'pointercancel') return;
    if (bin) onRemove(); else if (!from.current.moved) onEdit();
  };
  return <>
    <p ref={item} dir="auto" role="button" tabIndex={0} aria-label={`Edit text: ${text}`} className={`st-words st-words-live${bin ? ' is-leaving' : ''}`} style={place(words)}
      onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === 'Enter') onEdit(); }}
      onWheel={event => onChange({ ...words, size: limit(words.size * (event.deltaY < 0 ? 1.06 : .94), 10, 99) })}><span style={inkStyle(words)}>{text}</span></p>
    {dragging && <span className={`st-bin${bin ? ' is-over' : ''}`}><Trash2 size={24} /></span>}
  </>;
}

/** Typing on the story: font names and colours above the keyboard, fill and alignment on top. */
export function WordsEditor({ text, words, onText, onWords, onDone, colours }: { text: string; words: Words; onText: (value: string) => void; onWords: (words: Words) => void; onDone: () => void; colours?: React.ReactNode }) {
  const [keyboard, setKeyboard] = useState(0);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    field.current?.focus(); field.current?.setSelectionRange(text.length, text.length);
    const view = window.visualViewport;
    if (!view) return;
    const measure = () => setKeyboard(Math.max(0, window.innerHeight - view.height - view.offsetTop));
    measure(); view.addEventListener('resize', measure); view.addEventListener('scroll', measure);
    return () => { view.removeEventListener('resize', measure); view.removeEventListener('scroll', measure); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const keep = (event: React.PointerEvent) => event.preventDefault(); // Buttons must not close the keyboard.
  const set = (change: Partial<Words>) => { haptic(); onWords({ ...words, ...change }); };
  const Align = [AlignCenter, AlignLeft, AlignRight][words.align];
  return <div className="st-typing" style={{ '--st-keyboard': `${keyboard}px` } as React.CSSProperties} onClick={event => { event.stopPropagation(); if (event.target === event.currentTarget) onDone(); }}>
    <header onPointerDown={keep}>
      <button type="button" className="st-icon" aria-label="Alignment" onClick={() => set({ align: (words.align + 1) % 3 })}><Align size={24} /></button>
      <button type="button" className="st-icon" aria-label={['Text background: none', 'Text background: filled', 'Text background: dark'][words.fill]} onClick={() => set({ fill: (words.fill + 1) % 3 })}><b className={`st-fill st-fill-${words.fill}`}>A</b></button>
      {colours}
      <button type="button" className="st-done" onClick={onDone}>Done</button>
    </header>
    <label className="st-type" style={letterStyle(words)}>
      <span aria-hidden="true" dir="auto"><span style={inkStyle(words)}>{text || ' '}</span>{text.endsWith('\n') && ' '}</span>
      <textarea ref={field} dir="auto" maxLength={700} value={text} placeholder="Type something…" aria-label="Story text" style={{ caretColor: words.fill === 1 ? inkStyle(words).color : words.color }} onChange={event => onText(event.target.value)} />
    </label>
    <input className="st-size" type="range" min={12} max={80} value={Math.min(80, words.size)} aria-label="Text size" onChange={event => onWords({ ...words, size: Number(event.target.value) })} />
    <footer onPointerDown={event => { if ((event.target as Element).closest('button')) keep(event); }}>
      <div className="st-fonts">{FONTS.map((font, index) => <button key={font.name} type="button" style={font.style} aria-pressed={words.font === index} onClick={() => set({ font: index })}>{font.name}</button>)}</div>
      <div className="st-inks">{INKS.map(ink => <button key={ink} type="button" aria-label={`Colour ${ink}`} aria-pressed={words.color === ink} style={{ background: ink }} onClick={() => set({ color: ink })} />)}</div>
    </footer>
  </div>;
}
