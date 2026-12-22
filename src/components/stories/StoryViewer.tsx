import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, EyeOff, MessageCircle, MoreHorizontal, Pause, Pencil, Play, Send, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { workspaceRequest } from '../../lib/workspace-request';
import { useWorkspaceDialog } from '../../lib/useWorkspaceDialog';
import { confirmDelete } from '../../lib/confirmDelete';
import { Face, ShareFields } from './StoryShare';
import type { StoryRequest } from './StoryLayer';
import { ago, calm, clock, gradient, mediaUrl, message, type Audience, type Feed, type Person, type Story } from './stories';

type Seen = {
  viewers: { id: number; name: string; avatar: string | null; first: string; last: string; watched_ms: number; plays: number; finished: boolean; emoji: string | null }[];
  replies: { key: number; id: number; name: string; avatar: string | null; body: string; at: string }[];
};

export function StoryViewer({ request, tell, onClose }: { request: StoryRequest; tell: (data: object) => void; onClose: () => void }) {
  const { feed, box } = request;
  const [people, setPeople] = useState<Person[]>(feed.people);
  const firstUnseen = (person?: Person) => Math.max(0, person?.mine ? 0 : person?.stories.findIndex(story => !story.seen) ?? 0);
  const [at, setAt] = useState(() => { const person = Math.max(0, feed.people.findIndex(item => item.id === request.person)); return { person, story: firstUnseen(feed.people[person]) }; });
  const person = people[at.person];
  const story = person?.stories[at.story];

  const panel = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const pending = useRef<Promise<unknown>[]>([]);
  const [held, setHeld] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [typing, setTyping] = useState(false);
  const [sheet, setSheet] = useState<'menu' | 'seen' | 'edit' | null>(null);
  const [loaded, setLoaded] = useState(0);
  const [broken, setBroken] = useState(0);
  const [muted, setMuted] = useState(false);
  const [notice, setNotice] = useState('');
  const paused = held || stopped || typing || sheet !== null;

  const closing = useRef(false);
  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    const finish = () => onClose();
    const target = shrunk(stage.current, box, request.frame);
    if (!target || calm()) { finish(); return; }
    stage.current!.animate([{ transform: 'none', opacity: 1 }, { transform: target, opacity: .2 }], { duration: 180, easing: 'ease-in' }).onfinish = finish;
  }, [box, onClose, request.frame, tell]);
  useWorkspaceDialog(panel, true, close);
  useEffect(() => {
    panel.current?.focus({ preventScroll: true }); // not the first button, or Space would press it instead of pausing
    const from = shrunk(stage.current, box, request.frame);
    if (from && !calm()) stage.current!.animate([{ transform: from, opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const move = useCallback((step: 1 | -1, whole = false) => {
    setSheet(null); setNotice(''); setHeld(false); setStopped(false);
    const current = people[at.person];
    if (!current) { close(); return; }
    const next = at.story + step;
    if (!whole && next >= 0 && next < current.stories.length) { setAt({ person: at.person, story: next }); return; }
    const other = at.person + step;
    if (other >= people.length) { close(); return; }
    if (other < 0) { setAt({ person: 0, story: 0 }); return; }
    setAt({ person: other, story: firstUnseen(people[other]) });
  }, [at, people, close]);
  const advance = useRef(move); advance.current = move;

  const seenIds = useRef(new Set<number>());
  const state = useRef({ paused, muted }); state.current = { paused, muted };
  const isLoaded = story ? story.kind === 'text' || loaded === story.id : false;

  // One clock per story: it moves the line, measures watch time and goes on when the time is up.
  useEffect(() => {
    if (!story) { close(); return; }
    if (story.status !== 'ready' || !isLoaded) return;
    const total = story.kind === 'video' ? 0 : feed.settings.photo_seconds * 1000;
    let elapsed = 0; let watched = 0; let last = performance.now(); let drawn = 0; let frame = 0; let finished = false; let reported = false;
    if (!seenIds.current.has(story.id) && !person.mine) { seenIds.current.add(story.id); tell({ type: 'viola:story-seen', ids: [story.id] }); }
    const report = () => {
      if (person.mine || (reported && watched < 250)) return;
      pending.current.push(workspaceRequest(`stories/${story.id}/view`, { watched_ms: Math.round(watched), finished, again: reported }).catch(() => {}));
      reported = true; watched = 0;
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const delta = Math.min(now - last, 500); last = now;
      const player = video.current;
      const running = !document.hidden && !state.current.paused && (story.kind !== 'video' || Boolean(player && !player.paused && player.readyState > 2));
      if (running) { elapsed += delta; watched += delta; }
      const share = story.kind === 'video' ? (player?.duration ? player.currentTime / player.duration : 0) : elapsed / total;
      // About 30 updates a second is smooth for a thin line and light without graphics acceleration.
      if (line.current && now - drawn > 32) { drawn = now; line.current.style.transform = `scaleX(${Math.min(1, share)})`; }
      if ((story.kind === 'video' ? player?.ended : share >= 1) && !finished) { finished = true; if (line.current) line.current.style.transform = 'none'; advance.current(1); }
    };
    frame = requestAnimationFrame(tick);
    const hide = () => { if (document.hidden) report(); };
    document.addEventListener('visibilitychange', hide);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', hide); report(); };
  }, [story?.id, story?.status, isLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  // Must stay below the clock: on closing, its last view report is sent first and Home refreshes after it is saved.
  useEffect(() => () => { void Promise.allSettled(pending.current).then(() => tell({ type: 'viola:stories-changed' })); }, [tell]);

  useEffect(() => {
    const player = video.current;
    if (!player || story?.kind !== 'video') return;
    if (paused || document.hidden) { player.pause(); return; }
    void player.play().catch(error => { if (error?.name === 'NotAllowedError') { setMuted(true); player.muted = true; void player.play().catch(() => setStopped(true)); } });
  }, [paused, story?.id, story?.kind, isLoaded]);
  useEffect(() => {
    const change = () => { if (document.hidden) video.current?.pause(); else if (!state.current.paused) void video.current?.play().catch(() => {}); };
    document.addEventListener('visibilitychange', change);
    return () => document.removeEventListener('visibilitychange', change);
  }, []);

  // Only the next story is fetched early.
  const next = person?.stories[at.story + 1] ?? people[at.person + 1]?.stories[firstUnseen(people[at.person + 1])];
  useEffect(() => { if (isLoaded && next?.status === 'ready' && next.kind === 'photo' && next.media) new Image().src = mediaUrl(next.media); }, [isLoaded, next?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.defaultPrevented || sheet || (event.target as Element).closest?.('input,textarea,dialog')) return;
      if (event.key === 'ArrowRight') move(1); else if (event.key === 'ArrowLeft') move(-1);
      else if (event.key === ' ' && !(event.target as Element).closest?.('button')) setStopped(value => !value); else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [move, sheet]);

  const touch = useRef<{ x: number; y: number; time: number; timer: number } | null>(null);
  const down = (event: React.PointerEvent) => {
    if (event.button || typing) { (document.activeElement as HTMLElement | null)?.blur(); return; }
    event.currentTarget.setPointerCapture(event.pointerId);
    touch.current = { x: event.clientX, y: event.clientY, time: Date.now(), timer: window.setTimeout(() => setHeld(true), 200) };
  };
  const up = (event: React.PointerEvent) => {
    const start = touch.current; touch.current = null;
    if (!start) return;
    window.clearTimeout(start.timer); setHeld(false);
    const dx = event.clientX - start.x; const dy = event.clientY - start.y;
    if (event.type === 'pointercancel') return;
    if (dy > 80 && dy > Math.abs(dx)) { close(); return; }
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) { move(dx < 0 ? 1 : -1, true); return; }
    if (Date.now() - start.time > 250 || Math.hypot(dx, dy) > 12) return;
    const area = event.currentTarget.getBoundingClientRect();
    move(event.clientX - area.left < area.width / 3 ? -1 : 1);
  };

  const patch = (id: number, change: Partial<Story> | null) => setPeople(current => current.map(item => ({ ...item, stories: change ? item.stories.map(entry => (entry.id === id ? { ...entry, ...change } : entry)) : item.stories.filter(entry => entry.id !== id) })));
  const react = async (emoji: string) => {
    const value = story!.emoji === emoji ? null : emoji; const before = story!.emoji;
    patch(story!.id, { emoji: value });
    try { await workspaceRequest(`stories/${story!.id}/react`, { emoji: value }); } catch (error) { patch(story!.id, { emoji: before }); setNotice(message(error)); }
  };
  const remove = async () => {
    const target = story!; const position = at;
    if (!await confirmDelete('Delete this story for everyone? This cannot be undone.')) return;
    try {
      await workspaceRequest(`stories/${target.id}/delete`, {});
      tell({ type: 'viola:stories-changed' }); setSheet(null);
      const left = people[position.person].stories.length - 1;
      if (!left) { close(); return; }
      patch(target.id, null); setAt({ person: position.person, story: Math.min(position.story, left - 1) });
    } catch (error) { setSheet(null); setNotice(message(error)); }
  };
  const hide = async () => {
    try { await workspaceRequest(`stories/${story!.id}`, { hidden: !story!.hidden }); patch(story!.id, { hidden: !story!.hidden }); setNotice(story!.hidden ? 'The story is visible again.' : 'The story is hidden from others.'); } catch (error) { setNotice(message(error)); }
    setSheet(null);
  };

  if (!person || !story) return null;
  return <div ref={panel} tabIndex={-1} className="st-viewer" role="dialog" aria-modal="true" aria-label={`Story by ${person.name}`} data-no-swipe-back onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <button type="button" className="st-side st-side-prev" aria-label="Previous story" onClick={() => move(-1)}><ChevronLeft size={26} /></button>
    <div ref={stage} className="st-stage">
      <div className="st-media" onPointerDown={down} onPointerUp={up} onPointerCancel={up} onContextMenu={event => event.preventDefault()} style={story.kind === 'text' ? { background: gradient(story.background) } : undefined}>
        {story.kind === 'text' && <p dir="auto" className="st-text">{story.caption}</p>}
        {story.kind === 'photo' && story.media && <img key={story.id} src={mediaUrl(story.media)} alt={story.caption || `Photo by ${person.name}`} draggable={false} onLoad={() => setLoaded(story.id)} onError={() => setBroken(story.id)} />}
        {story.kind === 'video' && story.media && <video key={story.id} ref={video} src={mediaUrl(story.media)} poster={story.poster ? mediaUrl(story.poster) : undefined} playsInline autoPlay muted={muted} preload="auto" onLoadedData={() => setLoaded(story.id)} onError={() => setBroken(story.id)} />}
        {story.status === 'preparing' && <p className="st-status">Preparing your video. It appears for others when it is ready.</p>}
        {story.status === 'failed' && <p className="st-status">This video could not be converted. Delete it and try another file.</p>}
        {broken === story.id && <p className="st-status">This story could not be loaded.</p>}
        {story.status === 'ready' && !isLoaded && broken !== story.id && story.kind !== 'video' && <p className="st-status">Loading…</p>}
      </div>
      <div className={`st-top${held ? ' st-quiet' : ''}`}>
        <div className="st-lines" aria-hidden="true">{person.stories.map((item, index) => <span key={item.id}><i key={index === at.story ? `on-${item.id}` : 'off'} ref={index === at.story ? line : undefined} style={{ transform: `scaleX(${index < at.story ? 1 : 0})` }} /></span>)}</div>
        <div className="st-person"><Face person={person} size={36} /><div><strong dir="auto">{person.mine ? 'Your story' : person.name}</strong><small>{ago(story.created_at)}{story.clients && ' · Clients'}{story.hidden && ' · Hidden'}</small></div>
          <button type="button" className="st-icon" aria-label={stopped ? 'Play' : 'Pause'} onClick={() => setStopped(!stopped)}>{stopped ? <Play size={20} /> : <Pause size={20} />}</button>
          {story.kind === 'video' && <button type="button" className="st-icon" aria-label={muted ? 'Sound on' : 'Sound off'} onClick={() => setMuted(!muted)}>{muted ? <VolumeX size={20} /> : <Volume2 size={20} />}</button>}
          {story.can_manage && <button type="button" className="st-icon" aria-label="Story options" aria-expanded={sheet === 'menu'} onClick={() => setSheet(sheet === 'menu' ? null : 'menu')}><MoreHorizontal size={20} /></button>}
          <button type="button" className="st-icon" aria-label="Close" onClick={close}><X size={22} /></button></div>
        {notice && <p className="st-notice" role="status">{notice}</p>}
      </div>
      <div className={`st-bottom${story.kind !== 'text' && story.caption ? ' st-captioned' : ''}${held ? ' st-quiet' : ''}`}>
        {story.kind !== 'text' && story.caption && <p dir="auto" className="st-caption">{story.caption}</p>}
        {story.can_see_viewers && <button type="button" className="st-seen-button" onClick={() => setSheet('seen')}><Eye size={18} aria-hidden="true" />{story.views ?? 0} seen{person.mine && <><MessageCircle size={17} aria-hidden="true" />{story.replies ?? 0} {story.replies === 1 ? 'reply' : 'replies'}{Boolean(story.unread) && <b>{story.unread} new</b>}</>}</button>}
        {!person.mine && story.status === 'ready' && <Respond key={story.id} feed={feed} story={story} onReact={react} onTyping={setTyping} onNotice={setNotice} />}
      </div>
      {sheet === 'menu' && <><button type="button" className="st-shade" aria-label="Close options" onClick={() => setSheet(null)} /><div className="st-menu">
        <button type="button" onClick={() => setSheet('edit')}><Pencil size={17} /> Edit</button>
        {!person.mine && <button type="button" onClick={hide}>{story.hidden ? <Eye size={17} /> : <EyeOff size={17} />} {story.hidden ? 'Show again' : 'Hide from others'}</button>}
        <button type="button" className="st-danger" onClick={remove}><Trash2 size={17} /> Delete</button></div></>}
      {sheet === 'seen' && <SeenSheet story={story} mine={person.mine} onClose={() => setSheet(null)} onRead={() => patch(story.id, { unread: 0 })} />}
      {sheet === 'edit' && <EditSheet feed={feed} story={story} onClose={() => setSheet(null)} onSaved={change => { patch(story.id, change); setSheet(null); setNotice('Saved.'); tell({ type: 'viola:stories-changed' }); }} />}
    </div>
    <button type="button" className="st-side st-side-next" aria-label="Next story" onClick={() => move(1)}><ChevronRight size={26} /></button>
  </div>;
}

/** The transform that puts the player back on the circle it came from. */
function shrunk(stage: HTMLElement | null, box: StoryRequest['box'], frame: Window) {
  if (!stage || !box) return null;
  const outer = (frame.frameElement as HTMLElement | null)?.getBoundingClientRect();
  const area = stage.getBoundingClientRect();
  const x = box.x + (outer?.x ?? 0) + box.width / 2 - (area.x + area.width / 2);
  const y = box.y + (outer?.y ?? 0) + box.height / 2 - (area.y + area.height / 2);
  return `translate(${x}px, ${y}px) scale(${box.width / area.width})`;
}

function Respond({ feed, story, onReact, onTyping, onNotice }: { feed: Feed; story: Story; onReact: (emoji: string) => void; onTyping: (value: boolean) => void; onNotice: (value: string) => void }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  useEffect(() => () => onTyping(false), []); // eslint-disable-line react-hooks/exhaustive-deps
  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try { await workspaceRequest(`stories/${story.id}/reply`, { body: text.trim() }); setText(''); onNotice('Reply sent. Only the owner can read it.'); (document.activeElement as HTMLElement | null)?.blur(); } catch (error) { onNotice(message(error)); } finally { setSending(false); }
  };
  return <>
    {feed.can.react && <div className="st-emojis" role="group" aria-label="React">{feed.settings.emojis.map(emoji => <button key={emoji} type="button" aria-pressed={story.emoji === emoji} aria-label={`React ${emoji}`} onClick={() => onReact(emoji)}>{emoji}</button>)}</div>}
    {feed.can.reply && <form className="st-reply" onSubmit={send}><input dir="auto" value={text} maxLength={1000} placeholder="Reply privately…" aria-label="Reply" onFocus={() => onTyping(true)} onBlur={() => onTyping(false)} onChange={event => setText(event.target.value)} />
      <button type="submit" aria-label="Send reply" disabled={!text.trim() || sending} onPointerDown={event => event.preventDefault()}><Send size={18} /></button></form>}
  </>;
}

function SeenSheet({ story, mine, onClose, onRead }: { story: Story; mine: boolean; onClose: () => void; onRead: () => void }) {
  const [data, setData] = useState<Seen | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    workspaceRequest(`stories/${story.id}/seen`).then(value => { if (active) { setData(value); if (mine) onRead(); } }).catch(reason => { if (active) setError(message(reason)); });
    return () => { active = false; };
  }, [story.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const when = (value: string) => new Date(value).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  return <Sheet title="Seen by" onClose={onClose}>
    {error && <p className="st-error" role="alert">{error}</p>}
    {!data && !error && <p className="st-hint">Loading…</p>}
    {data && data.replies.length > 0 && <section><h3>Replies <small>only you can read these</small></h3><ul className="st-list">{data.replies.map(reply => <li key={reply.key}><Face person={reply} /><div><strong dir="auto">{reply.name}</strong><p dir="auto">{reply.body}</p><small>{when(reply.at)}</small></div></li>)}</ul></section>}
    {data && <section>{data.replies.length > 0 && <h3>Viewers</h3>}{data.viewers.length ? <ul className="st-list">{data.viewers.map(viewer => <li key={viewer.id}><Face person={viewer} /><div><strong dir="auto">{viewer.name}</strong><small>{when(viewer.last)} · watched {clock(viewer.watched_ms)}{viewer.plays > 1 && ` in ${viewer.plays} views`} · {viewer.finished ? 'finished' : 'not finished'}</small></div>{viewer.emoji && <span className="st-emoji">{viewer.emoji}</span>}</li>)}</ul> : <p className="st-hint">Nobody has watched it yet.</p>}</section>}
  </Sheet>;
}

function EditSheet({ feed, story, onClose, onSaved }: { feed: Feed; story: Story; onClose: () => void; onSaved: (change: Partial<Story>) => void }) {
  const [caption, setCaption] = useState(story.caption ?? '');
  const [audience, setAudience] = useState<Audience>({ team: false, clients: false, roles: [], users: [], ...story.audience });
  const [hours, setHours] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const changedAudience = useMemo(() => JSON.stringify(audience) !== JSON.stringify({ team: false, clients: false, roles: [], users: [], ...story.audience }), [audience, story.audience]);
  const left = Math.max(1, Math.round((Date.parse(story.expires_at) - Date.now()) / 3600000));
  const save = async () => {
    setSaving(true); setError('');
    try {
      await workspaceRequest(`stories/${story.id}`, { caption: caption.trim(), ...(hours ? { hours } : {}), ...(changedAudience ? { audience } : {}) });
      onSaved({ caption: caption.trim() || null, ...(changedAudience ? { audience, clients: audience.clients } : {}), ...(hours ? { expires_at: new Date(Date.now() + hours * 3600000).toISOString() } : {}) });
    } catch (reason) { setError(message(reason)); setSaving(false); }
  };
  return <Sheet title="Edit story" onClose={onClose}>
    <div className="st-field"><h3>{story.kind === 'text' ? 'Your words' : 'Caption'}</h3><textarea dir="auto" rows={3} maxLength={700} value={caption} onChange={event => setCaption(event.target.value)} aria-label="Caption" /></div>
    <ShareFields feed={feed} audience={audience} onAudience={setAudience} hours={hours} onHours={setHours} keepTime={`Keep (about ${left}h left)`} />
    {error && <p className="st-error" role="alert">{error}</p>}
    <button type="button" className="st-primary" disabled={saving || hours === 0} onClick={save}>{saving ? 'Saving…' : 'Save'}</button>
  </Sheet>;
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return <><button type="button" className="st-shade" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose} /><div className="st-sheet"><header className="st-head"><h2>{title}</h2><button type="button" className="st-icon" aria-label="Close panel" onClick={onClose}><X size={20} /></button></header><div className="st-sheet-body">{children}</div></div></>;
}
