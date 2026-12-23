import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, CircleStop, Image as ImageIcon, Infinity as Loop, LayoutPanelLeft, RefreshCw, Settings, Undo2, X, Zap, ZapOff } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { CAN_MIX, CameraFeed, RECORD_TYPE, type Facing } from './cameraFeed';
import { cells, collage, LAYOUTS } from './collage';
import { FILTERS } from './filters';
import { calm, message, type Feed } from './stories';

export async function toJpeg(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', .9));
  if (!blob) throw new Error('The photo could not be saved. Please try again.');
  return blob;
}

const LAST = 'viola.story-camera';
export const START_WITH = 'viola.story-camera-start';
type Mode = 'normal' | 'boomerang' | 'layout' | 'hands';
type Flash = 'off' | 'on' | 'auto';

export function Camera({ feed, busy, onTake, onError, onText, onGallery, onSettings, onClose }: { feed: Feed; busy: boolean; onTake: (file: Blob, kind: 'photo' | 'video', plays?: boolean, still?: HTMLCanvasElement) => void; onError: (text: string) => void; onText: () => void; onGallery: () => void; onSettings: () => void; onClose: () => void }) {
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
  const [first] = useState<Facing>(() => ((localStorage.getItem(START_WITH) || localStorage.getItem(LAST)) === 'environment' ? 'environment' : 'user'));
  const [flash, setFlash] = useState<Flash>('off');
  const [lit, setLit] = useState(false);
  const [mode, setModeNow] = useState<Mode>('normal');
  const handsFree = mode === 'hands';
  const [more, setMore] = useState(false);
  const [looping, setLooping] = useState<'' | 'taking' | 'making'>('');
  const [filter, setFilter] = useState(0);
  const [layout, setLayout] = useState(0);
  const [shots, setShots] = useState<HTMLCanvasElement[]>([]);
  const [note, setNote] = useState('');
  const layoutCells = cells(LAYOUTS[layout]);
  const cell = mode === 'layout' ? layoutCells[Math.min(shots.length, layoutCells.length - 1)] : null;
  const setMode = (next: Mode) => { haptic(); setShots([]); setNote(''); setModeNow(mode === next ? 'normal' : next); };
  const [recording, setRecording] = useState(false);
  const [problem, setProblem] = useState('');
  const canRecord = can.video && Boolean(RECORD_TYPE);
  const canFlip = !looping && (!recording || CAN_MIX);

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
  const choose = (index: number) => {
    if (index < 0 || index >= FILTERS.length || index === filter || looping) return;
    haptic(); setFilter(index); if (camera.current) camera.current.filter = FILTERS[index]; say(FILTERS[index].name);
  };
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
    if (Math.floor(before) !== Math.floor(now)) haptic();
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
    camera.current.filter = FILTERS[filter];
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
    haptic();
    // The last picture, soft and still filling the whole screen, stays until the other camera shows its first one.
    // Drawn tiny and stretched it is soft by itself: a blur filter would be slow.
    cover.width = 36; cover.height = cell ? Math.round(36 * (cell.h * 16) / (cell.w * 9)) : 64;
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
      const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = cell ? Math.round(1080 * (cell.h * 16) / (cell.w * 9)) : 1920;
      const drawn = feedNow.draw(canvas);
      void shine(false);
      if (!drawn) return;
      if (cell && shots.length + 1 < layoutCells.length) { setShots([...shots, canvas]); return; }
      feedNow.hold(true); // The picture stands still at once, while it is being saved.
      const whole = cell ? collage([...shots, canvas], LAYOUTS[layout]) : canvas;
      if (cell) setShots([...shots, canvas]);
      onTake(await toJpeg(whole), 'photo', true, whole);
    } catch (reason) { void shine(false); feedNow.hold(false); onError(message(reason)); }
  };
  const stop = () => { window.clearTimeout(limit.current); if (recording || camera.current) camera.current?.stop(); };
  const start = () => {
    const feedNow = camera.current;
    if (!feedNow || switching.current) return;
    try {
      let last: HTMLCanvasElement | undefined;
      const started = feedNow.record(video => {
        setRecording(false); haptic();
        last = freeze(); void shine(false);
        if (video) { feedNow.hold(true); onTake(video, 'video', true, last); }
      }, () => switching.current);
      if (!started) return;
      void shine(true);
      haptic(); setRecording(true);
      limit.current = window.setTimeout(stop, can.video_seconds * 1000);
    } catch { setProblem('Recording is not available here. Choose a video from your photos.'); }
  };

  const boomerang = async () => {
    const feedNow = camera.current; const cover = still.current;
    if (!feedNow || !cover || looping || switching.current) return;
    haptic(); setLooping('taking');
    try {
      if (await shine(true)) await new Promise(resolve => setTimeout(resolve, 500));
      const video = await feedNow.boomerang(cover, () => { haptic(); void shine(false); setLooping('making'); cover.style.opacity = '1'; });
      if (camera.current !== feedNow) return;
      if (!video) throw new Error('The boomerang could not be made. Please try again.');
      onTake(video, 'video', true, cover);
    } catch (reason) { cover.style.opacity = '0'; void shine(false); onError(message(reason)); } finally { if (camera.current === feedNow) setLooping(''); }
  };

  // The button: tap for a photo, hold for a video, slide up or down while holding to zoom.
  const toggles = canRecord && mode !== 'boomerang' && mode !== 'layout' && (handsFree || !can.photo);
  const holds = canRecord && !toggles && mode === 'normal';
  const slide = useRef<{ y: number; zoom: number } | null>(null);
  const pressed = useRef(false);
  const down = (event: React.PointerEvent) => {
    if ((!holds && !toggles) || event.button) return;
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
    if (mode === 'boomerang') void boomerang(); else if (toggles) { if (recording) stop(); else start(); } else if (!holds || event.detail === 0) void photo();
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

  // Colour looks sit beside the button, as on Instagram: tap one, or slide the row.
  const swipe = useRef<number | null>(null);
  const quiet = recording || Boolean(looping);
  const nextFlash = () => { haptic(); const next = ({ off: 'on', on: 'auto', auto: 'off' } as const)[flash]; setFlash(next); setNote(''); say(`Flash ${next}`); };
  const side = (name: string, icon: React.ReactNode, onClick: () => void, pressed?: boolean) => <button type="button" aria-label={name} aria-pressed={pressed} onClick={onClick}>{icon}<span>{name}</span></button>;
  const box = (area: { x: number; y: number; w: number; h: number }) => ({ left: `${area.x * 100}%`, top: `${area.y * 100}%`, width: `${area.w * 100}%`, height: `${area.h * 100}%` });

  return <>
    {lit && <span className="st-lit" />}
    <div className={`st-frame st-camera${lit ? ' is-lit' : ''}${lit && recording ? ' is-ring' : ''}`} onPointerDown={touch} onPointerMove={spread} onPointerUp={lift} onPointerCancel={lift} onWheel={event => zoomTo((camera.current?.zoom ?? 1) * (event.deltaY < 0 ? 1.08 : .925))}>
      <div className="st-lens" style={cell ? box(cell) : undefined}>
        <video ref={view} autoPlay playsInline muted aria-hidden="true" />
        <canvas ref={screen} className="st-live" role="img" aria-label="Camera" />
        <canvas ref={still} className="st-still" aria-hidden="true" />
      </div>
      {mode === 'layout' && layoutCells.map((area, index) => index < shots.length ? <Shot key={index} canvas={shots[index]} style={box(area)} /> : <span key={index} className="st-cell" style={box(area)} />)}
      {(problem || note) && <div className="st-status" role="alert">{problem || note}{problem && !recording && <button type="button" className="st-link" onClick={() => void open(camera.current?.facing ?? first)}>Try again</button>}</div>}
      <span ref={label} className="st-zoom" aria-hidden="true" />
      <div className="st-tools"><button type="button" className="st-icon" aria-label="Close" onClick={onClose}><X size={30} /></button>
        <button type="button" className="st-icon st-flash" aria-label={`Flash ${flash}`} onClick={nextFlash}>{flash === 'off' ? <ZapOff size={26} /> : <Zap size={26} fill="currentColor" />}{flash === 'auto' && <b>A</b>}</button>
        <button type="button" className="st-icon" aria-label="Story settings" disabled={quiet} onClick={onSettings}><Settings size={26} /></button></div>
      {!quiet && <div className={`st-modes${mode === 'normal' && !more ? ' is-shy' : ''}`}>
        {can.text && side('Create', <b className="st-aa">Aa</b>, onText)}
        {canRecord && CAN_MIX && side('Boomerang', <Loop size={28} />, () => setMode('boomerang'), mode === 'boomerang')}
        {can.photo && side('Layout', <LayoutPanelLeft size={26} />, () => setMode('layout'), mode === 'layout')}
        {more && canRecord && can.photo && side('Hands-free', <CircleStop size={26} />, () => setMode('hands'), handsFree)}
        <button type="button" aria-label={more ? 'Fewer tools' : 'More tools'} aria-expanded={more} onClick={() => { haptic(); setMore(!more); }}>{more ? <ChevronUp size={26} /> : <ChevronDown size={26} />}</button>
      </div>}
      {mode === 'layout' && !quiet && <div className="st-layouts">{shots.length ? <button type="button" aria-label="Take the last photo again" onClick={() => { haptic(); setShots(shots.slice(0, -1)); }}><Undo2 size={22} /></button>
        : LAYOUTS.map((option, index) => <button key={index} type="button" aria-label={`Layout with ${cells(option).length} photos, ${option.length} ${option.length === 1 ? 'row' : 'rows'}`} aria-pressed={layout === index} onClick={() => { haptic(); setLayout(index); }}><i>{cells(option).map((area, at) => <u key={at} style={box(area)} />)}</i></button>)}</div>}
      {looping === 'making' && <p className="st-status">Making your boomerang…</p>}
    </div>
    <footer className="st-dock">
      <div className="st-dial" onPointerDown={event => { swipe.current = event.clientX; }} onPointerUp={event => { const from = swipe.current; swipe.current = null; if (from !== null && !recording && CAN_MIX && Math.abs(event.clientX - from) > 36) choose(filter + (event.clientX < from ? 1 : -1)); }} onPointerCancel={() => { swipe.current = null; }}>
        {CAN_MIX && !quiet && FILTERS.map((item, index) => { const away = index - filter; return away !== 0 && Math.abs(away) < 3 && <button key={item.name} type="button" className="st-look" aria-label={`Look: ${item.name}`} style={{ background: item.swatch, transform: `translateX(${away * 70 + Math.sign(away) * 14}px) scale(${Math.abs(away) === 1 ? 1 : .76})` }} onClick={() => choose(index)} />; })}
        <button type="button" className={`st-shutter${recording || looping === 'taking' ? ' is-recording' : ''}${toggles ? ' is-video' : ''}`} disabled={Boolean(problem) || busy || Boolean(looping)} aria-label={recording ? 'Stop recording' : mode === 'boomerang' ? 'Take a boomerang' : toggles ? 'Start recording' : holds ? 'Take a photo, hold for video' : 'Take a photo'}
          onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onClick={click} onContextMenu={event => event.preventDefault()}>
          {(recording || looping === 'taking') && <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" pathLength="1" style={{ animationDuration: looping ? '1.5s' : `${can.video_seconds}s` }} /></svg>}<i style={filter && !toggles && !quiet ? { background: FILTERS[filter].swatch } : undefined} />{mode === 'boomerang' && !looping && <Loop size={34} color="#111" />}</button>
      </div>
      <div className="st-dock-row">
        <button type="button" className="st-gallery" aria-label="Choose from your photos" disabled={busy || quiet} onClick={onGallery}><ImageIcon size={22} /></button>
        <strong>{busy ? 'OPENING…' : mode === 'layout' ? `${Math.min(shots.length + 1, layoutCells.length)} / ${layoutCells.length}` : mode === 'boomerang' ? 'BOOMERANG' : handsFree ? 'HANDS-FREE' : 'STORY'}</strong>
        <button type="button" className="st-flip" aria-label="Switch camera" disabled={!canFlip || Boolean(problem)} onClick={() => void flip()}><RefreshCw size={27} strokeWidth={1.75} /></button>
      </div>
    </footer>
  </>;
}

/** A finished photo in the layout: the canvas itself, so nothing is encoded twice. */
function Shot({ canvas, style }: { canvas: HTMLCanvasElement; style: React.CSSProperties }) {
  return <span className="st-cell is-full" style={style} ref={place => { if (place && canvas.parentElement !== place) place.replaceChildren(canvas); }} />;
}
