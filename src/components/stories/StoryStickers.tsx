import { useEffect, useRef, useState } from 'react';
import { AtSign, BarChart3, CalendarDays, Clock3, CloudSun, ChevronLeft, Hourglass, Link2, MapPin, MessageCircleQuestion, Plus, Search, Trash2, X } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { Face } from './StoryShare';
import { FIRST_SIZE, linePath, match, MOVES, SIZES, type Line, type Member, type Move, type Sticker } from './extras';
import { PlaceForm } from './StoryPlace';
import { message } from './stories';
import { useMovable } from './useMovable';

const EMOJIS = [...new Intl.Segmenter().segment('❤️🔥😂😍🥰😎🤩🥳😅😮😢😡👏🙌👍🙏💪🤝👀🎉🎂🎁✨⭐💯✅❌⚡💡📸🎬🎨✏️📌📅⏰☕🍕🍔🍰🌹🌸🌙☀️🌧️❄️🎄🚗✈️🏆⚽🎶💜💛💚🖤')].map(part => part.segment);

export const Drawing = ({ lines, live }: { lines?: Line[]; live?: React.RefObject<SVGPathElement | null> }) => (lines?.length || live ? <svg className="st-lines-drawn" viewBox="0 0 1000 1778" preserveAspectRatio="none" aria-hidden="true">
  {lines?.map((line, index) => <path key={index} d={linePath(line.points)} stroke={line.color} strokeWidth={line.width} />)}{live && <path ref={live} />}</svg> : null);

const MOVE_NAMES: Record<Move | '', string> = { '': 'Still', beat: 'Beat', bounce: 'Bounce', spin: 'Spin', shake: 'Shake', float: 'Float', swing: 'Swing' };
const place = (sticker: Sticker): React.CSSProperties => ({ left: `${sticker.x}%`, top: `${sticker.y}%`, fontSize: `${sticker.size / 4}cqw`, transform: `translate(-50%,-50%) rotate(${sticker.turn}deg)` });

/** Answers belong to the player only; while composing the sticker is just a picture. */
export type Answering = { given: Record<string, number | true>; onVote: (id: string, choice: number) => void; onAsk: (sticker: Sticker) => void };
/** Ready-made badges; each look is one flat pair of colours. */
export const BADGES: { text: string; look: number; move: Move }[] = [{ text: 'NEW', look: 0, move: 'beat' }, { text: 'ON SET', look: 1, move: 'swing' }, { text: 'COMING SOON', look: 2, move: 'float' }, { text: 'BEHIND THE SCENES', look: 3, move: 'swing' }, { text: 'SALE', look: 4, move: 'shake' }, { text: 'BIG NEWS', look: 5, move: 'bounce' }, { text: 'THANK YOU', look: 6, move: 'beat' }, { text: 'WELL DONE', look: 7, move: 'bounce' }];

function Countdown({ sticker }: { sticker: Sticker }) {
  const [now, setNow] = useState(Date.now);
  const left = Math.max(0, Math.floor((Date.parse(sticker.until!) - now) / 1000)); const over = !left;
  useEffect(() => { if (over) return; const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, [over]);
  const parts: [number, string][] = [[Math.floor(left / 86400), 'days'], [Math.floor(left / 3600) % 24, 'hours'], [Math.floor(left / 60) % 60, 'min'], [left % 60, 'sec']];
  return <span className="st-countdown">{sticker.text && <strong dir="auto">{sticker.text}</strong>}{over ? <b className="st-now">It’s time!</b> : <span>{parts.map(([value, name]) => <span key={name}><b>{String(value).padStart(2, '0')}</b><small>{name}</small></span>)}</span>}</span>;
}

function Look({ sticker, answering, onPlace }: { sticker: Sticker; answering?: Answering; onPlace?: (sticker: Sticker) => void }) {
  const move = sticker.move ? ` st-move-${sticker.move}` : '';
  if (sticker.type === 'emoji') return <span className={`st-move${move}`}>{sticker.text}</span>;
  if (sticker.type === 'badge') return <b className={`st-badge st-badge-${sticker.look ?? 0} st-move${move}`} dir="auto">{sticker.text}</b>;
  if (sticker.type === 'countdown') return <Countdown sticker={sticker} />;
  if (sticker.type === 'date') { const day = new Date(`${sticker.text}T12:00:00Z`); const part = (style: Intl.DateTimeFormatOptions) => day.toLocaleDateString('en-GB', { ...style, timeZone: 'UTC' }); return <span className="st-date"><small>{part({ month: 'long' })}</small><b>{part({ day: 'numeric' })}</b><span>{part({ weekday: 'long' })}</span></span>; }
  if (sticker.type === 'weather') return <span className="st-weather"><i className="st-move st-move-float">{sticker.icon}</i><b>{sticker.temp}°</b><span><strong dir="auto">{sticker.text}</strong><small>Apple Weather</small></span></span>;
  if (sticker.type === 'time') return <b className="st-clock">{sticker.text}</b>;
  if (sticker.type === 'mention') return <b className="st-at" dir="auto"><i>@</i>{sticker.text}</b>;
  const given = answering && sticker.id ? answering.given[sticker.id] : undefined;
  const stop = { onPointerDown: (event: React.PointerEvent) => event.stopPropagation(), onPointerUp: (event: React.PointerEvent) => event.stopPropagation() };
  if (sticker.type === 'place') { const inside = <><MapPin aria-hidden="true" /><span dir="auto">{sticker.text}</span></>; return onPlace ? <button type="button" className="st-place" aria-label={`Show ${sticker.text} on the map`} {...stop} onClick={() => onPlace(sticker)}>{inside}</button> : <b className="st-place">{inside}</b>; }
  if (sticker.type === 'link') { const inside = <><Link2 aria-hidden="true" /><span dir="auto">{sticker.text}</span></>; return onPlace ? <a className="st-place st-linked" href={sticker.url} target="_blank" rel="noopener noreferrer" draggable={false} {...stop}>{inside}</a> : <b className="st-place st-linked">{inside}</b>; }
  if (sticker.type === 'poll') return <span className="st-poll">{sticker.text && <strong dir="auto">{sticker.text}</strong>}
    {sticker.options!.map((option, index) => answering ? <button key={index} type="button" dir="auto" {...stop} disabled={given !== undefined && given !== index} aria-pressed={given === index} onClick={() => { if (given === undefined) answering.onVote(sticker.id!, index); }}>{option}</button> : <span key={index} dir="auto">{option}</span>)}</span>;
  return <span className="st-question"><strong dir="auto">{sticker.text}</strong>{answering ? <button type="button" {...stop} disabled={given !== undefined} onClick={() => answering.onAsk(sticker)}>{given !== undefined ? 'Answer sent ✓' : 'Type something…'}</button> : <span>Type something…</span>}</span>;
}

export const Stickers = ({ stickers, answering, onPlace }: { stickers?: Sticker[]; answering?: Answering; onPlace?: (sticker: Sticker) => void }) => <>{stickers?.map((sticker, index) => <span key={sticker.id ?? index} className="st-sticker" style={place(sticker)}><Look sticker={sticker} answering={answering} onPlace={onPlace} /></span>)}</>;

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

const inHours = (hours: number) => { const time = new Date(Date.now() + hours * 3600000); time.setMinutes(0, 0, 0); return time; };
/** The value of a date-and-time field is written in the phone's own time. */
const local = (time: Date) => new Date(time.getTime() - time.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const SKY: [RegExp, string][] = [[/Thunder|Storm|Hail/, '⛈️'], [/Snow|Flurr|Blizzard|Sleet|Wintry/, '❄️'], [/Rain|Drizzle|Shower/, '🌧️'], [/Fog|Haze|Smok|Dust/, '🌫️'], [/Wind|Breez/, '💨'], [/Partly|MostlyClear/, '🌤️'], [/Cloud/, '☁️']];

/** Today's weather from the same source as Home. */
function WeatherForm({ onAdd }: { onAdd: (city: string, temp: number, icon: string) => void }) {
  const [busy, setBusy] = useState(''); const [error, setError] = useState('');
  const pick = async (city: string) => {
    setBusy(city); setError('');
    try {
      const response = await fetch(`/clients-calendar/weather/${city}`, { credentials: 'same-origin', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
      if (response.status !== 200) throw new Error('The weather is not available now. Please try again later.');
      const { current } = await response.json() as { current: { temperature: number; conditionCode: string; daylight: boolean } };
      onAdd(city, Math.round(current.temperature), SKY.find(([words]) => words.test(current.conditionCode))?.[1] ?? (current.daylight === false ? '🌙' : '☀️'));
    } catch (reason) { setError(message(reason)); setBusy(''); }
  };
  return <><p className="st-hint">Choose the city. The story keeps the weather of this moment.</p><div className="st-kinds">{['Erbil', 'Duhok', 'Akre'].map(city => <button key={city} type="button" disabled={Boolean(busy)} onClick={() => void pick(city)}>{busy === city ? 'Loading…' : city}</button>)}</div>{error && <p className="st-error" role="alert">{error}</p>}</>;
}

/** "violakrd.com" is enough; only real web addresses pass, the same rule as on the server. */
function webAddress(value: string) {
  try { const url = new URL(/^https?:\/\//i.test(value.trim()) ? value.trim() : `https://${value.trim()}`); return /^https?:$/.test(url.protocol) && url.hostname.includes('.') && url.href.length <= 500 ? url : null; } catch { return null; }
}

type Page = 'all' | 'mention' | 'poll' | 'question' | 'countdown' | 'weather' | 'place' | 'link';
const TITLES: Record<Page, string> = { all: 'Stickers', mention: 'Mention', poll: 'Poll', question: 'Question', countdown: 'Countdown', weather: 'Weather', place: 'Location', link: 'Link' };
const TABS = ['Widgets', 'Stickers', 'Emojis'] as const;

/** The sticker page: widgets, badges and emojis. Also used to change a poll, question, countdown, place or link. */
export function StickerTray({ people, edit, start, full, onAdd, onClose }: { people: Member[] | null; edit?: Sticker; start?: Page; full: boolean; onAdd: (sticker: Sticker) => void; onClose: () => void }) {
  const [page, setPage] = useState<Page>(edit && edit.type in TITLES ? edit.type as Page : start ?? 'all');
  const [tab, setTab] = useState<typeof TABS[number]>('Widgets');
  const [query, setQuery] = useState('');
  const [move, setMove] = useState<Move | ''>('beat');
  const [until, setUntil] = useState(() => local(edit?.until ? new Date(edit.until) : inHours(25)));
  const [wrong, setWrong] = useState('');
  const [text, setText] = useState(edit?.text ?? '');
  const [address, setAddress] = useState(edit?.url ?? '');
  const [options, setOptions] = useState(edit?.options ?? ['', '']);
  const [typed, setTyped] = useState('');
  const add = (type: Sticker['type'], value: string, more: Partial<Sticker> = {}) => { haptic(); onAdd({ x: 50, y: 38, turn: 0, size: FIRST_SIZE[type], ...edit, type, text: value, ...more }); };
  const chosen = options.map(option => option.trim()).filter(Boolean);
  const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Baghdad' });
  const moving = move ? { move } : {};
  const widgets: [string, React.ReactNode, () => void][] = [
    ['Location', <MapPin />, () => setPage('place')], ['Mention', <AtSign />, () => setPage('mention')],
    ['Poll', <BarChart3 />, () => setPage('poll')], ['Questions', <MessageCircleQuestion />, () => setPage('question')],
    ['Countdown', <Hourglass />, () => setPage('countdown')], ['Link', <Link2 />, () => setPage('link')],
    ['Weather', <CloudSun />, () => setPage('weather')], ['Today', <CalendarDays />, () => add('date', today)],
    [`Time ${time}`, <Clock3 />, () => add('time', time)]];
  const wanted = query.trim().toLowerCase(); const fits = (name: string) => name.toLowerCase().includes(wanted);
  const shownWidgets = widgets.filter(([name]) => fits(name)); const shownBadges = BADGES.filter(badge => fits(badge.text));
  const back = !edit && !start && page !== 'all';
  return <><button type="button" className="st-shade" aria-label="Close stickers" onClick={onClose} />
    <div className="st-sheet st-tray">{page === 'all' ? <div className="st-parts st-tabs" role="tablist">{TABS.map(name => <button key={name} type="button" role="tab" aria-selected={tab === name} onClick={() => { haptic(); setTab(name); setQuery(''); }}>{name}</button>)}</div>
      : <header className="st-head">{back && <button type="button" className="st-icon" aria-label="Back to widgets" onClick={() => { setPage('all'); setWrong(''); }}><ChevronLeft size={24} /></button>}<h2>{TITLES[page]}</h2><button type="button" className="st-icon" aria-label="Close panel" onClick={onClose}><X size={20} /></button></header>}
      <div className="st-sheet-body">
      {full && !edit ? <p className="st-warn">This story already has 20 stickers. Remove one first.</p> : <>
        {page === 'all' && tab !== 'Emojis' && <label className="st-find"><Search size={18} aria-hidden="true" /><input type="search" value={query} placeholder={`Search ${tab.toLowerCase()}…`} aria-label={`Search ${tab.toLowerCase()}`} onChange={event => setQuery(event.target.value)} /></label>}
        {page === 'all' && tab === 'Widgets' && <div className="st-kinds">{shownWidgets.map(([name, icon, go]) => <button key={name} type="button" onClick={go}>{icon}{name}</button>)}</div>}
        {page === 'all' && tab === 'Stickers' && <div className="st-kinds st-badges">{shownBadges.map(badge => <button key={badge.text} type="button" aria-label={`Add ${badge.text}`} onClick={() => add('badge', badge.text, { look: badge.look, move: badge.move })}><Look sticker={{ type: 'badge', x: 0, y: 0, size: 0, turn: 0, ...badge }} /></button>)}</div>}
        {page === 'all' && ((tab === 'Widgets' && !shownWidgets.length) || (tab === 'Stickers' && !shownBadges.length)) && <p className="st-hint">Nothing found. Try another word.</p>}
        {page === 'all' && tab === 'Emojis' && <>
          <div><h3>Emojis move like this <small>· tap one on the story to change it</small></h3><div className="st-chips">{(['', ...MOVES] as const).map(name => <button key={name} type="button" className="st-chip" aria-pressed={move === name} onClick={() => { haptic(); setMove(name); }}>{MOVE_NAMES[name]}</button>)}</div></div>
          <div className="st-emoji-grid">{EMOJIS.map((emoji, index) => <button key={emoji} type="button" aria-label={`Add ${emoji}`} onClick={() => add('emoji', emoji, moving)}><span className={index < 8 && move ? `st-move st-move-${move}` : 'st-move'}>{emoji}</span></button>)}</div>
          <form className="st-other" onSubmit={event => { event.preventDefault(); if (typed.trim()) add('emoji', typed.trim(), moving); }}><input value={typed} maxLength={16} placeholder="Any other emoji" aria-label="Any other emoji" onChange={event => setTyped(event.target.value)} /><button type="submit" className="st-small" disabled={!typed.trim()}>Add</button></form></>}
        {page === 'link' && <form className="st-form" onSubmit={event => { event.preventDefault(); const url = webAddress(address); if (!url) { setWrong('This is not a web address. Example: violakrd.com'); return; } add('link', text.trim() || url.hostname.replace(/^www\./, '').slice(0, 60), { url: url.href }); }}>
          <input inputMode="url" autoCapitalize="none" autoCorrect="off" value={address} maxLength={500} placeholder="Web address" aria-label="Web address" required onChange={event => { setAddress(event.target.value); setWrong(''); }} />
          <input dir="auto" value={text} maxLength={60} placeholder="Words on the sticker (optional)" aria-label="Words on the sticker" onChange={event => setText(event.target.value)} />
          {wrong && <p className="st-error" role="alert">{wrong}</p>}<button type="submit" className="st-primary">Done</button></form>}
        {page === 'place' && <PlaceForm start={edit} onPick={(name, lat, lng) => add('place', name, { lat, lng })} />}
        {page === 'weather' && <WeatherForm onAdd={(city, temp, icon) => add('weather', city, { temp, icon })} />}
        {page === 'countdown' && <form className="st-form" onSubmit={event => { event.preventDefault(); const time = new Date(until); if (!(time.getTime() > Date.now())) { setWrong('Choose a time that is still to come.'); return; } add('countdown', text.trim(), { until: time.toISOString() }); }}>
          <input dir="auto" value={text} maxLength={60} placeholder="What are you waiting for?" aria-label="Countdown name" onChange={event => setText(event.target.value)} />
          <input type="datetime-local" value={until} min={local(new Date())} aria-label="Ends at" required onChange={event => { setUntil(event.target.value); setWrong(''); }} />
          {wrong && <p className="st-error" role="alert">{wrong}</p>}<button type="submit" className="st-primary">Done</button></form>}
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
