import { useEffect, useMemo, useRef, useState } from 'react';
import { preconnect } from 'react-dom';
import { Bookmark, Music, Pause, Play, Plus, Search, X } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { workspaceRequest } from '../../lib/workspace-request';
import { calm, mediaUrl, message } from './stories';
import { askSongs, isFresh, markSong, SAVED, shelf as start, songList } from './songLists';

/** Named beside the story: the licence of these free songs asks for it. */
export type Song = { id: number; title: string; artist: string; cover: boolean; page: string; license: string; license_url: string };
export type Track = Song & { seconds: number; image: string | null; saved: boolean };

const SHELVES = ['Kurdish', 'Chill', 'Lofi', 'Cozy', 'Acoustic', 'Pop', 'Oriental', 'Happy', 'Dance', 'Ambient', 'Midnight', 'Cinematic', 'Hip hop'];
const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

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

export function MusicList({ onPick, onListening, onClose, children }: { children?: React.ReactNode; onClose: () => void; onPick: (track: Track) => void; onListening: (value: boolean) => void }) {
  const [shelf, setShelf] = useState(start.last);
  const [words, setWords] = useState('');
  const [tracks, setTracks] = useState<Track[] | null>(() => songList(start.last === 'Saved' ? SAVED : start.last.toLowerCase())?.tracks ?? null);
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
    const key = name === 'Saved' ? SAVED : query; const before = songList(key);
    setTracks(before?.tracks ?? null); setLimited(before?.limited ?? false);
    if (before && key !== SAVED && isFresh(before)) return;
    try {
      const data = await askSongs(key);
      // The list does not change under the finger of someone who is already listening.
      if (mine === turn.current && !(before && heard.current)) { setTracks(data.tracks); setLimited(data.limited); }
    } catch (reason) { if (mine === turn.current && !before) { setTracks([]); setError(message(reason)); } }
  };
  useEffect(() => { if (shelf) { start.last = shelf; void load(shelf, shelf.toLowerCase()); } }, [shelf]); // eslint-disable-line react-hooks/exhaustive-deps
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
    const mark = (value: boolean) => { setTracks(all => all && all.map(item => (item.id === track.id ? { ...item, saved: value } : item))); markSong(track.id, value); };
    mark(saved);
    try { await workspaceRequest(`stories/music/${track.id}/favorite`, { saved }); } catch (reason) { mark(!saved); setError(message(reason)); }
  };
  // The first song starts sooner when the way to its source is already open.
  useEffect(() => preconnect('https://prod-1.storage.jamendo.com'), []);
  const first = current || tracks?.[0]?.id || 0;
  const pick = (track: Track) => { quiet(); onPick(track); };
  const button = (track: Track) => <button type="button" className="st-toggle" aria-label={`${playing === track.id ? 'Pause' : 'Listen to'} ${track.title}`} onClick={() => listen(track)}>{playing === track.id ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}</button>;
  return <div ref={page} className="st-audio">
    <audio ref={player} preload="none" onEnded={() => { setPlaying(0); show(0, 0); }} onTimeUpdate={event => { const { currentTime, duration } = event.currentTarget; const track = tracks?.find(item => item.id === current); show(currentTime, Number.isFinite(duration) ? duration : track?.seconds ?? 0); }} />
    <header><form className="st-find" role="search" onSubmit={event => { event.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); search(); }}><Search size={18} /><input type="search" enterKeyHint="search" aria-label="Search songs" placeholder="Search songs or artists" value={words} onChange={event => setWords(event.target.value)} />{words.trim().length > 1 && <button type="submit">Search</button>}</form>
      <button type="button" className="st-glass st-round" aria-label="Saved songs" aria-pressed={shelf === 'Saved'} onClick={() => { haptic(); setWords(''); setShelf('Saved'); }}><Bookmark size={19} fill={shelf === 'Saved' ? 'currentColor' : 'none'} /></button>
      <button type="button" className="st-glass st-round" aria-label="Close audio" onClick={onClose}><X size={22} strokeWidth={1.75} /></button></header>
    <div className="st-sheet-body">
      <div className="st-moods">{SHELVES.map(name => <button key={name} type="button" aria-pressed={shelf === name} onClick={() => { haptic(); setWords(''); setShelf(name); }}>{name}</button>)}</div>
      {children}
      {error && <p className="st-error" role="alert">{error}</p>}
      {limited && shelf !== 'Saved' && tracks && <p className="st-hint">The song service has reached its search limit for now. These songs come from your own library.</p>}
      {tracks && tracks.length > 0 && <div ref={cards} className="st-players">{tracks.map(track => <article key={track.id} className={`st-player${first === track.id ? ' is-current' : ''}${playing === track.id ? ' is-playing' : ''}`}>
        <Cover src={track.image} size={72} />
        <div className="st-about"><strong dir="auto">{track.title}</strong><small dir="auto">{track.artist}</small></div>
        <button type="button" className="st-main st-use" aria-label={`Use ${track.title}`} onClick={() => pick(track)}>Use</button>
        <div className="st-seek">{button(track)}{current === track.id ? <><input ref={slider} type="range" min={0} max={track.seconds} step={.1} defaultValue={0} aria-label="Place in the song" onChange={event => { const audio = player.current; if (audio) { audio.currentTime = Number(event.target.value); show(audio.currentTime, Number(event.target.max)); } }} /><span ref={passed}>0:00</span></> : <><span className="st-rail" /><span>{time(track.seconds)}</span></>}</div>
      </article>)}</div>}
      <ul className="st-songs" aria-busy={!tracks}>{!tracks ? <li className="st-hint">Looking for songs…</li> : tracks.map(track => <li key={track.id} className={current === track.id ? 'is-current' : undefined}>
        <button type="button" className="st-listen" aria-label={`${playing === track.id ? 'Pause' : 'Listen to'} ${track.title}`} onClick={() => listen(track)}><Cover src={track.image} size={52} />{playing === track.id ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}</button>
        <button type="button" className="st-song" onClick={() => listen(track)}><strong dir="auto">{track.title}</strong><small><bdi>{track.artist}</bdi> • {time(track.seconds)}</small>{current === track.id && <Wave id={track.id} />}</button>
        <button type="button" className="st-icon" aria-label={track.saved ? `Remove ${track.title} from saved` : `Save ${track.title}`} aria-pressed={track.saved} onClick={() => void save(track)}><Bookmark size={20} fill={track.saved ? 'currentColor' : 'none'} /></button>
        <button type="button" className="st-add" aria-label={`Use ${track.title}`} onClick={() => pick(track)}><Plus size={18} /></button></li>)}</ul>
      {tracks && !tracks.length && !error && <p className="st-hint">{shelf === 'Saved' ? 'Tap the bookmark on a song to keep it here.' : shelf === 'Kurdish' ? 'Kurdish songs appear here when an admin adds them in Stories settings.' : 'No songs found. Try another word.'}</p>}
    </div>
  </div>;
}
