import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, RefreshCw, X, Zap, ZapOff } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { CAN_MIX, CameraFeed, RECORD_TYPE, type Facing } from './cameraFeed';
import { calm, message, type Feed } from './stories';
import { lastPhoto } from './StoryPicker';

export async function toJpeg(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', .9));
  if (!blob) throw new Error('The photo could not be saved. Please try again.');
  return blob;
}

const LAST = 'viola.story-camera';
type Flash = 'off' | 'on' | 'auto';

export function Camera({ feed, busy, onTake, onError, onGallery, onClose }: { feed: Feed; busy: boolean; onTake: (file: Blob, kind: 'photo' | 'video', plays?: boolean, still?: HTMLCanvasElement) => void; onError: (text: string) => void; onGallery: () => void; onClose: () => void }) {
  const { can } = feed;
  const view = useRef<HTMLVideoElement>(null);
  const screen = useRef<HTMLCanvasElement>(null);
  const still = useRef<HTMLCanvasElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const camera = useRef<CameraFeed | null>(null);
  const hold = useRef(0);
  const limit = useRef(0);
  const fade = useRef(0);
  const switching = useRef(false);
  const [first] = useState<Facing>(() => (localStorage.getItem(LAST) === 'environment' ? 'environment' : 'user'));
  const [flash, setFlash] = useState<Flash>('off');
  const [lit, setLit] = useState(false);
  const [note, setNote] = useState('');
  const [recording, setRecording] = useState(false);
  const [problem, setProblem] = useState('');
  const canRecord = can.video && Boolean(RECORD_TYPE);
  const canFlip = !recording || CAN_MIX;

  const showZoom = (visible = true) => {
    const feedNow = camera.current;
    if (!feedNow || !view.current) return;
    if (!label.current) return;
    label.current.textContent = `${feedNow.zoom.toFixed(1).replace('.0', '')}×`;
    label.current.style.opacity = visible ? '1' : '0';
    window.clearTimeout(fade.current);
    fade.current = window.setTimeout(() => { if (label.current) label.current.style.opacity = '0'; }, 900);
  };
  const say = (text: string) => { if (!label.current) return; label.current.textContent = text; label.current.style.opacity = '1'; window.clearTimeout(fade.current); fade.current = window.setTimeout(() => { if (label.current) label.current.style.opacity = '0'; }, 1100); };
  /** The phone's light for the back camera, a white screen for the front one. */
  const shine = async (on: boolean) => {
    const feedNow = camera.current;
    if (!feedNow) return;
    if (!on) { setLit(false); await feedNow.torch(false); return; }
    if (flash === 'off' || (flash === 'auto' && !lit && !feedNow.isDark())) return;
    if (feedNow.facing === 'user') setLit(true);
    else if (feedNow.hasTorch) await feedNow.torch(true);
    else { setNote('This phone or browser does not let websites use the back light.'); setFlash('off'); return; }
    return true;
  };
  const zoomTo = (value: number) => {
    const feedNow = camera.current;
    if (!feedNow || switching.current) return;
    const before = feedNow.zoom; const now = feedNow.setZoom(value);
    if (!recording && Math.floor(before) !== Math.floor(now)) haptic();
    showZoom();
  };

  const open = async (next: Facing) => {
    const feedNow = camera.current;
    if (!feedNow) return;
    switching.current = true; setProblem('');
    try {
      if (!await feedNow.open(next)) return;
      localStorage.setItem(LAST, next);
      showZoom(false);
    } catch { if (camera.current === feedNow) setProblem('The camera is not available. Allow it in your settings, or choose from your photos.'); }
    if (camera.current === feedNow) switching.current = false;
  };
  useEffect(() => {
    camera.current = new CameraFeed(view.current!, canRecord, screen.current!);
    void open(first);
    const shape = new ResizeObserver(([entry]) => camera.current?.shape(entry.contentRect.width, entry.contentRect.height)); shape.observe(screen.current!);
    // A call or another app takes the camera away; it comes back by itself when the person returns.
    const back = () => { const feedNow = camera.current; if (!feedNow || switching.current) return; if (document.hidden) feedNow.stop(); else if (feedNow.live) feedNow.wake(); else void open(feedNow.facing); };
    camera.current.onLost = () => { if (!document.hidden) back(); };
    document.addEventListener('visibilitychange', back);
    return () => { shape.disconnect(); document.removeEventListener('visibilitychange', back); window.clearTimeout(hold.current); window.clearTimeout(limit.current); window.clearTimeout(fade.current); camera.current?.close(); camera.current = null; };
  }, [canRecord]); // eslint-disable-line react-hooks/exhaustive-deps

  const flip = async () => {
    const feedNow = camera.current; const cover = still.current;
    if (!feedNow || !cover || switching.current || !canFlip) return;
    if (!recording) haptic(); // The microphone would hear the buzz.
    // The last picture, soft and still filling the whole screen, stays until the other camera shows its first one.
    // Drawn tiny and stretched it is soft by itself: a blur filter would be slow.
    cover.width = 36; cover.height = Math.max(1, Math.round(36 * screen.current!.height / screen.current!.width));
    const drawn = feedNow.draw(cover);
    cover.style.opacity = drawn ? '1' : '0';
    if (drawn && !calm()) cover.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 110 });
    await open(feedNow.facing === 'user' ? 'environment' : 'user');
    if (!still.current) return;
    // The light follows the camera during a recording.
    if (recording) { setLit(false); if (flash === 'on') void shine(true); }
    if (calm()) cover.style.opacity = '0';
    else { cover.style.opacity = '0'; cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out' }); }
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
      if (await shine(true)) await new Promise(resolve => setTimeout(resolve, 650)); // The camera needs a moment to adjust to the light.
      const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1920;
      const drawn = feedNow.draw(canvas);
      void shine(false);
      if (!drawn) return;
      feedNow.hold(true); // The picture stands still at once, while it is being saved.
      onTake(await toJpeg(canvas), 'photo', true, canvas);
    } catch (reason) { void shine(false); feedNow.hold(false); onError(message(reason)); }
  };
  const stop = () => { window.clearTimeout(limit.current); if (recording || camera.current) camera.current?.stop(); };
  const start = () => {
    const feedNow = camera.current;
    if (!feedNow || switching.current) return;
    try {
      let last: HTMLCanvasElement | undefined;
      const started = feedNow.record(video => {
        setRecording(false); setNote(''); haptic();
        last = freeze(); void shine(false);
        if (video) { feedNow.hold(true); onTake(video, 'video', true, last); }
      }, () => switching.current);
      if (!started) return;
      void shine(true); setRecording(true);
      if (!feedNow.hasSound) setNote('No sound: allow the microphone in your settings.');
      limit.current = window.setTimeout(stop, can.video_seconds * 1000);
    } catch { setProblem('Recording is not available here. Choose a video from your photos.'); }
  };

  // The button: tap for a photo, hold for a video, slide up or down while holding to zoom.
  const toggles = canRecord && !can.photo;
  const holds = canRecord && can.photo;
  const slide = useRef<{ y: number; zoom: number } | null>(null);
  const pressed = useRef(false);
  const down = (event: React.PointerEvent) => {
    if ((!holds && !toggles) || event.button) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    slide.current = { y: event.clientY, zoom: camera.current?.zoom ?? 1 };
    if (toggles) return;
    pressed.current = true;
    // The buzz comes first and is over when the microphone starts to listen.
    hold.current = window.setTimeout(() => { haptic(); hold.current = window.setTimeout(() => { hold.current = 0; start(); }, 90); }, 200);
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
    if (toggles) { if (recording) stop(); else start(); } else if (!holds || event.detail === 0) void photo();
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

  const nextFlash = () => { haptic(); const next = ({ off: 'on', on: 'auto', auto: 'off' } as const)[flash]; setFlash(next); setNote(''); say(`Flash ${next}`); };
  const [thumb] = useState(lastPhoto);

  return <>
    {lit && <span className="st-lit" />}
    <div className={`st-frame st-camera${lit ? ' is-lit' : ''}${lit && recording ? ' is-ring' : ''}`} onPointerDown={touch} onPointerMove={spread} onPointerUp={lift} onPointerCancel={lift} onWheel={event => zoomTo((camera.current?.zoom ?? 1) * (event.deltaY < 0 ? 1.08 : .925))}>
      <div className="st-lens">
        <video ref={view} autoPlay playsInline muted aria-hidden="true" />
        <canvas ref={screen} className="st-live" role="img" aria-label="Camera" />
        <canvas ref={still} className="st-still" aria-hidden="true" />
      </div>
      {(problem || note) && <div className="st-status" role="alert">{problem || note}{problem && !recording && <button type="button" className="st-link" onClick={() => void open(camera.current?.facing ?? first)}>Try again</button>}</div>}
      <span className="st-guides" aria-hidden="true"><i /><i /><b /></span>
    </div>
    <div className="st-tools st-camera-top"><div>
      <button type="button" className="st-icon" aria-label="Close" onClick={onClose}><X size={27} /></button></div>
      <div><button type="button" className="st-icon st-flash" aria-label={`Flash ${flash}`} onClick={nextFlash}>{flash === 'off' ? <ZapOff size={24} /> : <Zap size={24} fill="currentColor" />}{flash === 'auto' && <b>A</b>}</button></div></div>
    <footer className="st-dock">
      <span ref={label} className="st-zoom" aria-hidden="true" />
      <div className="st-dock-row">
        <button type="button" className="st-gallery" aria-label="Choose from your photos" disabled={busy || recording} onClick={onGallery}>{thumb ? <img src={thumb} alt="" /> : <ImageIcon size={23} />}</button>
        <button type="button" className={`st-shutter${recording ? ' is-recording' : ''}${toggles ? ' is-video' : ''}`} disabled={Boolean(problem) || busy} aria-label={recording ? 'Stop recording' : toggles ? 'Start recording' : holds ? 'Take a photo, hold for video' : 'Take a photo'}
          onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onClick={click} onContextMenu={event => event.preventDefault()}>
          {recording && <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" pathLength="1" style={{ animationDuration: `${can.video_seconds}s` }} /></svg>}<i /></button>
        <button type="button" className="st-glass st-round st-flip" aria-label="Switch camera" disabled={!canFlip || Boolean(problem)} onClick={() => void flip()}><RefreshCw size={24} strokeWidth={1.75} /></button>
      </div>
    </footer>
  </>;
}
