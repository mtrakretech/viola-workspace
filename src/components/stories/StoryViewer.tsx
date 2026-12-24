import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ChevronLeft, Download, ChevronRight, Eye, EyeOff, Heart, MessageSquare, MoreHorizontal, Pencil, Plus, Send, Trash2, X } from 'lucide-react';
import { onLive } from '../../lib/live';
import { haptic } from '../../lib/navigationHaptics';
import { workspaceRequest } from '../../lib/workspace-request';
import { useWorkspaceDialog } from '../../lib/useWorkspaceDialog';
import { confirmDelete } from '../../lib/confirmDelete';
import { StoryWords } from './StoryWords';
import { Drawing, Stickers } from './StoryStickers';
import { PlaceSheet } from './StoryPlace';
import { HeartButton } from './HeartButton';
import { StoryFace, StoryLines, StoryTitle, StoryTune } from './StoryFace';
import { useCube, type Turn } from './useCube';
import { usePullDown } from './usePullDown';
import { useStillStage } from './useStillStage';
import { giveFile, storyFile } from './saveStory';
import type { Sticker } from './extras';
import { readWords } from './words';
import { Face, ShareFields } from './StoryShare';
import type { StoryRequest } from './StoryLayer';
import { loadFilm, loadPicture, pictureOf, readyFilm, readyPicture } from './storyMedia';
import { Leaving, useLeaving } from './useLeaving';
import { ago, burst, calm, cheer, evenSize, fitMedia, reactMove, gradient, mediaUrl, message, type Audience, type Feed, type Person, type Story } from './stories';
import { useCloser } from './zoom';
import { Cover, type Song } from './StoryMusic';

type Seen = {
  viewers: { id: number; name: string; avatar: string | null; at: string; emoji: string | null }[];
  answers: { key: number; id: number; name: string; avatar: string | null; sticker: string; choice: number | null; body: string | null; at: string }[];
  replies: { key: number; id: number; name: string; avatar: string | null; body: string; at: string }[];
};

export function StoryViewer({ request, tell, onLeave, onClose, onAdd }: { request: StoryRequest; tell: (data: object) => void; onLeave?: () => void; onClose: () => void; onAdd: () => void }) {
  const { feed, box, archive = false } = request; // the archive shows your own expired stories, one day after another
  const canAdd = feed.can.post && !archive;
  const [people, setPeople] = useState<Person[]>(feed.people);
  const firstUnseen = (person?: Person) => Math.max(0, person?.stories.findIndex(story => !story.seen) ?? 0);
  const [at, setAt] = useState(() => { const holder = request.story ? feed.people.findIndex(item => item.stories.some(entry => entry.id === request.story)) : -1; const person = Math.max(0, holder >= 0 ? holder : feed.people.findIndex(item => item.id === request.person)); const wanted = feed.people[person]?.stories.findIndex(item => item.id === request.story) ?? -1; return { person, story: wanted >= 0 ? wanted : firstUnseen(feed.people[person]) }; });
  const person = people[at.person];
  const story = person?.stories[at.story];

  const panel = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const soundless = useRef(0); // the story whose sound could not be loaded
  /** What sets the pace: the video, or the sound beside a photo or text. */
  const player = () => (story?.kind === 'video' ? video.current : story?.audio && soundless.current !== story.id ? audio.current : null);
  const pending = useRef<Promise<unknown>[]>([]);
  const [held, setHeld] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [typing, setTyping] = useState(false);
  const [picking, setPicking] = useState(false); // the emojis of the heart are open
  const [sheet, setSheet] = useState<'menu' | 'seen' | 'edit' | 'answer' | 'song' | 'place' | null>(null);
  const [page, leaving] = useLeaving(sheet);
  const [dragging, setDragging] = useState(false);
  const [asked, setAsked] = useState<Sticker | null>(null);
  const [loaded, setLoaded] = useState(0);
  const [broken, setBroken] = useState(0);
  const [muted, setMuted] = useState(false);
  const [notice, setNotice] = useState('');
  const bar = useRef<HTMLElement>(null);
  const [activity, setActivity] = useState<{ id: number; data?: Seen; error?: string } | null>(null);
  const wantsActivity = Boolean(story && story.can_see_viewers && story.status === 'ready' && person.mine);
  useEffect(() => {
    if (!wantsActivity || !story) return;
    let active = true; const id = story.id; let count = -1;
    const load = () => workspaceRequest(`stories/${id}/seen`).then(data => {
      if (!active) return;
      setActivity({ id, data });
      const arrived = count >= 0 && data.replies.length > count; count = data.replies.length;
      if (arrived) haptic('success');
      // The first look at a new comment is felt, as on Instagram.
      if (person.mine && story.unread) { haptic('success'); patch(id, { unread: 0 }); }
    }).catch(reason => { if (active) setActivity(current => (current?.id === id && current.data ? current : { id, error: message(reason) })); });
    void load();
    const stopLive = onLive(['stories', 'story-activity'], load);
    return () => { active = false; stopLive(); };
  }, [story?.id, wantsActivity]); // eslint-disable-line react-hooks/exhaustive-deps
  const seen = activity && activity.id === story?.id ? activity : null;
  const cube = useCube(stage, turn => { setSheet(null); setAt({ person: turn.person, story: turn.story }); });
  const [saving, setSaving] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const paused = held || stopped || typing || picking || saving || file !== null || sheet !== null || dragging || cube.turn !== null;
  const turnId = useRef(0);
  /** A story that is still on its way must not arrive under an open page. */
  const open = (name: NonNullable<typeof sheet>) => { turnId.current++; setHeld(false); setNotice(''); setSheet(name); };

  const closing = useRef(false);
  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true; onLeave?.();
    const item = stage.current;
    // Closed by pulling down, it goes on from where the finger left it.
    const from = item?.style.transform || 'none';
    if (item) item.style.transform = '';
    const target = shrunk(item, box, request.frame);
    let left = false; const finish = () => { if (!left) { left = true; onClose(); } };
    if (!item || !target || calm()) { finish(); return; }
    item.animate([{ transform: from, opacity: 1 }, { transform: target, opacity: .2 }], { duration: 200, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }).onfinish = finish;
    panel.current?.classList.add('is-closing');
    window.setTimeout(finish, 500); // a hidden page never finishes the movement
  }, [box, onClose, request.frame, tell]);
  // Escape closes the open page first, then the player.
  useWorkspaceDialog(panel, true, () => { if (sheet) setSheet(null); else close(); });
  useStillStage(stage);
  useEffect(() => {
    panel.current?.focus({ preventScroll: true }); // not the first button, or Space would press it instead of pausing
    const from = shrunk(stage.current, box, request.frame);
    if (from && !calm()) stage.current!.animate([{ transform: from, opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The next picture is ready before the story changes, so the old one never leaves an empty frame behind.
  const prepare = (target?: Story) => (!target || !pictureOf(target) || readyPicture(target) ? Promise.resolve() : loadPicture(target, !archive).then(() => { if (alive.current) setPrepared(count => count + 1); }).catch(() => {}));
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    // Measured while nobody waits for it, not when the keyboard opens.
    const timer = window.setTimeout(() => feed.settings.emojis.forEach(evenSize), 500);
    return () => { alive.current = false; window.clearTimeout(timer); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const show = (target: { person: number; story: number }, change: () => void) => {
    const id = ++turnId.current; if (cube.isMoving()) { cube.settle(); return; }
    const wanted = people[target.person]?.stories[target.story];
    if (!wanted || wanted.kind === 'text' || readyPicture(wanted)) { change(); return; }
    void Promise.race([prepare(wanted), new Promise(resolve => setTimeout(resolve, 350))]).then(() => { if (alive.current && id === turnId.current && !closing.current) change(); });
  };

  const move = useCallback((step: 1 | -1, whole = false) => {
    setSheet(null); setNotice(''); setHeld(false); setStopped(false);
    const current = people[at.person];
    if (!current) { close(); return; }
    const next = at.story + step;
    if (!whole && next >= 0 && next < current.stories.length) { const target = { person: at.person, story: next }; show(target, () => setAt(target)); return; }
    const other = at.person + step;
    if (other >= people.length) { close(); return; }
    if (other < 0) { setAt({ person: 0, story: 0 }); return; }
    const target: Turn = { person: other, story: firstUnseen(people[other]), step };
    show(target, () => { if (calm()) setAt(target); else cube.play(target); });
  }, [at, people, close]);
  const advance = useRef(move); advance.current = move;

  const seenIds = useRef(new Set<number>());
  const deleted = useRef(0);
  const state = useRef({ paused, muted }); state.current = { paused, muted };
  const [, setPrepared] = useState(0);
  // Decided once per story, so a late local copy does not swap the picture on screen.
  const shown = useMemo(() => ({ ...readyPicture(story), film: readyFilm(story) }) as { url?: string; fit?: 'cover' | 'contain'; film?: string }, [story?.id, story?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  // A video that is ready very fast tells so before this page listens, and would stay small with dark bars.
  useEffect(() => {
    const item = video.current; if (!item) return;
    const fit = () => { if (item.videoWidth) { fitMedia({ currentTarget: item }); setLoaded(story.id); } };
    fit(); item.addEventListener('timeupdate', fit, { once: true });
    return () => item.removeEventListener('timeupdate', fit);
  }, [story?.id, story?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  const isLoaded = story ? story.kind === 'text' || loaded === story.id || (story.kind === 'photo' && Boolean(shown.url)) : false;

  const ended = useRef(0);
  // One clock per story: it moves the line, measures watch time and goes on when the time is up.
  useEffect(() => {
    ended.current = 0;
    if (!story) { close(); return; }
    if (story.status !== 'ready' || !isLoaded) return;
    const total = story.audio && story.duration_ms ? story.duration_ms : feed.settings.photo_seconds * 1000;
    let elapsed = 0; let watched = 0; let last = performance.now(); let drawn = 0; let frame = 0; let finished = false; let reported = false;
    if (!archive && !seenIds.current.has(story.id)) { seenIds.current.add(story.id); tell({ type: 'viola:story-seen', ids: [story.id] }); }
    const report = () => {
      if (archive || deleted.current === story.id || reported && (person.mine || watched < 250)) return;
      pending.current.push(workspaceRequest(`stories/${story.id}/view`, { watched_ms: Math.round(watched), finished, again: reported }).catch(() => {}));
      reported = true; watched = 0;
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const delta = Math.min(now - last, 500); last = now;
      const media = player(); const film = story.kind === 'video';
      const running = !document.hidden && !state.current.paused && (media ? !media.paused && media.readyState > 2 : !film);
      if (running) { elapsed += delta; watched += delta; }
      const share = media?.ended ? 1 : film ? (media?.duration ? media.currentTime / media.duration : 0) : elapsed / total;
      // About 30 updates a second is smooth for a thin line and light without graphics acceleration.
      if (line.current && now - drawn > 32) { drawn = now; line.current.style.transform = `scaleX(${Math.min(1, share)})`; }
      if ((film ? media?.ended : share >= 1) && !finished) { finished = true; ended.current = story.id; if (line.current) line.current.style.transform = 'none'; advance.current(1); }
    };
    frame = requestAnimationFrame(tick);
    const hide = () => { if (document.hidden) report(); };
    document.addEventListener('visibilitychange', hide);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', hide); report(); };
  }, [story?.id, story?.status, isLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  // A finished story whose change was stopped (a page was opened, or the side was turned back) goes on now.
  useEffect(() => { if (!paused && story && ended.current === story.id) advance.current(1); }, [paused]); // eslint-disable-line react-hooks/exhaustive-deps

  // Must stay below the clock: on closing, its last view report is sent first and Home refreshes after it is saved.
  useEffect(() => () => { void Promise.allSettled(pending.current).then(() => tell({ type: 'viola:stories-changed' })); }, [tell]);

  useEffect(() => {
    if (story?.kind === 'video' || !story?.audio) audio.current?.pause();
    const media = player();
    if (!media) return;
    if (paused || document.hidden || (story?.kind !== 'video' && !isLoaded)) { media.pause(); return; }
    void media.play().catch(error => { if (error?.name === 'NotAllowedError') { setMuted(true); media.muted = true; void media.play().catch(() => setStopped(true)); } });
  }, [paused, story?.id, story?.kind, isLoaded]);
  useEffect(() => {
    const change = () => { if (document.hidden) { video.current?.pause(); audio.current?.pause(); } else if (!state.current.paused) void playing.current()?.play().catch(() => {}); };
    document.addEventListener('visibilitychange', change);
    return () => document.removeEventListener('visibilitychange', change);
  }, []);

  const playing = useRef(player); playing.current = player;

  // Only the next story is fetched early, and the first one of each neighbour for a swipe.
  const next = person?.stories[at.story + 1] ?? people[at.person + 1]?.stories[firstUnseen(people[at.person + 1])];
  const nextPerson = people[at.person + 1]?.stories[firstUnseen(people[at.person + 1])];
  const lastPerson = people[at.person - 1]?.stories[firstUnseen(people[at.person - 1])];
  useEffect(() => { if (isLoaded) void prepare(next).then(() => { if (alive.current) void prepare(nextPerson).then(() => { if (alive.current) void prepare(lastPerson); }).then(async () => { if (archive) return; for (const item of [next, nextPerson]) if (alive.current) await loadFilm(item).catch(() => {}); }); }); }, [isLoaded, next?.id, nextPerson?.id, lastPerson?.id]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // One finger: a tap goes on, a hold pauses, sideways turns the cube, down closes, up opens Activity or the message box.
  const touch = useRef<{ id: number; x: number; y: number; nowX: number; nowY: number; time: number; timer: number; way?: 'turn' | 'close' | 'up'; speed: number; last: number; lastTime: number } | null>(null);
  const tapped = useRef<{ x: number; y: number; time: number; timer: number } | null>(null);
  const current = useRef(0); current.current = story?.id ?? 0;
  useEffect(() => () => { window.clearTimeout(tapped.current?.timer); window.clearTimeout(touch.current?.timer); }, []);
  const canvas = useRef<HTMLDivElement>(null);
  const closer = useCloser(canvas, story?.id, setHeld);
  const down = (event: React.PointerEvent) => {
    if (event.button || typing) { (document.activeElement as HTMLElement | null)?.blur(); return; }
    if (closing.current) return;
    const first = touch.current;
    if (first ? !first.way && event.pointerId !== first.id : closer.isOn()) {
      event.currentTarget.setPointerCapture(event.pointerId); turnId.current++;
      if (first) { window.clearTimeout(first.timer); touch.current = null; }
      if (tapped.current) { window.clearTimeout(tapped.current.timer); tapped.current = null; }
      closer.begin(...(first ? [{ id: first.id, x: first.nowX, y: first.nowY }] : []), { id: event.pointerId, x: event.clientX, y: event.clientY });
      return;
    }
    if (first) return;
    cube.settle();
    event.currentTarget.setPointerCapture(event.pointerId);
    touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY, nowX: event.clientX, nowY: event.clientY, time: Date.now(), timer: window.setTimeout(() => setHeld(true), 200), speed: 0, last: event.clientX, lastTime: event.timeStamp };
  };
  const slide = (event: React.PointerEvent) => {
    closer.move(event);
    const start = touch.current; const item = stage.current;
    if (!start || !item || start.id !== event.pointerId) return;
    start.nowX = event.clientX; start.nowY = event.clientY;
    const dx = event.clientX - start.x; const dy = event.clientY - start.y;
    if (!start.way) {
      if (Math.hypot(dx, dy) < 10) return;
      window.clearTimeout(start.timer); setHeld(false); turnId.current++;
      if (tapped.current) { window.clearTimeout(tapped.current.timer); tapped.current = null; }
      start.way = Math.abs(dx) > Math.abs(dy) ? 'turn' : dy > 0 ? 'close' : 'up';
      if (start.way !== 'up') setDragging(true);
    }
    if (start.way === 'turn') {
      const passed = event.timeStamp - start.lastTime;
      if (passed > 0) { start.speed = start.speed * .4 + (start.last - event.clientX) / passed * .6; start.last = event.clientX; start.lastTime = event.timeStamp; }
      if (calm()) return;
      const share = Math.max(-1, Math.min(1, -(dx - Math.sign(dx) * 10) / item.offsetWidth)); const step = share < 0 ? -1 : 1; const other = people[at.person + step];
      cube.drag(share, other ? { person: at.person + step, story: firstUnseen(other), step } : null);
    } else if (start.way === 'close') item.style.transform = `translateY(${Math.max(0, dy)}px) scale(${1 - Math.min(.35, Math.max(0, dy) / 1600)})`;
    else if (dy < -60 && person.mine && story.can_see_viewers) { touch.current = null; haptic(); open('seen'); }
  };
  const up = (event: React.PointerEvent) => {
    closer.end(event);
    const start = touch.current;
    if (!start || start.id !== event.pointerId) return;
    touch.current = null;
    window.clearTimeout(start.timer); setHeld(false);
    const dx = event.clientX - start.x; const dy = event.clientY - start.y; const lost = event.type !== 'pointerup';
    if (start.way === 'turn') {
      const step = dx < 0 ? 1 : -1; const share = Math.abs(dx) / (stage.current?.offsetWidth || 1);
      // A finger that stopped before leaving has no speed any more.
      const speed = event.timeStamp - start.lastTime > 90 ? 0 : start.speed * step;
      const onward = !lost && (share > .5 && speed > -.25 || share > .04 && speed > .3);
      if (calm()) { setDragging(false); if (onward) move(step, true); return; }
      if (onward && !people[at.person + step] && step > 0) { close(); return; }
      setDragging(false);
      cube.release(onward && Boolean(people[at.person + step]), Math.abs(speed), () => {});
      return;
    }
    if (start.way === 'close') {
      const item = stage.current!;
      if (!lost && (dy > 110 || dy > 40 && dy / (Date.now() - start.time) > .6)) { close(); return; }
      const from = item.style.transform; item.style.transform = ''; setDragging(false);
      if (!calm()) item.animate([{ transform: from || 'none' }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' });
      return;
    }
    // Phones show the keyboard only when the finger is lifted.
    if (start.way === 'up' && !lost && dy < -50 && !person.mine) { haptic(); stage.current?.querySelector<HTMLElement>('.st-reply input')?.focus({ preventScroll: true }); return; }
    if (lost || start.way || Date.now() - start.time > 250) return;
    const area = event.currentTarget.getBoundingClientRect(); const now = Date.now(); const before = tapped.current;
    if (before && now - before.time < 300 && Math.hypot(event.clientX - before.x, event.clientY - before.y) < 60) {
      window.clearTimeout(before.timer); tapped.current = null; like({ x: event.clientX, y: event.clientY }); return;
    }
    if (event.clientX - area.left < area.width / 3) { move(-1); return; }
    if (person.mine || !feed.can.react || story.status !== 'ready') { move(1); return; }
    // A second tap likes the story, so "next" waits a moment for it.
    const id = story.id;
    tapped.current = { x: event.clientX, y: event.clientY, time: now, timer: window.setTimeout(() => { tapped.current = null; if (current.current === id && !state.current.paused) advance.current(1); }, 220) };
  };

  const patch = (id: number, change: Partial<Story> | null) => setPeople(current => current.map(item => ({ ...item, stories: change ? item.stories.map(entry => (entry.id === id ? { ...entry, ...change } : entry)) : item.stories.filter(entry => entry.id !== id) })));
  /** From the row an emoji always flies to the middle; only the button beside the message box takes a reaction back. */
  const react = async (emoji: string, from?: HTMLElement, always = false) => {
    const before = story!.emoji; const value = !always && before === emoji ? null : emoji;
    if (value) { haptic('success'); cheer(stage.current, value, undefined, from); }
    if (value === before) return;
    patch(story!.id, { emoji: value });
    try { await workspaceRequest(`stories/${story!.id}/react`, { emoji: value }); } catch (error) { patch(story!.id, { emoji: before }); setNotice(message(error)); }
  };
  /** Double tap only ever adds a like, as on Instagram. */
  const like = (point: { x: number; y: number }) => {
    const target = story!; const emoji = target.emoji ?? feed.settings.emojis.find(item => item.startsWith('❤')) ?? feed.settings.emojis[0];
    if (!emoji) return;
    haptic('success'); cheer(stage.current, emoji, point);
    if (target.emoji) return;
    patch(target.id, { emoji });
    workspaceRequest(`stories/${target.id}/react`, { emoji }).catch(error => { patch(target.id, { emoji: null }); setNotice(message(error)); });
  };
  const answer = async (sticker: string, value: { choice?: number; body?: string }) => {
    const target = story!; const before = target.answers;
    patch(target.id, { answers: { ...before, [sticker]: value.choice ?? true } });
    try { await workspaceRequest(`stories/${target.id}/answer`, { sticker, ...value }); haptic('success'); return true; } catch (error) {
      if ((error as { status?: number }).status !== 409) patch(target.id, { answers: before });
      setNotice(message(error)); return false;
    }
  };
  /** Someone who was mentioned puts a copy in their own story. */
  const share = async () => {
    const { id } = story!;
    haptic(); patch(id, { mentions_me: false });
    try { await workspaceRequest(`stories/${id}/share`, {}); haptic('success'); setNotice('Added to your story.'); tell({ type: 'viola:stories-changed' }); } catch (error) { setNotice(message(error)); if ((error as { status?: number }).status !== 422) patch(id, { mentions_me: true }); }
  };
  const [sharing, setSharing] = useState(false);
  const background = useRef(false);
  /** From the archive back to Home, as a new story. */
  const shareAgain = async () => {
    haptic(); setSheet(null); setSharing(true);
    try { await workspaceRequest(`stories/${story!.id}/repost`, {}); haptic('success'); setNotice('Shared to your story again.'); } catch (error) { setNotice(message(error)); } finally { setSharing(false); }
  };
  const save = async () => {
    if (saving) return;
    haptic(); setSaving(true); setNotice(story!.kind === 'video' ? 'Making your video…' : 'Saving…');
    try {
      const made = await storyFile(story!, stage.current, () => alive.current);
      if (!alive.current || !made) return;
      await give(made);
    } catch (error) { setNotice(message(error)); quietSoon(); } finally { setSaving(false); }
  };
  const quietSoon = () => window.setTimeout(() => { if (alive.current) setNotice(''); }, 2800);
  /** iPhones open the share window only right after a touch, so a file that took longer waits for one. */
  const give = async (made: File) => {
    const result = await giveFile(made);
    if (!alive.current) return;
    if (result === 'touch') { setFile(made); setNotice(''); return; }
    setFile(null); setNotice(result === 'saved' ? 'Saved.' : ''); if (result === 'saved') haptic('success'); quietSoon();
  };
  const remove = async () => {
    const target = story!; const position = at;
    if (!await confirmDelete(archive ? 'Delete this story from your archive? This cannot be undone.' : 'Delete this story for everyone? This cannot be undone.')) return;
    try {
      await workspaceRequest(`stories/${target.id}/delete`, {});
      deleted.current = target.id;
      tell({ type: 'viola:stories-changed', deleted: target.id }); setSheet(null);
      const left = people[position.person].stories.length - 1;
      if (!left) { close(); return; }
      patch(target.id, null); setAt({ person: position.person, story: Math.min(position.story, left - 1) });
    } catch (error) { setSheet(null); setNotice(message(error)); }
  };
  const hide = async () => {
    try { await workspaceRequest(`stories/${story!.id}`, { hidden: !story!.hidden }); patch(story!.id, { hidden: !story!.hidden }); setNotice(story!.hidden ? 'The story is visible again.' : 'The story is hidden from others.'); } catch (error) { setNotice(message(error)); }
    setSheet(null);
  };

  const words = readWords(story?.background);
  if (!person || !story) return null;
  return <div ref={panel} tabIndex={-1} className="st-viewer st-watch" role="dialog" aria-modal="true" aria-label={`Story by ${person.name}`} data-no-swipe-back
    // A phone may refuse sound until the first touch; that touch turns it on.
    onClickCapture={() => { if (!muted) return; setMuted(false); const media = player(); if (media) media.muted = false; }}
    onPointerDown={event => { background.current = event.target === event.currentTarget && !cube.isMoving() && !dragging; }} onClick={event => { if (event.target === event.currentTarget && background.current) close(); }}>
    <button type="button" className="st-side st-side-prev" aria-label="Previous story" onClick={() => move(-1)}><ChevronLeft size={26} /></button>
    <div ref={stage} className="st-stage">
      {/* One player for all stories: phones let it go on by itself once it was started by a touch. */}
      <audio ref={audio} src={story.audio ? mediaUrl(story.audio) : undefined} muted={muted} preload="auto" onError={() => { if (story.audio) soundless.current = story.id; }} />
      <div className="st-frame" style={story.kind === 'text' ? { background: gradient(story.background) } : undefined}>
        <div ref={canvas} className="st-canvas" onWheel={closer.onWheel} onPointerDown={down} onPointerMove={slide} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onContextMenu={event => event.preventDefault()}><div className="st-media">
          {words && story.caption && <StoryWords key={`words-${story.id}`} text={story.caption} words={words} tags={story.extras?.tags} />}
          <Drawing key={`lines-${story.id}`} lines={story.extras?.lines} />
          <Stickers key={`stickers-${story.id}`} stickers={story.extras?.stickers} answering={person.mine ? undefined : { given: story.answers, onVote: (id, choice) => void answer(id, { choice }), onAsk: sticker => { setAsked(sticker); open('answer'); } }} onPlace={sticker => { haptic(); setAsked(sticker); open('place'); }} />
          {story.kind === 'text' && !words && <p dir="auto" className="st-text">{story.caption}</p>}
          {/* Neighbours wait here unseen and already drawn, so a change needs no loading. */}
          {[story, person.stories[at.story - 1], next, nextPerson, lastPerson].filter((item, index, all): item is Story => Boolean(item && item.kind === 'photo' && item.media && all.indexOf(item) === index && (item === story || readyPicture(item)))).sort((a, b) => a.id - b.id).map(item => {
            const current = item === story; const copy = current ? shown : readyPicture(item)!;
            return <img key={item.id} decoding="sync" style={{ objectFit: copy.fit, opacity: current ? 1 : 0 }} src={copy.url ?? mediaUrl(item.media!)} alt={current ? item.caption || `Photo by ${person.name}` : ''} aria-hidden={!current} draggable={false}
              onLoad={event => { fitMedia(event); if (current) setLoaded(item.id); }} onError={() => { if (current) setBroken(item.id); }} />;
          })}
          {story.kind === 'video' && story.media && <video key={story.id} ref={video} style={{ objectFit: shown.fit }} src={shown.film ?? mediaUrl(story.media)} poster={shown.url ?? (story.poster ? mediaUrl(story.poster) : undefined)} playsInline autoPlay muted={muted} preload="auto" onLoadedMetadata={fitMedia} onLoadedData={() => setLoaded(story.id)} onError={() => setBroken(story.id)} />}
          {story.status === 'preparing' && <p className="st-status">Preparing your video. It appears for others when it is ready.</p>}
          {story.status === 'failed' && <p className="st-status">This video could not be converted. Delete it and try another file.</p>}
          {broken === story.id && <p className="st-status">This story could not be loaded.</p>}
          {story.status === 'ready' && !isLoaded && broken !== story.id && story.kind !== 'video' && <p className="st-status">Loading…</p>}
          {story.kind !== 'text' && !words && story.caption && <p dir="auto" className="st-caption">{story.caption}</p>}
        </div></div>
        <div className={`st-top${held ? ' st-quiet' : ''}`}>
          <StoryLines person={person} at={at.story} line={line} />
          {notice && <p className="st-notice" role="status">{notice}</p>}
        </div>
        {!held && !typing && !picking && <StoryTune story={story} onSong={() => { haptic(); open('song'); }} />}
        {file && <div className="st-ready"><strong>The {story.kind === 'video' ? 'video' : 'picture'} is ready</strong><button type="button" className="st-primary" onClick={() => { haptic(); void give(file); }}>Save to device</button><button type="button" className="st-link" onClick={() => setFile(null)}>Not now</button></div>}
        {story.mentions_me && !held && !typing && !picking && story.status === 'ready' && <button type="button" className="st-reshare" onClick={() => void share()}><Plus size={18} strokeWidth={2.5} /> Add to your story</button>}
        {person.mine && !held && seen?.data && seen.data.replies.length > 0 && <Comments key={story.id} replies={seen.data.replies} />}
      </div>
      <footer ref={bar} className={`st-bar${held ? ' st-quiet' : ''}${typing ? ' is-raised' : ''}`}>
        {person.mine ? <div className="st-glass st-who"><Face person={person} size={30} />
          <StoryTitle person={person} story={story} when={archive ? whenPosted(story.created_at) : undefined} /></div>
          : <button type="button" className="st-glass st-who" aria-label={`Options for the story of ${person.name}`} aria-expanded={sheet === 'menu'} disabled={story.status !== 'ready' && !story.can_manage} onClick={() => { haptic(); open('menu'); }}><Face person={person} size={30} /><StoryTitle person={person} story={story} /></button>}
        {person.mine && <div className="st-glass st-acts"><button type="button" className="st-icon st-views" aria-label={`Activity${story.views ? `, ${story.views} views` : ''}`} onClick={() => { haptic(); open('seen'); }}><Eye size={24} strokeWidth={1.75} />{Boolean(story.views) && <small>{story.views}</small>}</button>
          {archive && feed.can.post && <button type="button" className="st-main" disabled={sharing} onClick={() => void shareAgain()}>Share again</button>}</div>}
        {!person.mine && (story.status === 'ready' ? <Respond key={story.id} person={person} feed={feed} story={story} onReact={react} onTyping={setTyping} onPicking={setPicking} onNotice={setNotice} />
          : story.can_manage && <div className="st-glass st-acts"><button type="button" className="st-icon" aria-label="Story options" onClick={() => open('menu')}><MoreHorizontal size={24} /></button></div>)}
      </footer>
      <Leaving on={leaving}>
      {page === 'menu' && <><button type="button" className="st-shade" aria-label="Close options" onClick={() => setSheet(null)} /><div className="st-menu is-start">
        {!archive && story.can_manage && <button type="button" onClick={() => setSheet('edit')}><Pencil size={17} /> Edit</button>}
        {story.can_manage && <button type="button" onClick={hide}>{story.hidden ? <Eye size={17} /> : <EyeOff size={17} />} {story.hidden ? 'Show again' : 'Hide from others'}</button>}
        {story.status === 'ready' && <button type="button" disabled={saving} onClick={() => { setSheet(null); void save(); }}><Download size={17} /> Save to device</button>}
        {story.can_manage && <button type="button" className="st-danger" onClick={remove}><Trash2 size={17} /> Delete</button>}</div></>}
      {page === 'seen' && person.mine && <Activity person={person} story={story} seen={seen} canAdd={canAdd} onPick={index => setAt({ person: at.person, story: index })} onAdd={onAdd} onDelete={remove} onSave={story.status === 'ready' && !saving ? () => { setSheet(null); void save(); } : undefined} onClose={() => setSheet(null)} />}
      {page === 'song' && story.extras?.song && <SongSheet song={story.extras.song} onClose={() => setSheet(null)} />}
      {page === 'place' && asked && <PlaceSheet place={asked} onClose={() => setSheet(null)} />}
      {page === 'answer' && asked && <AnswerSheet key={asked.id} question={asked.text} onClose={() => setSheet(null)} onSend={body => { setSheet(null); void answer(asked.id!, { body }).then(sent => { if (sent) setNotice('Sent'); }); }} />}
      {page === 'edit' && <EditSheet feed={feed} story={story} onClose={() => setSheet(null)} onSaved={change => { patch(story.id, change); setSheet(null); setNotice('Saved.'); tell({ type: 'viola:stories-changed' }); }} />}
      </Leaving>
    </div>
    {cube.turn && people[cube.turn.person]?.stories[cube.turn.story] && <StoryFace key={cube.turn.person} ref={cube.beside} person={people[cube.turn.person]} story={people[cube.turn.person].stories[cube.turn.story]} picture={readyPicture(people[cube.turn.person].stories[cube.turn.story])} when={archive ? whenPosted(people[cube.turn.person].stories[cube.turn.story].created_at) : undefined} canReply={feed.can.reply} canReact={feed.can.react} />}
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

function Respond({ person, feed, story, onReact, onTyping, onPicking, onNotice }: { onPicking: (value: boolean) => void; person: Person; feed: Feed; story: Story; onReact: (emoji: string, from?: HTMLElement, always?: boolean) => void; onTyping: (value: boolean) => void; onNotice: (value: string) => void }) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [row, gone] = useLeaving(open);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => () => onTyping(false), []); // eslint-disable-line react-hooks/exhaustive-deps
  const focus = (value: boolean) => { setOpen(value); onTyping(value); };
  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try { await workspaceRequest(`stories/${story.id}/reply`, { body: text.trim() }); haptic('success'); setText(''); onNotice('Sent'); (document.activeElement as HTMLElement | null)?.blur(); } catch (error) { onNotice(message(error)); } finally { setSending(false); }
  };
  return <>
    {row && feed.can.react && <div className={`st-emojis${gone ? ' is-gone' : ''}`} inert={gone} role="group" aria-label="React">{feed.settings.emojis.map((emoji, index) => <button key={emoji} type="button" style={{ animationDelay: `${index * 35}ms` }} aria-pressed={story.emoji === emoji} aria-label={`React ${emoji}`} onPointerDown={event => event.preventDefault()} onClick={event => { onReact(emoji, event.currentTarget, true); (document.activeElement as HTMLElement | null)?.blur(); focus(false); }}><i className={`st-react st-react-${reactMove(emoji, index)}`} style={{ fontSize: `${evenSize(emoji)}em`, animationDelay: `${.3 + index * .13}s` }}>{emoji}</i></button>)}</div>}
    {/* The message box is always there, only unseen: phones open the keyboard just for a field that can take it at once. */}
    {feed.can.reply && <form className={`st-reply${open ? '' : ' is-away'}`} onSubmit={send}><input ref={field} tabIndex={open ? 0 : -1} dir="auto" value={text} maxLength={1000} placeholder="Comment on story…" aria-label={`Comment on the story of ${person.name}`} enterKeyHint="send" onFocus={() => focus(true)} onBlur={() => focus(false)} onChange={event => setText(event.target.value)} />
      {text.trim() && <button type="submit" aria-label="Send reply" disabled={sending} onPointerDown={event => event.preventDefault()}><Send size={20} /></button>}</form>}
    <div className={`st-glass st-acts${open ? ' is-away' : ''}`} inert={open}>
      {feed.can.react && feed.settings.emojis.length > 0 && <HeartButton emojis={feed.settings.emojis} chosen={story.emoji} onReact={onReact} onPicking={onPicking} />}
      {feed.can.reply && <button type="button" className="st-main" onClick={() => { haptic(); field.current?.focus({ preventScroll: true }); }}>Reply</button>}</div>
  </>;
}

/** The newest comments take turns at the bottom left of your own story. */
function Comments({ replies }: { replies: Seen['replies'] }) {
  const [index, setIndex] = useState(0);
  const box = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (replies.length < 2) return;
    const timer = window.setInterval(() => setIndex(value => (value + 1) % replies.length), 2200);
    return () => window.clearInterval(timer);
  }, [replies.length]);
  const now = replies[index % replies.length];
  const others = replies.filter((reply, position) => reply.id !== now.id && replies.findIndex(item => item.id === reply.id) === position).slice(0, 2);
  return <button ref={box} type="button" className="st-comments" aria-label={`${now.name}: ${now.body}`} onClick={() => { haptic(); burst(box.current, '❤️'); }}>
    <span className="st-cluster">{others.map(reply => <Face key={reply.id} person={reply} size={20} />)}<span key={now.key} className="st-pop"><Face person={now} size={30} /></span></span>
    <span key={`text-${now.key}`} className="st-bubble" dir="auto">{now.body}</span></button>;
}

const whenPosted = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Baghdad', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function SongSheet({ song, onClose }: { song: Song; onClose: () => void }) {
  const card = <><Cover src={song.cover ? mediaUrl(`stories/music/${song.id}/cover`) : null} size={56} /><strong dir="auto">{song.title}<small dir="auto">{song.artist}</small></strong></>;
  return <><button type="button" className="st-shade" aria-label="Close song" onClick={onClose} /><div className="st-sheet"><header className="st-head"><h2>Song</h2><button type="button" className="st-icon" aria-label="Close panel" onClick={onClose}><X size={20} /></button></header><div className="st-sheet-body">
    {/* The songs are free to use as long as the artist is named and the source, with its licence, can be reached: the card opens it. */}
    {song.page ? <a className="st-sound" href={song.page} target="_blank" rel="noopener noreferrer" title={song.license ? `Licence: ${song.license}` : undefined} aria-label={`${song.title} by ${song.artist}. Opens the song's page`}>{card}</a> : <div className="st-sound">{card}</div>}
  </div></div></>;
}

function Activity({ person, story, seen, canAdd, onPick, onAdd, onDelete, onSave, onClose }: { person: Person; story: Story; seen: { data?: Seen; error?: string } | null; canAdd: boolean; onPick: (index: number) => void; onAdd: () => void; onDelete: () => void; onSave?: () => void; onClose: () => void }) {
  const data = seen?.data;
  const page = useRef<HTMLDivElement>(null);
  usePullDown(page, onClose);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => { const row = strip.current; const chosen = row?.querySelector<HTMLElement>('[aria-pressed=true]'); if (row && chosen) row.scrollTo({ left: chosen.offsetLeft + chosen.offsetWidth / 2 - row.clientWidth / 2, behavior: calm() ? 'auto' : 'smooth' }); }, [story.id]);
  const viewers = data?.viewers; const past = (iso: string) => { const time = ago(iso); return time === 'now' ? time : `${time} ago`; };
  const count = (value: number | undefined, name: string, icon: React.ReactNode) => <div>{icon}<b>{value === undefined ? '–' : value.toLocaleString('en-US')}</b><span>{name}</span></div>;
  return <div ref={page} className="st-activity">
    <div ref={strip} className="st-thumbs">{person.stories.map((item, index) => <button key={item.id} type="button" aria-label={`Story ${index + 1}, ${item.views ?? 0} views`} aria-pressed={item.id === story.id} style={item.kind === 'text' ? { background: gradient(item.background) } : undefined} onClick={() => { haptic(); onPick(index); }}>
      {item.poster ? <img src={mediaUrl(item.poster)} alt="" /> : <i dir="auto">{item.caption}</i>}</button>)}
      {person.mine && canAdd && <button type="button" className="st-thumb-add" aria-label="Add a story" onClick={onAdd}><Camera size={22} /></button>}</div>
    <div className="st-insights">
      <header><h2>Story insights</h2>{onSave && <button type="button" className="st-icon" aria-label="Save to device" onClick={onSave}><Download size={20} /></button>}{story.can_manage && <button type="button" className="st-icon" aria-label="Delete story" onClick={onDelete}><Trash2 size={20} /></button>}<button type="button" className="st-icon st-off" aria-label="Close panel" onClick={onClose}><X size={16} strokeWidth={2.25} /></button></header>
      <div className="st-sheet-body">
        <div className="st-counts">{count(viewers?.length ?? story.views, 'Views', <Eye />)}{count(data?.replies.length ?? story.replies, 'Replies', <MessageSquare />)}{count(viewers?.filter(viewer => viewer.emoji).length, 'Likes', <Heart />)}</div>
        {seen?.error && <p className="st-error" role="alert">{seen.error}</p>}
        {!data && !seen?.error && <p className="st-hint">Loading…</p>}
        {data && story.extras?.stickers?.filter(sticker => sticker.id).map(sticker => <Results key={sticker.id} sticker={sticker} answers={data.answers.filter(item => item.sticker === sticker.id)} />)}
        {data && data.replies.length > 0 && <section><h3>Replies</h3><ul className="st-list">{data.replies.map(reply => <li key={reply.key}><Face person={reply} size={48} /><div><strong dir="auto">{reply.name}</strong><p dir="auto">{reply.body}</p></div><small>{past(reply.at)}</small></li>)}</ul></section>}
        {viewers && <section><h3>Viewers • {viewers.length.toLocaleString('en-US')}</h3>{viewers.length ? <ul className="st-list">{[...viewers].sort((a, b) => Number(Boolean(b.emoji)) - Number(Boolean(a.emoji))).map(viewer => <li key={viewer.id}><span className="st-liked"><Face person={viewer} size={48} />{viewer.emoji && <i style={{ fontSize: `${20 * evenSize(viewer.emoji)}px` }}>{viewer.emoji}</i>}</span><div><strong dir="auto">{viewer.name}</strong></div><small>{past(viewer.at)}</small></li>)}</ul> : <p className="st-hint">No views yet.</p>}</section>}
      </div>
    </div>
  </div>;
}

/** Votes and answers. The server sends them only to the person who posted. */
function Results({ sticker, answers }: { sticker: Sticker; answers: Seen['answers'] }) {
  return <section><h3 dir="auto">{sticker.text || 'Poll'}</h3>{sticker.type === 'poll' ? <div className="st-results">{sticker.options!.map((option, index) => {
    const voters = answers.filter(item => item.choice === index); const share = answers.length ? Math.round(voters.length / answers.length * 100) : 0;
    return <div key={index}><i style={{ width: `${share}%` }} /><span dir="auto">{option}</span><span className="st-faces" title={voters.map(voter => voter.name).join(', ')}>{voters.slice(0, 5).map(voter => <Face key={voter.key} person={voter} size={22} />)}</span><b>{share}%</b></div>;
  })}</div> : answers.length ? <ul className="st-list">{answers.map(item => <li key={item.key}><Face person={item} size={48} /><div><strong dir="auto">{item.name}</strong><p dir="auto">{item.body}</p></div><small>{ago(item.at)}</small></li>)}</ul> : <p className="st-hint">No answers yet.</p>}</section>;
}

function AnswerSheet({ question, onSend, onClose }: { question: string; onSend: (body: string) => void; onClose: () => void }) {
  const [body, setBody] = useState('');
  return <Sheet title={question} onClose={onClose}><form className="st-form" onSubmit={event => { event.preventDefault(); if (body.trim()) onSend(body.trim()); }}>
    <input dir="auto" autoFocus value={body} maxLength={300} placeholder="Type something…" aria-label="Your answer" enterKeyHint="send" onChange={event => setBody(event.target.value)} /><button type="submit" className="st-primary" disabled={!body.trim()}>Send</button></form></Sheet>;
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
