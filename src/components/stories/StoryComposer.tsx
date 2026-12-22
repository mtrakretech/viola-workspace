import { useCallback, useEffect, useRef, useState } from 'react';
import { MovableWords, WordsEditor } from './StoryWords';
import { BACKS, packWords, readWords, START } from './words';
import { CircleStop, Image as ImageIcon, RefreshCw, Type, X, Zap, ZapOff } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { useWorkspaceDialog } from '../../lib/useWorkspaceDialog';
import { Face } from './StoryShare';
import { fitMedia, gradient, hoursLabel, message, type Draft, type Feed } from './stories';

// Other recordings carry no length, so the server could not check them.
const RECORD = typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('video/mp4');

async function toJpeg(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', .9));
  if (!blob) throw new Error('The photo could not be saved. Please try again.');
  return blob;
}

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
    return await toJpeg(canvas);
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

type Media = { file: Blob; url: string; plays: boolean };

export function StoryComposer({ feed, draft, error: failure, onPost, onClose }: { feed: Feed; draft?: Draft; error?: string; onPost: (draft: Draft) => void; onClose: () => void }) {
  const { can } = feed;
  const panel = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const onlyText = !can.photo && !can.video;
  const [kind, setKind] = useState<Draft['kind'] | null>(draft?.kind ?? (onlyText ? 'text' : null));
  const [media, setMedia] = useState<Media | null>(draft?.file ? { file: draft.file, url: draft.url!, plays: true } : null);
  const [caption, setCaption] = useState(draft?.caption ?? '');
  const [words, setWords] = useState(readWords(draft?.background) ?? START);
  const [typing, setTyping] = useState(onlyText && !draft);
  const [error, setError] = useState(failure ?? '');
  const [reading, setReading] = useState(false);
  const back = () => { if (media) URL.revokeObjectURL(media.url); setMedia(null); setError(''); setCaption(''); setWords(START); setTyping(false); if (kind && !onlyText) setKind(null); else onClose(); };
  useWorkspaceDialog(panel, true, back);
  const posted = useRef(false);
  const latest = useRef(media); latest.current = media;
  useEffect(() => () => { if (!posted.current && latest.current) URL.revokeObjectURL(latest.current.url); }, []);

  // Who sees it and for how long come from the Stories settings; both can be changed later under More.
  const audience = draft?.audience ?? { team: can.share.includes('team') && can.share_default.includes('team'), clients: can.share.includes('clients') && can.share_default.includes('clients'), roles: [], users: [] };
  const hours = draft?.hours ?? (can.hours.includes(24) ? 24 : can.hours[0] ?? 24);
  const reach = [audience.team && 'Team', audience.clients && 'Clients'].filter(Boolean).join(' and ');

  const take = useCallback((file: Blob, type: 'photo' | 'video', plays = true) => { setMedia({ file, url: URL.createObjectURL(file), plays }); setKind(type); setError(''); }, []);
  const choose = async (file?: File) => {
    if (!file) return;
    setError(''); setReading(true);
    try {
      const video = file.type.startsWith('video/') || /\.(mov|mp4|m4v|webm)$/i.test(file.name);
      if (video ? !can.video : !can.photo) throw new Error(video ? 'You cannot post videos.' : 'You cannot post photos.');
      if (video && file.size > can.video_mb * 1048576) throw new Error(`This video is larger than ${can.video_mb} MB.`);
      if (!video) { take(await shrinkPhoto(file), 'photo'); return; }
      const url = URL.createObjectURL(file);
      const seconds = await videoSeconds(url);
      URL.revokeObjectURL(url);
      if (seconds !== null && seconds > can.video_seconds + .9) throw new Error(`This video is ${Math.round(seconds)} seconds. The limit is ${can.video_seconds}.`);
      take(file, 'video', seconds !== null);
    } catch (reason) { setError(message(reason)); } finally { setReading(false); if (picker.current) picker.current.value = ''; }
  };
  const post = () => { haptic(); posted.current = true; onPost({ kind: kind!, file: media?.file, url: media?.url, caption: caption.trim(), background: packWords(words), hours, audience }); };

  return <div className="st-viewer" data-no-swipe-back>
    <div ref={panel} className="st-stage st-camera-in" role="dialog" aria-modal="true" aria-label="Add a story">
      <input ref={picker} type="file" accept={[can.photo && 'image/*', can.video && 'video/*'].filter(Boolean).join(',')} hidden onChange={event => void choose(event.target.files?.[0])} />
      {!kind && <Camera feed={feed} busy={reading} onTake={take} onError={setError} onText={() => { setKind('text'); setTyping(true); setError(''); }} onGallery={() => picker.current?.click()} onClose={onClose} />}
      {kind && <>
        <div className="st-frame" style={kind === 'text' ? { background: gradient(BACKS[words.back]) } : undefined} onClick={() => setTyping(true)}>
          {kind === 'photo' && media && <img src={media.url} alt="Your photo" onLoad={fitMedia} />}
          {kind === 'video' && media && (media.plays ? <video src={media.url} autoPlay loop playsInline onLoadedMetadata={fitMedia} /> : <p className="st-status">This phone cannot preview the video. It will be converted after you post it.</p>)}
          {typing ? <WordsEditor text={caption} words={words} onText={setCaption} onWords={setWords} onDone={() => { if (!caption.trim()) setCaption(''); setTyping(false); }}
            colours={kind === 'text' && <button type="button" className="st-colour" aria-label="Change background" style={{ background: gradient(BACKS[words.back]) }} onClick={() => { haptic(); setWords({ ...words, back: (words.back + 1) % BACKS.length }); }} />} />
            : caption.trim() ? <MovableWords text={caption.trim()} words={words} onChange={setWords} onEdit={() => setTyping(true)} onRemove={() => { setCaption(''); setWords({ ...START, back: words.back }); }} />
            : <p className="st-tap">Tap to type</p>}
          {!typing && <div className="st-tools" onClick={event => event.stopPropagation()}><button type="button" className="st-icon" aria-label="Back" onClick={back}><X size={28} /></button>
            <button type="button" className="st-icon st-aa" aria-label="Add text" onClick={() => setTyping(true)}>Aa</button></div>}
          {error && <p className="st-notice st-camera-note" role="alert">{error}</p>}
        </div>
        <footer className="st-bar"><button type="button" className="st-share" disabled={!reach || (kind === 'text' ? !caption.trim() : !media)} onClick={post}><Face person={feed.me} size={32} /><span><strong>Your story</strong><small>{reach ? `${reach} · ${hoursLabel(hours)}` : 'No default audience is set in Stories settings'}</small></span></button></footer>
      </>}
    </div>
  </div>;
}

function Camera({ feed, busy, onTake, onError, onText, onGallery, onClose }: { feed: Feed; busy: boolean; onTake: (file: Blob, kind: 'photo' | 'video') => void; onError: (text: string) => void; onText: () => void; onGallery: () => void; onClose: () => void }) {
  const { can } = feed;
  const view = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const hold = useRef(0);
  const limit = useRef(0);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [flash, setFlash] = useState(false);
  const [lit, setLit] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  const [recording, setRecording] = useState(false);
  const [problem, setProblem] = useState('');
  const canRecord = can.video && RECORD;

  useEffect(() => {
    let active = true;
    const open = async () => {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error();
      const video = { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } };
      if (canRecord) try { return await navigator.mediaDevices.getUserMedia({ video, audio: true }); } catch { /* Without the microphone, then. */ }
      return navigator.mediaDevices.getUserMedia({ video });
    };
    setProblem('');
    open().then(result => {
      if (!active) { result.getTracks().forEach(track => track.stop()); return; }
      stream.current = result;
      if (view.current) { view.current.srcObject = result; void view.current.play().catch(() => {}); }
    }).catch(() => { if (active) setProblem('The camera is not available. Allow it in your settings, or choose from your photos.'); });
    return () => {
      active = false; window.clearTimeout(hold.current); window.clearTimeout(limit.current);
      if (recorder.current) { recorder.current.onstop = null; if (recorder.current.state !== 'inactive') recorder.current.stop(); recorder.current = null; }
      stream.current?.getTracks().forEach(track => track.stop()); stream.current = null;
    };
  }, [facing, canRecord]);

  const photo = async () => {
    const video = view.current;
    if (!can.photo || !video?.videoWidth) return;
    haptic();
    const torch = stream.current?.getVideoTracks()[0];
    try {
      if (flash) {
        if (facing === 'user') setLit(true); else await torch?.applyConstraints({ advanced: [{ torch: true } as MediaTrackConstraintSet] }).catch(() => {});
        await new Promise(resolve => setTimeout(resolve, 350));
      }
      // Exactly what the 9:16 frame shows, mirrored for the front camera like the preview.
      const width = Math.min(video.videoWidth, video.videoHeight * 9 / 16); const height = width * 16 / 9;
      const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1920;
      const context = canvas.getContext('2d')!;
      if (facing === 'user') { context.translate(1080, 0); context.scale(-1, 1); }
      context.drawImage(video, (video.videoWidth - width) / 2, (video.videoHeight - height) / 2, width, height, 0, 0, 1080, 1920);
      onTake(await toJpeg(canvas), 'photo');
    } catch (reason) { setLit(false); onError(message(reason)); }
  };
  const start = () => {
    if (!stream.current || recorder.current) return;
    try {
      const parts: Blob[] = [];
      const next = new MediaRecorder(stream.current, { mimeType: 'video/mp4', videoBitsPerSecond: 5_000_000 });
      const began = Date.now();
      next.ondataavailable = event => { if (event.data.size) parts.push(event.data); };
      next.onstop = () => { recorder.current = null; setRecording(false); if (Date.now() - began > 600 && parts.length) onTake(new Blob(parts, { type: 'video/mp4' }), 'video'); };
      recorder.current = next; next.start(); haptic(); setRecording(true);
      limit.current = window.setTimeout(stop, can.video_seconds * 1000);
    } catch { recorder.current = null; setProblem('Recording is not available here. Choose a video from your photos.'); }
  };
  const stop = () => { window.clearTimeout(limit.current); if (recorder.current?.state === 'recording') { haptic(); recorder.current.stop(); } };
  const toggles = canRecord && (handsFree || !can.photo);
  const down = (event: React.PointerEvent) => {
    if (toggles || !canRecord) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    hold.current = window.setTimeout(() => { hold.current = 0; start(); }, 300);
  };
  const up = () => {
    if (toggles || !canRecord) return;
    if (hold.current) { window.clearTimeout(hold.current); hold.current = 0; void photo(); } else stop();
  };
  const click = (event: React.MouseEvent) => {
    if (toggles) { if (recording) stop(); else start(); } else if (!canRecord || event.detail === 0) void photo();
  };

  return <>
    <div className="st-frame">
      <video ref={view} className={facing === 'user' ? 'st-mirror' : undefined} autoPlay playsInline muted />
      {lit && <span className="st-lit" />}
      {problem && <p className="st-status" role="alert">{problem}</p>}
      <div className="st-tools"><button type="button" className="st-icon" aria-label="Close" onClick={onClose}><X size={28} /></button>
        <button type="button" className="st-icon" aria-label={flash ? 'Flash off' : 'Flash on'} aria-pressed={flash} onClick={() => setFlash(!flash)}>{flash ? <Zap size={24} /> : <ZapOff size={24} />}</button><span className="st-icon" /></div>
      {!recording && <div className="st-modes">
        {can.text && <button type="button" onClick={onText}><Type size={25} /><span>Create</span></button>}
        {canRecord && can.photo && <button type="button" aria-pressed={handsFree} onClick={() => { haptic(); setHandsFree(!handsFree); }}><CircleStop size={25} /><span>Hands-free</span></button>}
      </div>}
      <button type="button" className={`st-shutter${recording ? ' is-recording' : ''}${toggles ? ' is-video' : ''}`} disabled={Boolean(problem) || busy} aria-label={recording ? 'Stop recording' : toggles ? 'Start recording' : canRecord ? 'Take a photo, hold for video' : 'Take a photo'}
        onPointerDown={down} onPointerUp={up} onPointerCancel={up} onClick={click} onContextMenu={event => event.preventDefault()}>
        {recording && <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" pathLength="1" style={{ animationDuration: `${can.video_seconds}s` }} /></svg>}<i /></button>
    </div>
    <footer className="st-bar st-camera-bar">
      <button type="button" className="st-gallery" aria-label="Choose from your photos" disabled={busy} onClick={onGallery}><ImageIcon size={22} /></button>
      <strong>{busy ? 'OPENING…' : 'STORY'}</strong>
      <button type="button" className="st-flip" aria-label="Switch camera" disabled={recording} onClick={() => { haptic(); setFacing(facing === 'user' ? 'environment' : 'user'); }}><RefreshCw size={22} /></button>
    </footer>
  </>;
}
