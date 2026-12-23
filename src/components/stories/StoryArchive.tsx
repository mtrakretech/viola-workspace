import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, CircleDashed } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { useWorkspaceDialog } from '../../lib/useWorkspaceDialog';
import { workspaceRequest } from '../../lib/workspace-request';
import { Drawing, Stickers } from './StoryStickers';
import { StoryViewer } from './StoryViewer';
import { StoryWords } from './StoryWords';
import type { StoryRequest } from './StoryLayer';
import { calm, gradient, mediaUrl, message, type Feed, type Person, type Story } from './stories';
import { readWords } from './words';
import './stories.css';

type Page = { feed: Feed; stories: Story[]; more: boolean };

// The server writes Baghdad time, so the first ten letters are the day.
const dayOf = (story: Story) => story.created_at.slice(0, 10);
const monthName = (month: string, style: 'short' | 'long') => new Date(`${month}-01T12:00:00Z`).toLocaleDateString('en-GB', { month: style, ...(style === 'long' ? { year: 'numeric' as const } : {}), timeZone: 'UTC' });
const thisMonth = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Baghdad' }).slice(0, 7);
const shift = (month: string, step: number) => { const [year, number] = month.split('-').map(Number); return new Date(Date.UTC(year, number - 1 + step, 1)).toISOString().slice(0, 7); };
const length = (story: Story) => { const seconds = Math.round((story.duration_ms ?? 0) / 1000); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; };
const byTime = (a: Story, b: Story) => a.created_at.localeCompare(b.created_at) || a.id - b.id;

/** The story as it was, small. Sizes inside follow the width of the picture. */
function Small({ story }: { story: Story }) {
  const words = readWords(story.background);
  return <span className="st-mini" data-text={story.kind === 'text' || undefined} style={story.kind === 'text' ? { background: gradient(story.background) } : undefined}>
    {story.poster && <img src={mediaUrl(story.poster)} alt="" loading="lazy" decoding="async" />}
    <Drawing lines={story.extras?.lines} /><Stickers stickers={story.extras?.stickers} />
    {story.caption && (words ? <StoryWords text={story.caption} words={words} tags={story.extras?.tags} /> : <i dir="auto">{story.caption}</i>)}
  </span>;
}

/** Your own expired stories. Nobody else can open them, not even a super admin. */
export function StoryArchive({ onClose: closed }: { onClose: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const onClose = () => { if (calm()) closed(); else if (!leaving) { setLeaving(true); window.setTimeout(closed, 180); } };
  const panel = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<'grid' | 'calendar'>('grid');
  const [feed, setFeed] = useState<Feed | null>(null);
  const [stories, setStories] = useState<Story[] | null>(null);
  const [more, setMore] = useState(false);
  const [month, setMonth] = useState(thisMonth);
  const [days, setDays] = useState<Record<string, Story[]>>({});
  const [error, setError] = useState('');
  const [request, setRequest] = useState<StoryRequest | null>(null);
  const alive = useRef(true); const loading = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useWorkspaceDialog(panel, !request, onClose);

  const load = useCallback(async (before?: number) => {
    if (loading.current) return;
    loading.current = true; setError('');
    try {
      const page: Page = await workspaceRequest(`stories/archive${before ? `?before=${before}` : ''}`);
      if (!alive.current) return;
      setFeed(page.feed); setMore(page.more); setStories(all => (before ? [...all ?? [], ...page.stories.filter(item => !all?.some(known => known.id === item.id))] : page.stories));
    } catch (reason) { if (alive.current) setError(message(reason)); } finally { loading.current = false; }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (tab !== 'calendar' || days[month]) return;
    let active = true; setError('');
    workspaceRequest(`stories/archive?month=${month}`).then((page: Page) => { if (active) { setFeed(page.feed); setDays(all => ({ ...all, [month]: page.stories })); } }).catch(reason => { if (active) setError(message(reason)); });
    return () => { active = false; };
  }, [tab, month, days]);

  // The next page is fetched shortly before the end of the list.
  const end = useRef<HTMLDivElement>(null);
  const last = stories?.at(-1)?.id;
  useEffect(() => {
    if (!more || tab !== 'grid' || !end.current) return;
    const watch = new IntersectionObserver(entries => { if (entries[0].isIntersecting) void load(last); }, { root: panel.current!.querySelector('.st-archive-body'), rootMargin: '600px' });
    watch.observe(end.current);
    return () => watch.disconnect();
  }, [more, last, tab, load]);

  /** One day after another, like one person after another on Home. */
  const open = (list: Story[], story: Story, target: HTMLElement) => {
    if (!feed) return;
    haptic();
    const groups = new Map<string, Story[]>();
    [...list].sort(byTime).forEach(item => groups.set(dayOf(item), [...groups.get(dayOf(item)) ?? [], { ...item, seen: true }]));
    const people: Person[] = [...groups.values()].map(items => ({ ...feed.me, mine: true, ring: null, stories: items }));
    const { x, y, width, height } = target.getBoundingClientRect();
    setRequest({ mode: 'view', archive: true, feed: { ...feed, people }, person: feed.me.id, story: story.id, box: { x, y, width, height }, frame: window, key: Date.now() });
  };
  const tell = useCallback((data: { deleted?: number }) => {
    if (!data.deleted) return;
    const keep = (all: Story[]) => all.filter(item => item.id !== data.deleted);
    setStories(all => all && keep(all)); setDays(all => Object.fromEntries(Object.entries(all).map(([key, items]) => [key, keep(items)])));
  }, []);

  const inMonth = days[month];
  const byDay = useMemo(() => { const found = new Map<number, Story[]>(); [...inMonth ?? []].sort(byTime).forEach(item => { const day = Number(dayOf(item).slice(8)); found.set(day, [...found.get(day) ?? [], item]); }); return found; }, [inMonth]);
  const [year, number] = month.split('-').map(Number);
  const blanks = new Date(Date.UTC(year, number - 1, 1)).getUTCDay(); const total = new Date(Date.UTC(year, number, 0)).getUTCDate();

  return createPortal(<>
    <div ref={panel} className={`st-viewer st-archive${leaving ? ' is-leaving' : ''}`} role="dialog" aria-modal="true" aria-label="Stories archive" data-no-swipe-back>
      <header><button type="button" className="st-icon" aria-label="Back" onClick={onClose}><ArrowLeft size={26} /></button><h2>Stories archive</h2></header>
      <div className="st-archive-tabs" role="tablist" aria-label="Archive view">
        <button type="button" role="tab" aria-selected={tab === 'grid'} aria-label="Stories" onClick={() => { haptic(); setTab('grid'); }}><CircleDashed size={25} /></button>
        <button type="button" role="tab" aria-selected={tab === 'calendar'} aria-label="Calendar" onClick={() => { haptic(); setTab('calendar'); }}><CalendarDays size={25} /></button></div>
      <div className="st-archive-body" role="tabpanel">
        {error && <p className="st-hint" role="alert">{error}</p>}
        {tab === 'grid' && <>
          {!stories && !error && <p className="st-hint">Loading…</p>}
          {stories?.length === 0 && <div className="st-archive-empty"><CircleDashed size={46} strokeWidth={1.4} /><strong>No stories here yet</strong><p>Your stories stay here for 7 days after they leave Home. Save the ones you want to keep.</p></div>}
          <div className="st-archive-grid">{stories?.map((story, index) => { const day = dayOf(story); const first = index === 0 || dayOf(stories[index - 1]) !== day; const old = day.slice(0, 4) !== thisMonth().slice(0, 4);
            return <button key={story.id} type="button" aria-label={`Story from ${Number(day.slice(8))} ${monthName(day.slice(0, 7), 'long')}`} onClick={event => open(stories, story, event.currentTarget)}>
              <Small story={story} />{first && <time dateTime={day}><b>{Number(day.slice(8))}</b>{monthName(day.slice(0, 7), 'short')}{old && <small>{day.slice(0, 4)}</small>}</time>}
              {Boolean(story.duration_ms) && <span className="st-archive-time">{length(story)}</span>}</button>; })}</div>
          <div ref={end} />
          {stories && stories.length > 0 && !more && <p className="st-hint">Only you can see these. Each story is deleted 7 days after it leaves Home, so save the ones you want to keep.</p>}
        </>}
        {tab === 'calendar' && <div className="st-month">
          <div className="st-month-head"><button type="button" className="st-icon" aria-label="Previous month" onClick={() => { haptic(); setMonth(shift(month, -1)); }}><ChevronLeft size={24} /></button><h3>{monthName(month, 'long')}</h3><button type="button" className="st-icon" aria-label="Next month" disabled={month >= thisMonth()} onClick={() => { haptic(); setMonth(shift(month, 1)); }}><ChevronRight size={24} /></button></div>
          <div className="st-month-days">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(name => <small key={name}>{name}</small>)}
            {Array.from({ length: blanks }, (_, index) => <span key={`blank-${index}`} />)}
            {Array.from({ length: total }, (_, index) => { const day = index + 1; const items = byDay.get(day); return items ? <button key={day} type="button" aria-label={`${day} ${monthName(month, 'long')}, ${items.length} ${items.length === 1 ? 'story' : 'stories'}`} onClick={event => open(inMonth!, items[0], event.currentTarget)}><Small story={items[0]} /><b>{day}</b></button> : <span key={day}>{day}</span>; })}</div>
          {inMonth?.length === 0 && <p className="st-hint">No stories in this month.</p>}
        </div>}
      </div>
    </div>
    {request && <StoryViewer key={request.key} request={request} tell={tell} onClose={() => setRequest(null)} onAdd={() => {}} />}
  </>, document.body);
}
