import { useCallback, useEffect, useRef, useState } from 'react';
import { MovableWords, WordsEditor } from './StoryWords';
import { BACKS, packWords, readWords, START } from './words';
import { Music, PenLine, Sticker as StickerIcon, X } from 'lucide-react';
import { Camera, START_WITH, toJpeg } from './StoryCamera';
import { isVideo, remember, StoryPicker, type Item } from './StoryPicker';
import { collage, layoutFor } from './collage';
import { Drawing, MovableSticker, StickerTray } from './StoryStickers';
import { SOUND_SECONDS, SoundSheet, useSoundPreview, type Sound } from './StorySound';
import { DrawingPad } from './StoryDrawing';
import { findTags, MAX_STICKERS, MOVES, type Extras, type Line, type Member, type Sticker } from './extras';
import { workspaceRequest } from '../../lib/workspace-request';
import { haptic } from '../../lib/navigationHaptics';
import { nativePicker } from '../../lib/nativeMedia';
import { useWorkspaceDialog } from '../../lib/useWorkspaceDialog';
import { Leaving, useLeaving } from './useLeaving';
import { useStillStage } from './useStillStage';
import { StoryArchive } from './StoryArchive';
import { Face } from './StoryShare';
import { calm, fitMedia, gradient, hoursLabel, message, type Draft, type Feed } from './stories';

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

type Media = { file: Blob; url: string; plays: boolean; still?: string };

export function StoryComposer({ feed, draft, error: failure, onLeave, onPost, onClose: closed }: { feed: Feed; draft?: Draft; error?: string; onLeave?: () => void; onPost: (draft: Draft, more?: Draft[]) => void; onClose: () => void }) {
  const { can } = feed;
  const panel = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const going = useRef(false);
  /** The page moves away first: down when it is closed, up to the circles when it is posted. */
  const leave = (then: () => void, up = false) => {
    if (going.current) return;
    going.current = true; onLeave?.();
    const item = panel.current; let left = false; const finish = () => { if (!left) { left = true; then(); } };
    if (!item || calm()) { finish(); return; }
    item.parentElement!.classList.add('is-closing');
    item.animate([{ transform: 'none', opacity: 1 }, up ? { transform: 'translateY(-34%) scale(.2)', opacity: 0 } : { transform: 'translateY(60%)', opacity: 0 }], { duration: 220, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }).onfinish = finish;
    window.setTimeout(finish, 500);
  };
  const onClose = () => leave(closed);
  const onlyText = !can.photo && !can.video;
  const [kind, setKind] = useState<Draft['kind'] | null>(draft?.kind ?? (onlyText ? 'text' : null));
  const [media, setMedia] = useState<Media | null>(draft?.file ? { file: draft.file, url: draft.url!, plays: true } : null);
  const [caption, setCaption] = useState(draft?.caption ?? '');
  const [words, setWords] = useState(readWords(draft?.background) ?? START);
  const [typing, setTyping] = useState(onlyText && !draft);
  const [stickers, setStickers] = useState<Sticker[]>(() => (draft?.extras?.stickers ?? []).map((sticker, index) => ({ ...sticker, key: -1 - index })));
  const [lines, setLines] = useState<Line[]>(draft?.extras?.lines ?? []);
  const [tray, setTray] = useState<{ edit?: Sticker } | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [sound, setSoundNow] = useState<Sound | null>(draft?.sound ?? null);
  const [tuning, setTuning] = useState(false);
  const [silent, setSilent] = useState(false);
  const [clip, setClip] = useState(0);
  const player = useRef<HTMLVideoElement>(null);
  const setSound = (next: Sound | null) => { if (sound && sound.url !== next?.url) URL.revokeObjectURL(sound.url); setSoundNow(next); };
  const soundLength = kind === 'video' ? Math.min(can.video_seconds, clip || can.video_seconds) : SOUND_SECONDS;
  useSoundPreview(kind ? sound : null, player, soundLength, silent);
  const heard = useRef(sound); heard.current = sound;
  const count = useRef(0);
  const [people, setPeople] = useState<Member[] | null>(null);
  const needsPeople = kind !== null && people === null;
  useEffect(() => { if (needsPeople) workspaceRequest('stories/people').then(data => { if (alive.current) setPeople(data.users); }).catch(() => {}); }, [needsPeople, typing, tray]);
  const tags = people ? findTags(caption, people) : draft?.extras?.tags ?? [];
  const change = (sticker: Sticker) => setStickers(all => all.map(item => (item.key === sticker.key ? sticker : item)));
  const [error, setError] = useState(failure ?? '');
  const [reading, setReading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const kindNow = useRef(kind); kindNow.current = kind;
  const [page, setPage] = useState<'camera' | 'picker'>('camera');
  const [arrived, setArrived] = useState(0);
  const [options, setOptions] = useState(false);
  const [archive, setArchive] = useState(false);
  const [shownOptions, optionsLeave] = useLeaving(options);
  const [shownTray, trayLeave] = useLeaving(tray);
  const [shownTuning, tuningLeave] = useLeaving(tuning);
  const back = () => { if (media) URL.revokeObjectURL(media.url); setMedia(null); setError(''); setCaption(''); setWords(START); setTyping(false); setStickers([]); setLines([]); setSound(null); if (kind && !onlyText) setKind(null); else onClose(); };
  // Back closes the open tool first, so nothing made so far is lost by accident.
  const escape = () => { if (options) setOptions(false); else if (tray) setTray(null); else if (tuning) { setSilent(false); setTuning(false); } else if (drawing) setDrawing(false); else if (!kind && page === 'picker') setPage('camera'); else back(); };
  useWorkspaceDialog(panel, true, escape);
  useStillStage(panel);
  const posted = useRef(false);
  const latest = useRef(media); latest.current = media;
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => () => { if (posted.current) return; if (latest.current) URL.revokeObjectURL(latest.current.url); if (heard.current) URL.revokeObjectURL(heard.current.url); }, []);

  // Who sees it and for how long come from the Stories settings; both can be changed later under More.
  const audience = draft?.audience ?? { team: can.share.includes('team') && can.share_default.includes('team'), clients: can.share.includes('clients') && can.share_default.includes('clients'), roles: [], users: [] };
  const hours = draft?.hours ?? (can.hours.includes(24) ? 24 : can.hours[0] ?? 24);
  const reach = [audience.team && 'Team', audience.clients && 'Clients'].filter(Boolean).join(' and ');

  const take = useCallback(async (file: Blob, type: 'photo' | 'video', plays = true, still?: HTMLCanvasElement) => {
    const url = URL.createObjectURL(file);
    // Decoded first: the camera's last picture stays until this one can be drawn, so nothing flashes black.
    if (type === 'photo') { const image = new Image(); image.src = url; await image.decode().catch(() => {}); }
    if (!alive.current) { URL.revokeObjectURL(url); return; }
    setMedia({ file, url, plays, still: type === 'video' ? still?.toDataURL('image/jpeg', .7) : undefined }); setKind(type); setError('');
  }, []);
  /** Checked and made small enough to post. */
  const prepare = async (file: File): Promise<{ file: Blob; kind: 'photo' | 'video'; plays: boolean }> => {
    const video = isVideo(file);
    if (video ? !can.video : !can.photo) throw new Error(video ? 'You cannot post videos.' : 'You cannot post photos.');
    if (!video) return { file: await shrinkPhoto(file), kind: 'photo', plays: true };
    if (file.size > can.video_mb * 1048576) throw new Error(`This video is larger than ${can.video_mb} MB.`);
    const url = URL.createObjectURL(file);
    const seconds = await videoSeconds(url);
    URL.revokeObjectURL(url);
    if (seconds !== null && seconds > can.video_seconds + .9) throw new Error(`This video is ${Math.round(seconds)} seconds. The limit is ${can.video_seconds}.`);
    return { file, kind: 'video', plays: seconds !== null };
  };
  const reads = async (work: () => Promise<void>) => { setError(''); setReading(true); try { await work(); } catch (reason) { setError(message(reason)); } finally { setReading(false); } };
  const pick = (item: Item) => reads(async () => { const ready = await prepare(item.file); await take(ready.file, ready.kind, ready.plays); });
  const choose = (files: File[]) => {
    if (picker.current) picker.current.value = '';
    if (!files.length) return;
    const items = remember(files.slice(0, 30)); setPage('picker');
    if (items.length === 1) void pick(items[0]); else setArrived(value => value + 1);
  };
  /** The iPhone app opens the photo library itself; everywhere else the file input does. */
  const browse = async () => {
    const pickMedia = nativePicker();
    if (!pickMedia) { picker.current?.click(); return; }
    if (fetching || reading) return;
    setError(''); setFetching(true);
    try {
      const { files, problem } = await pickMedia({ photos: can.photo, videos: can.video, limit: 30, maxVideoMB: can.video_mb });
      if (!alive.current) return;
      // A story was started, or something could not be read: the files wait under Recents instead of opening.
      if (kindNow.current || problem) { if (files.length) { remember(files); setPage('picker'); } } else choose(files);
      if (problem) setError(problem);
    } catch (reason) { if (alive.current) setError(message(reason)); } finally { if (alive.current) setFetching(false); }
  };
  const join = (items: Item[]) => reads(async () => {
    const pictures = await Promise.all(items.map(async item => { const image = new Image(); const url = URL.createObjectURL(await shrinkPhoto(item.file)); image.src = url; await image.decode(); URL.revokeObjectURL(url); return image; }));
    await take(await toJpeg(collage(pictures, layoutFor(items.length))), 'photo');
  });
  const shareAll = (items: Item[]) => reads(async () => {
    if (!reach) throw new Error('No default audience is set in Stories settings.');
    const drafts: Draft[] = [];
    for (const item of items) { const ready = await prepare(item.file); drafts.push({ kind: ready.kind, file: ready.file, url: URL.createObjectURL(ready.file), caption: '', background: packWords(START), hours, audience }); }
    haptic(); leave(() => onPost(drafts[0], drafts.slice(1)), true);
  });
  const write = () => { setKind('text'); setError(''); };
  const made: Extras = { ...(stickers.length ? { stickers: stickers.map(({ key: _, ...sticker }) => sticker) } : {}), ...(lines.length ? { lines } : {}), ...(tags.length ? { tags } : {}) };
  const extras = Object.keys(made).length ? made : undefined;
  const post = () => { haptic(); posted.current = true; const ready: Draft = { kind: kind!, file: media?.file, url: media?.url, caption: caption.trim(), background: packWords(words), hours, audience, extras, sound: sound ?? undefined }; leave(() => onPost(ready), true); };

  return <div className="st-viewer" data-no-swipe-back>
    <div ref={panel} className="st-stage st-camera-in" role="dialog" aria-modal="true" aria-label="Add a story">
      <input ref={picker} type="file" accept={[can.photo && 'image/*', can.video && 'video/*'].filter(Boolean).join(',')} multiple hidden onChange={event => choose([...event.target.files ?? []])} />
      {!kind && page === 'picker' && <StoryPicker busy={reading || fetching} fetching={fetching} error={error} version={arrived} canText={can.text} canPhoto={can.photo} onBrowse={() => void browse()} onCamera={() => { setError(''); setPage('camera'); }} onPick={item => void pick(item)} onCollage={items => void join(items)} onShare={items => void shareAll(items)}
        onMusic={() => { write(); setTuning(true); }} onAsk={() => { write(); setTray({}); }} onSettings={() => setOptions(true)} onClose={onClose} />}
      {!kind && page === 'camera' && <Camera feed={feed} busy={reading || fetching} onTake={take} onError={setError} onText={() => { setKind('text'); setTyping(true); setError(''); }} onSettings={() => setOptions(true)} onGallery={() => { setError(''); setPage('picker'); void browse(); }} onClose={onClose} />}
      {!kind && page === 'camera' && error && <p className="st-notice st-camera-note" role="alert">{error}</p>}
      {shownOptions && <Leaving on={optionsLeave}><Options onArchive={() => { setOptions(false); setArchive(true); }} summary={reach ? `${reach} · ${hoursLabel(hours)}` : 'Nobody yet'} onClose={() => setOptions(false)} /></Leaving>}
      {archive && <StoryArchive onClose={() => setArchive(false)} />}
      {kind && <>
        <div className="st-frame" style={kind === 'text' ? { background: gradient(BACKS[words.back]) } : undefined} onClick={() => { if (!drawing) setTyping(true); }}>
          {kind === 'photo' && media && <img src={media.url} alt="Your photo" onLoad={fitMedia} />}
          {kind === 'video' && media && (media.plays ? <video ref={player} src={media.url} poster={media.still} autoPlay loop playsInline onLoadedMetadata={fitMedia} onDurationChange={event => { const { duration } = event.currentTarget; if (Number.isFinite(duration)) setClip(duration); }} /> : <p className="st-status">This phone cannot preview the video. It will be converted after you post it.</p>)}
          {!drawing && <Drawing lines={lines} />}
          {stickers.map(sticker => <MovableSticker key={sticker.key} sticker={sticker} onChange={change} onEdit={['poll', 'question', 'countdown', 'place'].includes(sticker.type) ? () => setTray({ edit: sticker }) : sticker.type === 'emoji' || sticker.type === 'badge' ? () => { haptic(); change({ ...sticker, move: MOVES[(sticker.move ? MOVES.indexOf(sticker.move) : -1) + 1] }); } : undefined}
            onFront={() => setStickers(all => [...all.filter(item => item.key !== sticker.key), ...all.filter(item => item.key === sticker.key)])} onRemove={() => setStickers(all => all.filter(item => item.key !== sticker.key))} />)}
          {typing ? <WordsEditor text={caption} words={words} people={people ?? []} tags={tags} onText={setCaption} onWords={setWords} onDone={() => { if (!caption.trim()) setCaption(''); setTyping(false); }}
            colours={kind === 'text' && <button type="button" className="st-colour" aria-label="Change background" style={{ background: gradient(BACKS[words.back]) }} onClick={() => { haptic(); setWords({ ...words, back: (words.back + 1) % BACKS.length }); }} />} />
            : caption.trim() ? <MovableWords text={caption.trim()} words={words} tags={tags} onChange={setWords} onEdit={() => setTyping(true)} onRemove={() => { setCaption(''); setWords({ ...START, back: words.back }); }} />
            : !drawing && !stickers.length && !lines.length && <p className="st-tap">Tap to type</p>}
          {drawing && <DrawingPad lines={lines} onLines={setLines} onDone={() => setDrawing(false)} />}
          {!typing && !drawing && <div className="st-tools" onClick={event => event.stopPropagation()}><button type="button" className="st-icon" aria-label="Back" onClick={back}><X size={28} /></button>
            <span className="st-space" /><button type="button" className="st-icon st-aa" aria-label="Add text" onClick={() => setTyping(true)}>Aa</button>
            <button type="button" className="st-icon" aria-label="Add a sticker" onClick={() => setTray({})}><StickerIcon size={25} /></button>
            <button type="button" className="st-icon" aria-label="Draw" onClick={() => setDrawing(true)}><PenLine size={24} /></button>
            <button type="button" className={`st-icon${sound ? ' is-on' : ''}`} aria-label={sound ? 'Change sound' : 'Add sound'} onClick={() => setTuning(true)}><Music size={24} /></button></div>}
          {error && <p className="st-notice st-camera-note" role="alert">{error}</p>}
        </div>
        <footer className={`st-bar${typing ? ' st-quiet' : ''}`}><button type="button" className="st-share" disabled={!reach || (kind === 'text' ? !caption.trim() && !extras : !media)} onClick={post}><Face person={feed.me} size={32} /><span><strong>Your story</strong><small>{reach ? `${reach} · ${hoursLabel(hours)}` : 'No default audience is set in Stories settings'}</small></span></button></footer>
        {shownTuning && <Leaving on={tuningLeave}><SoundSheet silent={silent} sound={sound} length={soundLength} hasVideo={kind === 'video'} onSound={setSound} onSilent={setSilent} onRestart={() => { if (player.current) { player.current.currentTime = 0; void player.current.play().catch(() => {}); } }} onClose={() => { setSilent(false); setTuning(false); }} /></Leaving>}
        {shownTray && <Leaving on={trayLeave}><StickerTray people={people} edit={shownTray.edit} full={stickers.length >= MAX_STICKERS} onClose={() => setTray(null)} onAdd={sticker => { if (shownTray.edit) change({ ...sticker, key: shownTray.edit.key }); else setStickers(all => [...all, { ...sticker, y: sticker.y + all.length % 5 * 7, key: ++count.current }]); setTray(null); }} /></Leaving>}
      </>}
    </div>
  </div>;
}

function Options({ summary, onArchive, onClose }: { summary: string; onArchive: () => void; onClose: () => void }) {
  const [start, setStart] = useState(() => localStorage.getItem(START_WITH) ?? '');
  return <><button type="button" className="st-shade" aria-label="Close settings" onClick={onClose} /><div className="st-sheet"><header className="st-head"><h2>Story settings</h2><button type="button" className="st-icon" aria-label="Close panel" onClick={onClose}><X size={20} /></button></header><div className="st-sheet-body">
    <div className="st-field"><h3>Open the camera with</h3><div className="st-chips">{[['', 'Last used'], ['user', 'Front'], ['environment', 'Back']].map(([value, name]) => <button key={value} type="button" className="st-chip" aria-pressed={start === value} onClick={() => { haptic(); setStart(value); if (value) localStorage.setItem(START_WITH, value); else localStorage.removeItem(START_WITH); }}>{name}</button>)}</div></div>
    <div className="st-field"><h3>Older stories</h3><button type="button" className="st-chip" onClick={onArchive}>Open stories archive</button></div>
    <div className="st-field"><h3>Who sees your stories</h3><p className="st-hint">{summary}. You can change it for one story under More, after posting.</p></div></div></div></>;
}
