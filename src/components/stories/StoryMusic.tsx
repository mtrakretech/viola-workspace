import { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Mic, Music, Pause, Play, Plus, Search, X } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { workspaceRequest } from '../../lib/workspace-request';
import { calm, mediaUrl, message } from './stories';

/** Named beside the story: the licence of these free songs asks for it. */
export type Song = { id: number; title: string; artist: string; cover: boolean; page: string; license: string; license_url: string };
export type Track = Song & { seconds: number; image: string | null; saved: boolean };

/** Two rows, so each pair stands one above the other. The number is the hue of the button. */
const SHELVES: [string, string, number][] = [['Cozy', '❄️', 210], ['Lofi', '🎧', 268], ['Chill', '☕', 200], ['Midnight', '🌙', 232], ['Acoustic', '🎸', 24], ['Ambient', '✨', 155], ['Pop', '🎤', 330], ['Oriental', '🪕', 40], ['Happy', '😊', 48], ['Dance', '💃', 350], ['Cinematic', '🎬', 190], ['Hip hop', '🔥', 12]];
const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const kept = new Map<string, { tracks: Track[]; limited: boolean }>();
let lastShelf = 'Chill';

/** A shape of its own for every song, made from its number. It shows how far the song has played, not its real loudness. */
function wave(id: number, bars: number) {
  let path = '';
  for (let at = 0; at < bars; at++) { const swell = Math.abs(Math.sin(at * (.07 + id % 5 * .02) + id)) * .8 + .2; const height = 2 + 22 * swell * (.3 + .7 * Math.abs(Math.sin(id * 1.7 + at * 2.31))); path += `M${at * 4 + 2} ${(13 - height / 2).toFixed(1)}v${height.toFixed(1)}`; }
  return path;
}
function Wave({ id, bars = 56 }: { id: number; bars?: number }) {
  const path = useMemo(() => wave(id, bars), [id, bars]); const box = `0 0 ${bars * 4} 26`;
  return <span className="st-wave" aria-hidden="true"><svg viewBox={box} preserveAspectRatio="none"><path d={path} /></svg><svg viewBox={box} preserveAspectRatio="none"><path d={path} /></svg></span>;
}

export function Cover({ src, size }: { src: string | null; size: number }) {
  const [failed, setFailed] = useState(false);
  return <span className="st-cover" style={{ width: size, height: size }}>{src && !failed ? <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} /> : <Music size={size * .45} />}</span>;
}

export function MusicList({ busy, voice, onFile, onVoice, onPick, onListening, onClose, children }: { children?: React.ReactNode; onClose: () => void; busy: boolean; voice: boolean; onFile: () => void; onVoice: () => void; onPick: (track: Track) => void; onListening: (value: boolean) => void }) {
  const [shelf, setShelf] = useState(lastShelf);
  const [words, setWords] = useState('');
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [limited, setLimited] = useState(false);
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(0);
  /** The song on the big card; it stays there when it is paused. */
  const [current, setCurrent] = useState(0);
  const cards = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const passed = useRef<HTMLSpanElement>(null);
  const player = useRef<HTMLAudioElement>(null);
  const turn = useRef(0);
  const listening = useRef(onListening); listening.current = onListening;
  const quiet = () => { player.current?.pause(); setPlaying(0); };
  useEffect(() => { listening.current(playing > 0); }, [playing]);
  // A voice-over keeps the story silent by itself, so this only gives back what it took.
  const heard = useRef(false); heard.current = playing > 0;
  useEffect(() => () => { if (heard.current) listening.current(false); }, []);

  /** Written straight into the page: a React update for every step of the song would be wasted work. */
  const show = (at: number, length: number) => {
    page.current?.style.setProperty('--at', String(length ? Math.min(1, at / length) : 0));
    if (slider.current) { slider.current.max = String(length || 1); slider.current.value = String(at); }
    if (passed.current) passed.current.textContent = time(at);
  };
  useEffect(() => {
    const row = cards.current; const card = row?.querySelector<HTMLElement>('.is-current');
    if (row && card) row.scrollTo({ left: card.offsetLeft + card.offsetWidth / 2 - row.clientWidth / 2, behavior: calm() ? 'auto' : 'smooth' });
  }, [current, tracks]);
  const load = async (name: string, query: string) => {
    const mine = ++turn.current; setError(''); quiet();
    setCurrent(0); show(0, 0);
    const before = kept.get(query); if (before) { setTracks(before.tracks); setLimited(before.limited); return; }
    setTracks(null);
    try {
      const data = await workspaceRequest(`stories/music?${name === 'Saved' ? 'saved=1' : `online=1&q=${encodeURIComponent(query)}`}`);
      if (name !== 'Saved' && !data.limited) kept.set(query, data);
      if (mine === turn.current) { setTracks(data.tracks); setLimited(data.limited); }
    } catch (reason) { if (mine === turn.current) { setTracks([]); setError(message(reason)); } }
  };
  useEffect(() => { if (shelf) { lastShelf = shelf; void load(shelf, shelf.toLowerCase()); } }, [shelf]); // eslint-disable-line react-hooks/exhaustive-deps
  const search = () => { const query = words.trim().toLowerCase(); if (query.length < 2) return; haptic(); setShelf(''); void load('', query); };
  const listen = (track: Track) => {
    haptic(); const audio = player.current;
    if (!audio) return;
    if (playing === track.id) { quiet(); return; }
    setPlaying(track.id); setError('');
    if (current !== track.id) { setCurrent(track.id); show(0, track.seconds); audio.src = mediaUrl(`stories/music/${track.id}/play`); }
    void audio.play().catch(reason => { if ((reason as Error).name !== 'AbortError') { setPlaying(0); setError('This song cannot be played now.'); } });
  };
  const save = async (track: Track) => {
    haptic(); const saved = !track.saved;
    const mark = (value: boolean) => { const change = (all: Track[]) => all.map(item => (item.id === track.id ? { ...item, saved: value } : item)); setTracks(all => all && change(all)); kept.forEach((entry, key) => kept.set(key, { ...entry, tracks: change(entry.tracks) })); };
    mark(saved);
    try { await workspaceRequest(`stories/music/${track.id}/favorite`, { saved }); } catch (reason) { mark(!saved); setError(message(reason)); }
  };
  const first = current || tracks?.[0]?.id || 0;
  const pick = (track: Track) => { quiet(); onPick(track); };
  const button = (track: Track) => <button type="button" className="st-toggle" aria-label={`${playing === track.id ? 'Pause' : 'Listen to'} ${track.title}`} onClick={() => listen(track)}>{playing === track.id ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}</button>;
  return <div ref={page} className="st-audio">
    <audio ref={player} preload="none" onEnded={() => { setPlaying(0); show(0, 0); }} onTimeUpdate={event => { const { currentTime, duration } = event.currentTarget; const track = tracks?.find(item => item.id === current); show(currentTime, Number.isFinite(duration) ? duration : track?.seconds ?? 0); }} />
    <header><form className="st-find" role="search" onSubmit={event => { event.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); search(); }}><Search size={18} /><input type="search" enterKeyHint="search" aria-label="Search songs" placeholder="Search songs or artists" value={words} onChange={event => setWords(event.target.value)} />{words.trim().length > 1 && <button type="submit">Search</button>}</form>
      <button type="button" className="st-glass st-round" aria-label="Saved songs" aria-pressed={shelf === 'Saved'} onClick={() => { haptic(); setWords(''); setShelf('Saved'); }}><Bookmark size={19} fill={shelf === 'Saved' ? 'currentColor' : 'none'} /></button>
      <button type="button" className="st-glass st-round" aria-label="Close audio" onClick={onClose}><X size={22} strokeWidth={1.75} /></button></header>
    <div className="st-sheet-body">
      <div className="st-moods">{SHELVES.map(([name, emoji, hue]) => <button key={name} type="button" style={{ '--hue': hue } as React.CSSProperties} aria-pressed={shelf === name} onClick={() => { haptic(); setWords(''); setShelf(name); }}>{name} <span aria-hidden="true">{emoji}</span></button>)}</div>
      {children}
      {error && <p className="st-error" role="alert">{error}</p>}
      {limited && shelf !== 'Saved' && tracks && <p className="st-hint">The song service has reached its search limit for now. These songs come from your own library.</p>}
      {tracks && tracks.length > 0 && <div ref={cards} className="st-players">{tracks.map(track => <article key={track.id} className={`st-player${first === track.id ? ' is-current' : ''}${playing === track.id ? ' is-playing' : ''}`}>
        <button type="button" className="st-blue st-add" aria-label={`Use ${track.title}`} disabled={busy} onClick={() => pick(track)}><Plus size={20} /></button>
        <div className="st-disc"><i aria-hidden="true" /><Cover src={track.image} size={104} /><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" /><circle cx="50" cy="50" r="48" pathLength="1" /></svg><i aria-hidden="true" /></div>
        <strong dir="auto">{track.title}</strong><small dir="auto">{track.artist}</small>
        <div className="st-seek">{button(track)}{current === track.id ? <><input ref={slider} type="range" min={0} max={track.seconds} step={.1} defaultValue={0} aria-label="Place in the song" onChange={event => { const audio = player.current; if (audio) { audio.currentTime = Number(event.target.value); show(audio.currentTime, Number(event.target.max)); } }} /><span ref={passed}>0:00</span></> : <><span className="st-rail" /><span>{time(track.seconds)}</span></>}</div>
      </article>)}</div>}
      <ul className="st-songs" aria-busy={!tracks}>{!tracks ? <li className="st-hint">Looking for songs…</li> : tracks.map(track => <li key={track.id} className={current === track.id ? 'is-current' : undefined}>
        <button type="button" className="st-listen" aria-label={`${playing === track.id ? 'Pause' : 'Listen to'} ${track.title}`} onClick={() => listen(track)}><Cover src={track.image} size={56} />{playing === track.id ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}</button>
        <button type="button" className="st-song" onClick={() => listen(track)}><strong dir="auto">{track.title}</strong><small><bdi>{track.artist}</bdi> • {time(track.seconds)}</small><Wave id={track.id} /></button>
        <button type="button" className="st-icon" aria-label={track.saved ? `Remove ${track.title} from saved` : `Save ${track.title}`} aria-pressed={track.saved} onClick={() => void save(track)}><Bookmark size={20} fill={track.saved ? 'currentColor' : 'none'} /></button>
        <button type="button" className="st-blue st-add" aria-label={`Use ${track.title}`} disabled={busy} onClick={() => pick(track)}><Plus size={22} /></button></li>)}</ul>
      {tracks && !tracks.length && !error && <p className="st-hint">{shelf === 'Saved' ? 'Tap the bookmark on a song to keep it here.' : 'No songs found. Try another word.'}</p>}
      {tracks && tracks.length > 0 && <p className="st-hint">These songs are free to use. People can tap the song on your story to see the artist.</p>}
    </div>
    <footer className="st-kinds"><button type="button" disabled={busy} onClick={() => { quiet(); onFile(); }}><Music />{busy ? 'Opening…' : 'My music file'}</button>{voice && <button type="button" disabled={busy} onClick={() => { quiet(); onVoice(); }}><Mic />Voice-over</button>}</footer>
  </div>;
}
