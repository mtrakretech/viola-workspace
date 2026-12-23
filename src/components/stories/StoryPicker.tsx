import { useEffect, useState } from 'react';
import { BarChart3, Camera, Check, Copy, ImagePlus, LayoutGrid, Music, Settings, X } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';

export type Item = { id: number; file: File; url: string; video: boolean };
export const isVideo = (file: File) => file.type.startsWith('video/') || /\.(mov|mp4|m4v|webm)$/i.test(file.name);

/** What was chosen from the phone stays here until the app is closed: a website cannot open the phone's gallery by itself. */
let recents: Item[] = []; let count = 0;
export function remember(files: File[]) {
  const items = files.map(file => ({ id: ++count, file, url: URL.createObjectURL(file), video: isVideo(file) }));
  recents = [...items, ...recents];
  recents.splice(30).forEach(item => URL.revokeObjectURL(item.url));
  return items;
}

export function StoryPicker({ busy, fetching, error, version, canText, canPhoto, onBrowse, onCamera, onPick, onMusic, onAsk, onCollage, onShare, onSettings, onClose }: {
  busy: boolean; fetching: boolean; error: string; version: number; canText: boolean; canPhoto: boolean; onBrowse: () => void; onCamera: () => void; onPick: (item: Item) => void; onMusic: () => void; onAsk: () => void; onCollage: (items: Item[]) => void; onShare: (items: Item[]) => void; onSettings: () => void; onClose: () => void;
}) {
  const [selecting, setSelecting] = useState(false);
  const [chosen, setChosen] = useState<number[]>([]);
  const [failed, setFailed] = useState<number[]>([]);
  const items = recents;
  useEffect(() => { if (version && items.length > 1) setSelecting(true); }, [version]); // eslint-disable-line react-hooks/exhaustive-deps
  const picked = chosen.map(id => items.find(item => item.id === id)).filter((item): item is Item => Boolean(item));
  const joins = canPhoto && picked.length > 1 && picked.length < 7 && picked.every(item => !item.video);
  const tap = (item: Item) => { haptic(); if (!selecting) onPick(item); else setChosen(all => (all.includes(item.id) ? all.filter(id => id !== item.id) : all.length < 10 ? [...all, item.id] : all)); };
  return <div className="st-pick">
    <header><button type="button" className="st-icon" aria-label="Close" onClick={onClose}><X size={28} /></button><h2>Add to story</h2><button type="button" className="st-icon" aria-label="Story settings" onClick={onSettings}><Settings size={25} /></button></header>
    <div className="st-pick-body">
      <div className="st-cards">
        {canText && <button type="button" onClick={onAsk}><i style={{ background: 'linear-gradient(145deg,#ff4d6d,#a307ba)' }}><BarChart3 size={26} /></i>Poll</button>}
        {canText && <button type="button" onClick={onMusic}><i style={{ background: 'linear-gradient(145deg,#fdcb5c,#ed4956)' }}><Music size={26} /></i>Music</button>}
        {canPhoto && <button type="button" onClick={() => { haptic(); setSelecting(true); if (items.filter(item => !item.video).length < 2) onBrowse(); }}><i style={{ background: 'linear-gradient(145deg,#38bdf8,#5b3df5)' }}><LayoutGrid size={26} /></i>Collage</button>}
      </div>
      <div className="st-pick-line"><h3>Recents</h3>{items.length > 0 && <button type="button" aria-pressed={selecting} onClick={() => { haptic(); setSelecting(!selecting); setChosen([]); }}><Copy size={18} />{selecting ? 'Cancel' : 'Select'}</button>}</div>
      {error && <p className="st-error" role="alert">{error}</p>}
      <div className="st-pick-grid">
        <button type="button" aria-label="Open the camera" onClick={onCamera}><Camera size={32} fill="currentColor" stroke="#16191d" /></button>
        <button type="button" onClick={onBrowse}><ImagePlus size={30} /><span>{fetching ? 'Opening…' : 'Phone photos'}</span></button>
        {items.map(item => { const at = chosen.indexOf(item.id); return <button key={item.id} type="button" aria-label={`${item.video ? 'Video' : 'Photo'} ${item.file.name}`} aria-pressed={selecting ? at >= 0 : undefined} disabled={busy || failed.includes(item.id)} onClick={() => tap(item)}>
          {failed.includes(item.id) ? <span>Cannot be opened</span> : item.video ? <video src={`${item.url}#t=0.1`} muted playsInline preload="metadata" /> : <img src={item.url} alt="" decoding="async" onError={() => setFailed(all => [...all, item.id])} />}
          {item.video && <small>Video</small>}{selecting && <b>{at >= 0 ? at + 1 : ''}</b>}</button>; })}
      </div>
      {!items.length && <p className="st-hint">Tap “Phone photos” and choose one or more. They appear here.</p>}
    </div>
    {selecting && picked.length > 0 ? <footer>{joins && <button type="button" className="st-small" disabled={busy} onClick={() => onCollage(picked)}><LayoutGrid size={18} />Collage</button>}
      <button type="button" className="st-primary" disabled={busy} onClick={() => (picked.length === 1 ? onPick(picked[0]) : onShare(picked))}>{busy ? 'Opening…' : picked.length === 1 ? 'Next' : <><Check size={18} />Share {picked.length} stories</>}</button></footer> : <strong className="st-pick-name">STORY</strong>}
  </div>;
}
