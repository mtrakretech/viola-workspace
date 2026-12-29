import { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { workspaceRequest } from '../../lib/workspace-request';
import { confirmDelete } from '../../lib/confirmDelete';
import { sendFile } from './sendFile';
import { Cover, type Track } from './StoryMusic';
import { message } from './stories';

type Own = { lists: string[]; songs: (Track & { list: string })[] };
const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** Songs of our own for stories. The free library has no Kurdish music. */
export function OwnSongs() {
  const [own, setOwn] = useState<Own | null>(null);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [list, setList] = useState('Kurdish');
  const [allowed, setAllowed] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [busy, setBusy] = useState('');
  const [status, setStatus] = useState<{ text: string; bad?: boolean } | null>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { workspaceRequest('stories/music/own').then(setOwn).catch(error => setStatus({ text: message(error), bad: true })); }, []);
  const choose = (next: File | null) => {
    setFile(next); setStatus(null);
    if (!next) return;
    // "Artist - Title.mp3" is how most files are named.
    const [first, ...rest] = next.name.replace(/\.[^.]+$/, '').split(/\s+[-–]\s+/);
    setTitle(before => before || (rest.length ? rest.join(' - ') : first).trim());
    if (rest.length) setArtist(before => before || first.trim());
  };
  const add = async () => {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { setStatus({ text: 'The song is larger than 20 MB.', bad: true }); return; }
    setStatus(null); setBusy('Uploading…');
    try {
      let sent = 0;
      const upload = await sendFile(file, 'audio', bytes => { sent += bytes; setBusy(sent >= file.size ? 'Saving…' : `Uploading ${Math.round(sent / file.size * 100)}%`); });
      const body = new FormData();
      body.set('upload', upload); body.set('title', title.trim()); body.set('artist', artist.trim()); body.set('list', list); body.set('allowed', '1');
      if (cover) body.set('cover', cover);
      setOwn(await workspaceRequest('stories/music/own', body));
      setStatus({ text: `"${title.trim()}" is ready in ${list}.` });
      form.current?.reset(); setFile(null); setCover(null); setTitle(''); setAllowed(false);
    } catch (error) { setStatus({ text: message(error), bad: true }); } finally { setBusy(''); }
  };
  const remove = async (song: Track) => {
    if (!await confirmDelete(`Remove "${song.title}"? Stories that already use it keep their sound.`)) return;
    try { setOwn(await workspaceRequest(`stories/music/${song.id}/remove`, {})); setStatus({ text: 'Song removed.' }); } catch (error) { setStatus({ text: message(error), bad: true }); }
  };
  return <section className="st-card"><h2>Songs</h2><p className="st-hint">Add your own songs, for example Kurdish ones. Everyone who can post finds them under Audio, on the website and in the apps.</p>
    <form ref={form} onSubmit={event => { event.preventDefault(); void add(); }}>
      <div className="st-grid">
        <label><span>Song (MP3 or M4A, up to 20 MB)</span><input type="file" accept="audio/*,.mp3,.m4a" disabled={!!busy} onChange={event => choose(event.target.files?.[0] ?? null)} /></label>
        <label><span>Picture (optional)</span><input type="file" accept="image/jpeg,image/png,image/webp" disabled={!!busy} onChange={event => setCover(event.target.files?.[0] ?? null)} /></label>
        <label><span>Song name</span><input dir="auto" maxLength={200} value={title} disabled={!!busy} onChange={event => setTitle(event.target.value)} /></label>
        <label><span>Artist</span><input dir="auto" maxLength={200} value={artist} disabled={!!busy} onChange={event => setArtist(event.target.value)} /></label>
        <label><span>List</span><select value={list} disabled={!!busy} onChange={event => setList(event.target.value)}>{(own?.lists ?? ['Kurdish']).map(name => <option key={name}>{name}</option>)}</select></label>
      </div>
      <label className="st-check-row"><input type="checkbox" checked={allowed} disabled={!!busy} onChange={event => setAllowed(event.target.checked)} /><span>Viola may use this song<small>You bought the right to use it in business stories, or the artist said yes.</small></span></label>
      {status && <p className={status.bad ? 'st-error' : 'st-ok'} role={status.bad ? 'alert' : 'status'}>{status.text}</p>}
      <div className="st-actions"><button type="submit" className="st-primary" disabled={!!busy || !file || !title.trim() || !artist.trim() || !allowed}>{busy || 'Add song'}</button></div>
    </form>
    {own?.songs.map(song => <div key={song.id} className="st-row"><Cover src={song.image} size={44} />
      <span className="st-row-main"><strong dir="auto">{song.title}</strong><small><bdi>{song.artist}</bdi> • {time(song.seconds)} • {song.list}</small></span>
      <button type="button" className="st-icon" aria-label={`Remove ${song.title}`} onClick={() => void remove(song)}><Trash2 size={17} /></button></div>)}
  </section>;
}
