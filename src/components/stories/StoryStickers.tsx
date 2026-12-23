import { useRef, useState } from 'react';
import { AtSign, BarChart3, Clock3, MessageCircleQuestion, Plus, Search, Trash2, X } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { Face } from './StoryShare';
import { FIRST_SIZE, linePath, match, SIZES, type Line, type Member, type Sticker } from './extras';
import { useMovable } from './useMovable';

const EMOJIS = [...new Intl.Segmenter().segment('❤️🔥😂😍🥰😎🤩🥳😅😮😢😡👏🙌👍🙏💪🤝👀🎉🎂🎁✨⭐💯✅❌⚡💡📸🎬🎨✏️📌📅⏰☕🍕🍔🍰🌹🌸🌙☀️🌧️❄️🎄🚗✈️🏆⚽🎶💜💛💚🖤')].map(part => part.segment);

export const Drawing = ({ lines, live }: { lines?: Line[]; live?: React.RefObject<SVGPathElement | null> }) => (lines?.length || live ? <svg className="st-lines-drawn" viewBox="0 0 1000 1778" preserveAspectRatio="none" aria-hidden="true">
  {lines?.map((line, index) => <path key={index} d={linePath(line.points)} stroke={line.color} strokeWidth={line.width} />)}{live && <path ref={live} />}</svg> : null);

const place = (sticker: Sticker): React.CSSProperties => ({ left: `${sticker.x}%`, top: `${sticker.y}%`, fontSize: `${sticker.size / 4}cqw`, transform: `translate(-50%,-50%) rotate(${sticker.turn}deg)` });

/** Answers belong to the player only; while composing the sticker is just a picture. */
export type Answering = { given: Record<string, number | true>; onVote: (id: string, choice: number) => void; onAsk: (sticker: Sticker) => void };
function Look({ sticker, answering }: { sticker: Sticker; answering?: Answering }) {
  if (sticker.type === 'emoji') return <>{sticker.text}</>;
  if (sticker.type === 'time') return <b className="st-clock">{sticker.text}</b>;
  if (sticker.type === 'mention') return <b className="st-at" dir="auto"><i>@</i>{sticker.text}</b>;
  const given = answering && sticker.id ? answering.given[sticker.id] : undefined;
  const stop = { onPointerDown: (event: React.PointerEvent) => event.stopPropagation(), onPointerUp: (event: React.PointerEvent) => event.stopPropagation() };
  if (sticker.type === 'poll') return <span className="st-poll">{sticker.text && <strong dir="auto">{sticker.text}</strong>}
    {sticker.options!.map((option, index) => answering ? <button key={index} type="button" dir="auto" {...stop} disabled={given !== undefined && given !== index} aria-pressed={given === index} onClick={() => { if (given === undefined) answering.onVote(sticker.id!, index); }}>{option}</button> : <span key={index} dir="auto">{option}</span>)}</span>;
  return <span className="st-question"><strong dir="auto">{sticker.text}</strong>{answering ? <button type="button" {...stop} disabled={given !== undefined} onClick={() => answering.onAsk(sticker)}>{given !== undefined ? 'Answer sent ✓' : 'Type something…'}</button> : <span>Type something…</span>}</span>;
}

export const Stickers = ({ stickers, answering }: { stickers?: Sticker[]; answering?: Answering }) => <>{stickers?.map((sticker, index) => <span key={sticker.id ?? index} className="st-sticker" style={place(sticker)}><Look sticker={sticker} answering={answering} /></span>)}</>;

export function MovableSticker({ sticker, onChange, onEdit, onFront, onRemove }: { sticker: Sticker; onChange: (sticker: Sticker) => void; onEdit?: () => void; onFront: () => void; onRemove: () => void }) {
  const item = useRef<HTMLSpanElement>(null);
  const { dragging, bin, handlers } = useMovable({ item, spot: sticker, sizes: SIZES[sticker.type], onChange, onTap: onEdit, onDrop: onFront, onRemove });
  return <><span ref={item} role="button" tabIndex={0} aria-label={`${sticker.type} sticker: ${sticker.text}`} className={`st-sticker st-sticker-live${bin ? ' is-leaving' : ''}`} style={place(sticker)} {...handlers}
    onKeyDown={event => { if (event.key === 'Enter') onEdit?.(); else if (event.key === 'Delete' || event.key === 'Backspace') onRemove(); }}><span className="st-land"><Look sticker={sticker} /></span></span>
    {dragging && <span className={`st-bin${bin ? ' is-over' : ''}`}><Trash2 size={24} /></span>}</>;
}

export function People({ people, onPick }: { people: Member[] | null; onPick: (person: Member) => void }) {
  const [query, setQuery] = useState('');
  const shown = match(people ?? [], query);
  return <><label className="st-search"><Search size={16} aria-hidden="true" /><input type="search" dir="auto" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search" aria-label="Search the team" /></label>
    <div className="st-people">{shown.map(person => <button key={person.id} type="button" onClick={() => onPick(person)}><Face person={person} size={40} /><span dir="auto">{person.name}</span></button>)}
      {!shown.length && <p className="st-hint">{people ? 'No matches.' : 'Loading people…'}</p>}</div></>;
}

/** The sticker page: emojis, time, mention, poll and question. Also used to change a poll or question. */
export function StickerTray({ people, edit, full, onAdd, onClose }: { people: Member[] | null; edit?: Sticker; full: boolean; onAdd: (sticker: Sticker) => void; onClose: () => void }) {
  const [page, setPage] = useState<'all' | 'mention' | 'poll' | 'question'>(edit?.type === 'poll' || edit?.type === 'question' ? edit.type : 'all');
  const [text, setText] = useState(edit?.text ?? '');
  const [options, setOptions] = useState(edit?.options ?? ['', '']);
  const [typed, setTyped] = useState('');
  const add = (type: Sticker['type'], value: string, more: Partial<Sticker> = {}) => { haptic(); onAdd({ x: 50, y: 38, turn: 0, size: FIRST_SIZE[type], ...edit, type, text: value, ...more }); };
  const chosen = options.map(option => option.trim()).filter(Boolean);
  const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const title = { all: 'Stickers', mention: 'Mention', poll: 'Poll', question: 'Question' }[page];
  return <><button type="button" className="st-shade" aria-label="Close stickers" onClick={onClose} />
    <div className="st-sheet st-tray"><header className="st-head"><h2>{title}</h2><button type="button" className="st-icon" aria-label="Close panel" onClick={onClose}><X size={20} /></button></header><div className="st-sheet-body">
      {full && !edit ? <p className="st-warn">This story already has 20 stickers. Remove one first.</p> : <>
        {page === 'all' && <><div className="st-kinds">
          <button type="button" onClick={() => setPage('mention')}><AtSign size={20} />Mention</button><button type="button" onClick={() => setPage('poll')}><BarChart3 size={20} />Poll</button>
          <button type="button" onClick={() => setPage('question')}><MessageCircleQuestion size={20} />Question</button><button type="button" onClick={() => add('time', time)}><Clock3 size={20} />{time}</button></div>
          <div className="st-emoji-grid">{EMOJIS.map(emoji => <button key={emoji} type="button" aria-label={`Add ${emoji}`} onClick={() => add('emoji', emoji)}>{emoji}</button>)}</div>
          <form className="st-other" onSubmit={event => { event.preventDefault(); if (typed.trim()) add('emoji', typed.trim()); }}><input value={typed} maxLength={16} placeholder="Any other emoji" aria-label="Any other emoji" onChange={event => setTyped(event.target.value)} /><button type="submit" className="st-small" disabled={!typed.trim()}>Add</button></form></>}
        {page === 'mention' && <><p className="st-hint">They get a notification and can open this story.</p><People people={people} onPick={person => add('mention', person.name, { user: person.id })} /></>}
        {page === 'poll' && <form className="st-form" onSubmit={event => { event.preventDefault(); if (chosen.length > 1) add('poll', text.trim(), { options: chosen }); }}>
          <input dir="auto" autoFocus value={text} maxLength={120} placeholder="Ask a question (optional)" aria-label="Question" onChange={event => setText(event.target.value)} />
          {options.map((option, index) => <input key={index} dir="auto" value={option} maxLength={40} placeholder={`Option ${index + 1}`} aria-label={`Option ${index + 1}`} onChange={event => setOptions(options.map((value, at) => (at === index ? event.target.value : value)))} />)}
          {options.length < 4 && <button type="button" className="st-link" onClick={() => setOptions([...options, ''])}><Plus size={14} /> Add an option</button>}
          <button type="submit" className="st-primary" disabled={chosen.length < 2}>Done</button></form>}
        {page === 'question' && <form className="st-form" onSubmit={event => { event.preventDefault(); add('question', text.trim() || 'Ask me a question'); }}>
          <input dir="auto" autoFocus value={text} maxLength={120} placeholder="Ask me a question" aria-label="Question" onChange={event => setText(event.target.value)} /><button type="submit" className="st-primary">Done</button></form>}
      </>}
    </div></div></>;
}
