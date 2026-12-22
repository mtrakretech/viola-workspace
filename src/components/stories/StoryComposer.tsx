import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Type, X } from 'lucide-react';
import { useWorkspaceDialog } from '../../lib/useWorkspaceDialog';
import { ShareFields } from './StoryShare';
import { gradient, message, type Audience, type Draft, type Feed } from './stories';

const COLORS = ['#7c3aed,#db2777', '#0ea5e9,#4f46e5', '#059669,#0f766e', '#ea580c,#e11d48', '#ca8a04,#9a3412', '#334155,#0f172a', '#be185d,#4c1d95', '#111827,#111827'];

/** Smaller upload, upright, and without the phone's hidden photo data. */
async function shrinkPhoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1920 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#111'; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', .9));
    if (!blob) throw new Error();
    return blob;
  } catch { throw new Error('This photo cannot be opened here. Try a JPG or PNG.'); } finally { URL.revokeObjectURL(url); }
}

/** Null when this browser cannot play the file; the server still checks and converts it. */
function videoSeconds(url: string): Promise<number | null> {
  return new Promise(resolve => {
    const video = document.createElement('video');
    const finish = (value: number | null) => { clearTimeout(timer); video.removeAttribute('src'); video.load(); resolve(value); };
    const timer = setTimeout(() => finish(null), 8000);
    video.preload = 'metadata'; video.onloadedmetadata = () => finish(Number.isFinite(video.duration) && video.videoWidth ? video.duration : null); video.onerror = () => finish(null);
    video.src = url;
  });
}

export function StoryComposer({ feed, draft, error: failure, onPost, onClose }: { feed: Feed; draft?: Draft; error?: string; onPost: (draft: Draft) => void; onClose: () => void }) {
  const { can } = feed;
  const panel = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const onlyText = can.text && !can.photo && !can.video;
  const [kind, setKind] = useState<Draft['kind'] | null>(draft?.kind ?? (onlyText ? 'text' : null));
  const [media, setMedia] = useState<{ file: Blob; url: string; plays: boolean } | null>(draft?.file ? { file: draft.file, url: draft.url!, plays: true } : null);
  const [caption, setCaption] = useState(draft?.caption ?? '');
  const [background, setBackground] = useState(draft?.background ?? COLORS[0]);
  const [hours, setHours] = useState<number | null>(draft?.hours ?? (can.hours.includes(24) ? 24 : can.hours[0] ?? 24));
  const [audience, setAudience] = useState<Audience>(draft?.audience ?? { team: can.share.includes('team') && can.share_default.includes('team'), clients: can.share.includes('clients') && can.share_default.includes('clients'), roles: [], users: [] });
  const [error, setError] = useState(failure ?? '');
  const [reading, setReading] = useState(false);
  useWorkspaceDialog(panel, true, onClose);
  const posted = useRef(false);
  const latest = useRef(media); latest.current = media;
  useEffect(() => () => { if (!posted.current && latest.current) URL.revokeObjectURL(latest.current.url); }, []);

  const choose = async (file?: File) => {
    if (!file) return;
    setError(''); setReading(true);
    try {
      const video = file.type.startsWith('video/') || /\.(mov|mp4|m4v|webm)$/i.test(file.name);
      if (video ? !can.video : !can.photo) throw new Error(video ? 'You cannot post videos.' : 'You cannot post photos.');
      if (video && file.size > can.video_mb * 1048576) throw new Error(`This video is larger than ${can.video_mb} MB.`);
      const blob = video ? file : await shrinkPhoto(file);
      const url = URL.createObjectURL(blob);
      const seconds = video ? await videoSeconds(url) : null;
      if (seconds !== null && seconds > can.video_seconds + .9) { URL.revokeObjectURL(url); throw new Error(`This video is ${Math.round(seconds)} seconds. The limit is ${can.video_seconds}.`); }
      if (media) URL.revokeObjectURL(media.url);
      setMedia({ file: blob, url, plays: !video || seconds !== null }); setKind(video ? 'video' : 'photo');
    } catch (reason) { setError(message(reason)); } finally { setReading(false); if (picker.current) picker.current.value = ''; }
  };

  const reach = audience.team || audience.clients || audience.roles.length > 0 || audience.users.length > 0;
  const ready = Boolean(kind && hours && reach && (kind === 'text' ? caption.trim() : media) && !reading);
  const accept = [can.photo && 'image/*', can.video && 'video/*'].filter(Boolean).join(',');

  return <div className="st-overlay" data-no-swipe-back>
    <div ref={panel} className="st-composer" role="dialog" aria-modal="true" aria-label="Add a story">
      <header className="st-head"><h2>Add a story</h2><button type="button" className="st-icon" aria-label="Close" onClick={onClose}><X size={20} /></button></header>
      <input ref={picker} type="file" accept={accept} hidden onChange={event => void choose(event.target.files?.[0])} />
      <div className="st-compose-body">
        {!kind && <div className="st-start">
          {(can.photo || can.video) && <button type="button" disabled={reading} onClick={() => picker.current?.click()}><ImagePlus size={28} aria-hidden="true" /><strong>{can.photo && can.video ? 'Photo or video' : can.photo ? 'Photo' : 'Video'}</strong><small>{reading ? 'Opening…' : can.video ? `Videos up to ${can.video_seconds} seconds, ${can.video_mb} MB` : 'From your device'}</small></button>}
          {can.text && <button type="button" onClick={() => { setKind('text'); setError(''); }}><Type size={28} aria-hidden="true" /><strong>Text</strong><small>Words on a colour</small></button>}
        </div>}
        {kind && <>
          <div className="st-preview" style={kind === 'text' ? { background: gradient(background) } : undefined}>
            {kind === 'text' && <p dir="auto" className="st-text">{caption || 'Your words appear here'}</p>}
            {kind === 'photo' && media && <img src={media.url} alt="Preview" />}
            {kind === 'video' && media && (media.plays ? <video src={media.url} controls playsInline muted /> : <p className="st-hint">This device cannot preview the video. It will be converted after you post it.</p>)}
            {kind !== 'text' && caption.trim() && <p dir="auto" className="st-caption">{caption}</p>}
          </div>
          <div className="st-form">
            <div className="st-field"><h3>{kind === 'text' ? 'Your words' : 'Caption'}</h3><textarea dir="auto" rows={3} maxLength={700} value={caption} onChange={event => setCaption(event.target.value)} placeholder={kind === 'text' ? 'Write something' : 'Optional'} aria-label={kind === 'text' ? 'Story text' : 'Caption'} /></div>
            {kind === 'text' && <div className="st-swatches" role="group" aria-label="Background">{COLORS.map((color, index) => <button key={color} type="button" aria-label={`Colour ${index + 1}`} aria-pressed={color === background} style={{ background: gradient(color) }} onClick={() => setBackground(color)} />)}</div>}
            <ShareFields feed={feed} audience={audience} onAudience={setAudience} hours={hours} onHours={setHours} />
            {!onlyText && <button type="button" className="st-link" onClick={() => { if (media) URL.revokeObjectURL(media.url); setMedia(null); setKind(null); setError(''); }}>Start again with something else</button>}
          </div>
        </>}
      </div>
      {error && <p className="st-error" role="alert">{error}</p>}
      {kind && <footer className="st-foot"><button type="button" className="st-primary" disabled={!ready} onClick={() => { posted.current = true; onPost({ kind, file: media?.file, url: media?.url, caption: caption.trim(), background, hours: hours!, audience }); }}>{reach ? 'Post story' : 'Choose who can see it'}</button></footer>}
    </div>
  </div>;
}
