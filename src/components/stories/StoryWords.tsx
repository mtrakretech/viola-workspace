import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Trash2 } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { calm } from './stories';
import { mentionQuery, match, splitTags, type Member, type Tag } from './extras';
import { Face } from './StoryShare';
import { useMovable } from './useMovable';
import { FONTS, INKS, inkStyle, letterStyle, type Words } from './words';

const Tagged = ({ text, tags }: { text: string; tags?: Tag[] }) => <>{splitTags(text, tags).map((part, index) => (part.tag ? <u key={index}>{part.text}</u> : part.text))}</>;

const place = (words: Words): React.CSSProperties => ({ ...letterStyle(words), left: `${words.x}%`, top: `${words.y}%`, transform: `translate(-50%,-50%) rotate(${words.turn}deg)` });

export const StoryWords = ({ text, words, tags }: { text: string; words: Words; tags?: Tag[] }) => <p dir="auto" className="st-words" style={place(words)}><span style={inkStyle(words)}><Tagged text={text} tags={tags} /></span></p>;

/** The words on the photo before posting: drag, pinch or scroll to size and turn, tap to type again, drop on the bin to remove. */
export function MovableWords({ text, words, tags, onChange, onEdit, onRemove }: { text: string; words: Words; tags?: Tag[]; onChange: (words: Words) => void; onEdit: () => void; onRemove: () => void }) {
  const item = useRef<HTMLParagraphElement>(null);
  const { dragging, bin, handlers } = useMovable({ item, spot: words, sizes: [10, 99], onChange, onTap: onEdit, onRemove });
  // The words glide from where they were typed to where they stand.
  useLayoutEffect(() => {
    const frame = item.current?.parentElement?.getBoundingClientRect();
    if (!frame || calm()) return;
    const x = frame.width * (50 - words.x) / 100; const y = frame.height * (40 - words.y) / 100;
    item.current!.animate([{ transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y}px))` }, { transform: place(words).transform as string }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <p ref={item} dir="auto" role="button" tabIndex={0} aria-label={`Edit text: ${text}`} className={`st-words st-words-live${bin ? ' is-leaving' : ''}`} style={place(words)}
      {...handlers} onKeyDown={event => { if (event.key === 'Enter') onEdit(); }}><span style={inkStyle(words)}><Tagged text={text} tags={tags} /></span></p>
    {dragging && <span className={`st-bin${bin ? ' is-over' : ''}`}><Trash2 size={24} /></span>}
  </>;
}

/** Typing on the story: font names and colours above the keyboard, fill and alignment on top. */
export function WordsEditor({ text, words, people, tags, onText, onWords, onDone, colours }: { text: string; words: Words; people: Member[]; tags?: Tag[]; onText: (value: string) => void; onWords: (words: Words) => void; onDone: () => void; colours?: React.ReactNode }) {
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
  // Typing "@" offers the team; choosing someone writes the full name.
  const [caret, setCaret] = useState(text.length);
  const query = mentionQuery(text.slice(0, caret));
  const offered = query === null || people.some(person => query === `${person.name} `) ? [] : match(people, query).slice(0, 12);
  const mention = (person: Member) => {
    const start = caret - query!.length; const written = `${text.slice(0, start)}${person.name} `;
    if (written.length + text.length - caret > 700) return;
    haptic(); onText(written + text.slice(caret)); setCaret(written.length);
    requestAnimationFrame(() => { field.current?.focus(); field.current?.setSelectionRange(written.length, written.length); });
  };
  const Align = [AlignCenter, AlignLeft, AlignRight][words.align];
  return <div className="st-typing" style={{ '--st-keyboard': `${keyboard}px` } as React.CSSProperties} onClick={event => { event.stopPropagation(); if (event.target === event.currentTarget) onDone(); }}>
    <header onPointerDown={keep}>
      <button type="button" className="st-icon" aria-label="Alignment" onClick={() => set({ align: (words.align + 1) % 3 })}><Align size={24} /></button>
      <button type="button" className="st-icon" aria-label={['Text background: none', 'Text background: filled', 'Text background: dark'][words.fill]} onClick={() => set({ fill: (words.fill + 1) % 3 })}><b className={`st-fill st-fill-${words.fill}`}>A</b></button>
      {colours}
      <button type="button" className="st-done" onClick={onDone}>Done</button>
    </header>
    <label className="st-type" style={letterStyle(words)}>
      <span aria-hidden="true" dir="auto"><span style={inkStyle(words)}>{text ? <Tagged text={text} tags={tags} /> : ' '}</span>{text.endsWith('\n') && ' '}</span>
      <textarea ref={field} dir="auto" maxLength={700} value={text} placeholder="Type something…" aria-label="Story text" style={{ caretColor: words.fill === 1 ? inkStyle(words).color : words.color }} onChange={event => { onText(event.target.value); setCaret(event.target.selectionStart); }} onSelect={event => setCaret(event.currentTarget.selectionStart)} />
    </label>
    <input className="st-size" type="range" min={12} max={80} value={Math.min(80, words.size)} aria-label="Text size" onChange={event => onWords({ ...words, size: Number(event.target.value) })} />
    <footer onPointerDown={event => { if ((event.target as Element).closest('button')) keep(event); }}>
      {offered.length > 0 ? <div className="st-offered" role="listbox" aria-label="Mention someone">{offered.map(person => <button key={person.id} type="button" role="option" aria-selected={false} onClick={() => mention(person)}><Face person={person} size={44} /><span dir="auto">{person.name}</span></button>)}</div> : <>
      <div className="st-fonts">{FONTS.map((font, index) => <button key={font.name} type="button" style={font.style} aria-pressed={words.font === index} onClick={() => set({ font: index })}>{font.name}</button>)}</div>
      <div className="st-inks">{INKS.map(ink => <button key={ink} type="button" aria-label={`Colour ${ink}`} aria-pressed={words.color === ink} style={{ background: ink }} onClick={() => set({ color: ink })} />)}</div></>}
    </footer>
  </div>;
}
