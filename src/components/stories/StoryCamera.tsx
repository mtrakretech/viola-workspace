import { useEffect, useRef, useState } from 'react';
import { CircleStop, Image as ImageIcon, RefreshCw, Type, X, Zap, ZapOff } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { CAN_MIX, CameraFeed, RECORD_TYPE, type Facing } from './cameraFeed';
import { calm, message, type Feed } from './stories';

export async function toJpeg(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', .9));
  if (!blob) throw new Error('The photo could not be saved. Please try again.');
  return blob;
}

const LAST = 'viola.story-camera';

export function Camera({ feed, busy, onTake, onError, onText, onGallery, onClose }: { feed: Feed; busy: boolean; onTake: (file: Blob, kind: 'photo' | 'video', plays?: boolean, still?: HTMLCanvasElement) => void; onError: (text: string) => void; onText: () => void; onGallery: () => void; onClose: () => void }) {
  const { can } = feed;
  const view = useRef<HTMLVideoElement>(null);
  const still = useRef<HTMLCanvasElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const camera = useRef<CameraFeed | null>(null);
  const hold = useRef(0);
  const limit = useRef(0);
  const fade = useRef(0);
  const switching = useRef(false);
  const [facing, setFacing] = useState<Facing>(() => (localStorage.getItem(LAST) === 'environment' ? 'environment' : 'user'));
  const [flash, setFlash] = useState(false);
  const [lit, setLit] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  const [recording, setRecording] = useState(false);
  const [problem, setProblem] = useState('');
  const canRecord = can.video && Boolean(RECORD_TYPE);
  const canFlip = !recording || CAN_MIX;

  /** The zoom moves the picture directly: a React update per finger movement would stutter. */
  const showZoom = (visible = true) => {
    const feedNow = camera.current;
    if (!feedNow || !view.current) return;
    view.current.style.transform = `scale(${feedNow.facing === 'user' ? -feedNow.crop : feedNow.crop},${feedNow.crop})`;
    if (!label.current) return;
    label.current.textContent = `${feedNow.zoom.toFixed(1).replace('.0', '')}×`;
    label.current.style.opacity = visible ? '1' : '0';
    window.clearTimeout(fade.current);
    fade.current = window.setTimeout(() => { if (label.current) label.current.style.opacity = '0'; }, 900);
  };
  const zoomTo = (value: number) => {
    const feedNow = camera.current;
    if (!feedNow || switching.current) return;
    const before = feedNow.zoom; const now = feedNow.setZoom(value);
    if (Math.floor(before) !== Math.floor(now)) haptic();
    showZoom();
  };

  const open = async (next: Facing) => {
    const feedNow = camera.current;
    if (!feedNow) return;
    switching.current = true; setProblem('');
    try {
      if (!await feedNow.open(next)) return;
      setFacing(next); localStorage.setItem(LAST, next);
      showZoom(false);
    } catch { if (camera.current === feedNow) setProblem('The camera is not available. Allow it in your settings, or choose from your photos.'); }
    if (camera.current === feedNow) switching.current = false;
  };
  useEffect(() => {
    camera.current = new CameraFeed(view.current!, canRecord);
    void open(facing);
    return () => { window.clearTimeout(hold.current); window.clearTimeout(limit.current); window.clearTimeout(fade.current); camera.current?.close(); camera.current = null; };
  }, [canRecord]); // eslint-disable-line react-hooks/exhaustive-deps

  const flip = async () => {
    const feedNow = camera.current; const cover = still.current;
    if (!feedNow || !cover || switching.current || !canFlip) return;
    haptic();
    // The last picture turns over while the other camera starts, so the screen never goes black.
    cover.width = 540; cover.height = 960;
    const drawn = feedNow.draw(cover);
    cover.style.opacity = drawn ? '1' : '0';
    const turned = drawn && !calm() ? cover.animate([{ transform: 'perspective(900px) rotateY(0)' }, { transform: 'perspective(900px) rotateY(180deg)' }], { duration: 420, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' }) : null;
    await Promise.all([open(feedNow.facing === 'user' ? 'environment' : 'user'), turned?.finished.catch(() => {})]);
    if (!still.current) return;
    if (calm()) cover.style.opacity = '0';
    else await cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).finished.then(done => { cover.style.opacity = '0'; done.cancel(); }).catch(() => {});
    turned?.cancel();
  };

  const freeze = () => {
    const cover = document.createElement('canvas'); cover.width = 720; cover.height = 1280;
    return camera.current?.draw(cover) ? cover : undefined;
  };
  const photo = async () => {
    const feedNow = camera.current;
    if (!can.photo || !feedNow || switching.current || !view.current?.videoWidth) return;
    haptic();
    try {
      if (flash) {
        if (feedNow.facing === 'user') setLit(true); else await feedNow.torch(true);
        await new Promise(resolve => setTimeout(resolve, 350));
      }
      const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1920;
      if (!feedNow.draw(canvas)) return;
      view.current?.pause(); // The picture stands still at once, while it is being saved.
      onTake(await toJpeg(canvas), 'photo', true, canvas);
    } catch (reason) { setLit(false); void view.current?.play(); onError(message(reason)); }
  };
  const stop = () => { window.clearTimeout(limit.current); if (recording || camera.current) camera.current?.stop(); };
  const start = () => {
    const feedNow = camera.current;
    if (!feedNow || switching.current) return;
    try {
      let last: HTMLCanvasElement | undefined;
      const started = feedNow.record(video => {
        setRecording(false); haptic(); if (flash) void feedNow.torch(false);
        last = freeze();
        if (video) onTake(video, 'video', true, last);
      }, () => switching.current);
      if (!started) return;
      if (flash && feedNow.facing === 'environment') void feedNow.torch(true);
      haptic(); setRecording(true);
      limit.current = window.setTimeout(stop, can.video_seconds * 1000);
    } catch { setProblem('Recording is not available here. Choose a video from your photos.'); }
  };

  // The button: tap for a photo, hold for a video, slide up or down while holding to zoom.
  const toggles = canRecord && (handsFree || !can.photo);
  const slide = useRef<{ y: number; zoom: number } | null>(null);
  const pressed = useRef(false);
  const down = (event: React.PointerEvent) => {
    if (!canRecord || event.button) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    slide.current = { y: event.clientY, zoom: camera.current?.zoom ?? 1 };
    if (toggles) return;
    pressed.current = true;
    hold.current = window.setTimeout(() => { hold.current = 0; start(); }, 260);
  };
  const drag = (event: React.PointerEvent) => {
    if (!slide.current || (!toggles && hold.current)) return;
    const moved = slide.current.y - event.clientY;
    if (Math.abs(moved) > 14) zoomTo(slide.current.zoom * Math.exp((moved - Math.sign(moved) * 14) / 170));
  };
  const up = (event: React.PointerEvent) => {
    slide.current = null;
    if (toggles || !pressed.current) return;
    pressed.current = false;
    if (hold.current) { window.clearTimeout(hold.current); hold.current = 0; if (event.type !== 'pointercancel') void photo(); } else stop();
  };
  const click = (event: React.MouseEvent) => {
    if (toggles) { if (recording) stop(); else start(); } else if (!canRecord || event.detail === 0) void photo();
  };

  // The picture: two fingers zoom, one finger slides to zoom during a hands-free recording, a double tap changes the camera.
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef({ gap: 0, zoom: 1, y: 0, moved: false });
  const tap = useRef(0);
  const gap = () => { const [a, b] = [...fingers.current.values()]; return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  const touch = (event: React.PointerEvent) => {
    if ((event.target as Element).closest('button')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    pinch.current = { gap: gap(), zoom: camera.current?.zoom ?? 1, y: event.clientY, moved: fingers.current.size > 1 };
  };
  const spread = (event: React.PointerEvent) => {
    if (!fingers.current.has(event.pointerId)) return;
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch.current.gap) { zoomTo(pinch.current.zoom * gap() / pinch.current.gap); return; }
    const moved = pinch.current.y - event.clientY;
    if (Math.abs(moved) > 12) { pinch.current.moved = true; if (recording) zoomTo(pinch.current.zoom * Math.exp(moved / 170)); }
  };
  const lift = (event: React.PointerEvent) => {
    if (!fingers.current.delete(event.pointerId)) return;
    const { moved } = pinch.current;
    pinch.current = { gap: gap(), zoom: camera.current?.zoom ?? 1, y: [...fingers.current.values()][0]?.y ?? 0, moved };
    if (moved || event.type === 'pointercancel') { tap.current = 0; return; }
    if (Date.now() - tap.current < 320) { tap.current = 0; void flip(); } else tap.current = Date.now();
  };

  return <>
    <div className="st-frame st-camera" onPointerDown={touch} onPointerMove={spread} onPointerUp={lift} onPointerCancel={lift} onWheel={event => zoomTo((camera.current?.zoom ?? 1) * (event.deltaY < 0 ? 1.08 : .925))}>
      <video ref={view} className={facing === 'user' ? 'st-mirror' : undefined} autoPlay playsInline muted />
      <canvas ref={still} className="st-still" aria-hidden="true" />
      {lit && <span className="st-lit" />}
      {problem && <p className="st-status" role="alert">{problem}</p>}
      <span ref={label} className="st-zoom" aria-hidden="true" />
      <div className="st-tools"><button type="button" className="st-icon" aria-label="Close" onClick={onClose}><X size={28} /></button>
        <button type="button" className="st-icon" aria-label={flash ? 'Flash off' : 'Flash on'} aria-pressed={flash} onClick={() => setFlash(!flash)}>{flash ? <Zap size={24} /> : <ZapOff size={24} />}</button><span className="st-icon" /></div>
      {!recording && <div className="st-modes">
        {can.text && <button type="button" onClick={onText}><Type size={25} /><span>Create</span></button>}
        {canRecord && can.photo && <button type="button" aria-pressed={handsFree} onClick={() => { haptic(); setHandsFree(!handsFree); }}><CircleStop size={25} /><span>Hands-free</span></button>}
      </div>}
      <button type="button" className={`st-shutter${recording ? ' is-recording' : ''}${toggles ? ' is-video' : ''}`} disabled={Boolean(problem) || busy} aria-label={recording ? 'Stop recording' : toggles ? 'Start recording' : canRecord ? 'Take a photo, hold for video' : 'Take a photo'}
        onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onClick={click} onContextMenu={event => event.preventDefault()}>
        {recording && <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" pathLength="1" style={{ animationDuration: `${can.video_seconds}s` }} /></svg>}<i /></button>
    </div>
    <footer className="st-bar st-camera-bar">
      <button type="button" className="st-gallery" aria-label="Choose from your photos" disabled={busy || recording} onClick={onGallery}><ImageIcon size={22} /></button>
      <strong>{busy ? 'OPENING…' : 'STORY'}</strong>
      <button type="button" className="st-flip" aria-label="Switch camera" disabled={!canFlip || Boolean(problem)} onClick={() => void flip()}><RefreshCw size={22} /></button>
    </footer>
  </>;
}
