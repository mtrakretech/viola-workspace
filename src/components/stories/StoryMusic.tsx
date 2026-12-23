import { useEffect, useRef, useState } from 'react';
import { Bookmark, Mic, Music, Pause, Play, Search } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { workspaceRequest } from '../../lib/workspace-request';
import { mediaUrl, message } from './stories';

/** Named beside the story: the licence of these free songs asks for it. */
export type Song = { id: number; title: string; artist: string; cover: boolean; page: string; license: string; license_url: string };
export type Track = Song & { seconds: number; image: string | null; saved: boolean };

const SHELVES = ['Pop', 'Hip hop', 'Chill', 'Happy', 'Cinematic', 'Dance', 'Acoustic', 'Oriental'];
const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const kept = new Map<string, { tracks: Track[]; limited: boolean }>();
let lastShelf = 'Pop';

export function Cover({ src, size }: { src: string | null; size: number }) {
  const [failed, setFailed] = useState(false);
  return <span className="st-cover" style={{ width: size, height: size }}>{src && !failed ? <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} /> : <Music size={size * .45} />}</span>;
}

export function MusicList({ busy, voice, onFile, onVoice, onPick, onListening }: { busy: boolean; voice: boolean; onFile: () => void; onVoice: () => void; onPick: (track: Track) => void; onListening: (value: boolean) => void }) {
  const [shelf, setShelf] = useState(lastShelf);
  const [words, setWords] = useState('');
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [limited, setLimited] = useState(false);
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(0);
  const player = useRef<HTMLAudioElement>(null);
  const turn = useRef(0);
  const listening = useRef(onListening); listening.current = onListening;
  const quiet = () => { player.current?.pause(); setPlaying(0); };
  useEffect(() => { listening.current(playing > 0); }, [playing]);
  // A voice-over keeps the story silent by itself, so this only gives back what it took.
  const heard = useRef(false); heard.current = playing > 0;
  useEffect(() => () => { if (heard.current) listening.current(false); }, []);

  const load = async (name: string, query: string) => {
    const mine = ++turn.current; setError(''); quiet();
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
    setPlaying(track.id); setError(''); audio.src = mediaUrl(`stories/music/${track.id}/play`);
    void audio.play().catch(reason => { if ((reason as Error).name !== 'AbortError') { setPlaying(0); setError('This song cannot be played now.'); } });
  };
  const save = async (track: Track) => {
    haptic(); const saved = !track.saved;
    const mark = (value: boolean) => { const change = (all: Track[]) => all.map(item => (item.id === track.id ? { ...item, saved: value } : item)); setTracks(all => all && change(all)); kept.forEach((entry, key) => kept.set(key, { ...entry, tracks: change(entry.tracks) })); };
    mark(saved);
    try { await workspaceRequest(`stories/music/${track.id}/favorite`, { saved }); } catch (reason) { mark(!saved); setError(message(reason)); }
  };
  return <>
    <audio ref={player} preload="none" onEnded={() => setPlaying(0)} />
    <form className="st-find" role="search" onSubmit={event => { event.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); search(); }}><Search size={18} /><input type="search" enterKeyHint="search" aria-label="Search songs" placeholder="Search songs or artists" value={words} onChange={event => setWords(event.target.value)} />{words.trim().length > 1 && <button type="submit">Search</button>}</form>
    <div className="st-shelves">{['Saved', ...SHELVES].map(name => <button key={name} type="button" className="st-chip" aria-pressed={shelf === name} onClick={() => { haptic(); setWords(''); setShelf(name); }}>{name === 'Saved' && <Bookmark size={15} />}{name}</button>)}</div>
    {error && <p className="st-error" role="alert">{error}</p>}
    {limited && shelf !== 'Saved' && tracks && <p className="st-hint">The song service has reached its search limit for now. These songs come from your own library.</p>}
    <ul className="st-songs" aria-busy={!tracks}>{!tracks ? <li className="st-hint">Looking for songs…</li> : tracks.map(track => <li key={track.id}>
      <button type="button" className="st-listen" aria-label={`${playing === track.id ? 'Pause' : 'Listen to'} ${track.title}`} onClick={() => listen(track)}><Cover src={track.image} size={50} />{playing === track.id ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}</button>
      <button type="button" className="st-song" disabled={busy} onClick={() => { quiet(); onPick(track); }}><strong dir="auto">{track.title}</strong><small><bdi>{track.artist}</bdi> · {time(track.seconds)}</small></button>
      <button type="button" className="st-icon" aria-label={track.saved ? `Remove ${track.title} from saved` : `Save ${track.title}`} aria-pressed={track.saved} onClick={() => void save(track)}><Bookmark size={22} fill={track.saved ? 'currentColor' : 'none'} /></button></li>)}</ul>
    {tracks && !tracks.length && !error && <p className="st-hint">{shelf === 'Saved' ? 'Tap the bookmark on a song to keep it here.' : 'No songs found. Try another word.'}</p>}
    <div className="st-kinds"><button type="button" disabled={busy} onClick={() => { quiet(); onFile(); }}><Music size={20} />{busy ? 'Opening…' : 'My music file'}</button>{voice && <button type="button" disabled={busy} onClick={() => { quiet(); onVoice(); }}><Mic size={20} />Voice-over</button>}</div>
    <p className="st-hint">These songs are free to use. The artist's name shows on your story.</p>
  </>;
}
