import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUp, ChevronLeft, ChevronRight, Plus } from 'lucide-react';

type Story = { id: number; status: 'ready' | 'preparing' | 'failed'; seen: boolean; clients: boolean; unread?: number };
type Person = { id: number; name: string; avatar: string | null; mine: boolean; ring: [string, string] | null; stories: Story[] };
export type StoriesFeed = {
    me: { id: number; name: string; avatar: string | null };
    people: Person[];
    can: { post: boolean };
    settings: { ring_new: [string, string]; ring_clients: [string, string] };
};

const R = 35;
const LENGTH = 2 * Math.PI * R;

/** Coloured while something is new; one quiet grey line once everything is watched, your own stories included. */
function Ring({ person, settings }: { person: Person; settings: StoriesFeed['settings'] }) {
    const failed = person.stories.some(story => story.status === 'failed');
    const fresh = person.stories.some(story => story.status === 'ready' && !story.seen);
    if (!fresh && !failed) {
        if (!person.stories.some(story => story.status === 'ready')) return null;
        return <svg className="story-ring is-watched" viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r={36} /></svg>;
    }
    const [from, to] = person.ring ?? (person.stories.every(story => story.clients) ? settings.ring_clients : settings.ring_new);
    return <svg className="story-ring" viewBox="0 0 76 76" aria-hidden="true">
        <defs><linearGradient id={`story-ring-${person.id}`} x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient></defs>
        <circle cx="38" cy="38" r={36} fill="none" transform="rotate(-90 38 38)" strokeWidth={2.5} stroke={failed ? '#ef4444' : `url(#story-ring-${person.id})`} />
    </svg>;
}

/** Computers have no finger: the bar can be dragged with the mouse, and arrows show where more circles are. */
function useMouseScroll(bar: React.RefObject<HTMLElement | null>, count: number) {
    const [more, setMore] = useState({ left: false, right: false });
    useEffect(() => {
        const el = bar.current;
        if (!el) return;
        const look = () => {
            const left = el.scrollLeft > 4, right = el.scrollLeft < el.scrollWidth - el.clientWidth - 4;
            setMore(old => (old.left === left && old.right === right ? old : { left, right }));
        };
        look();
        const size = new ResizeObserver(look);
        size.observe(el);
        let pointer: number | null = null, x = 0, from = 0, dragged = false;
        const down = (event: PointerEvent) => { dragged = false; if (event.pointerType === 'mouse' && event.button === 0) { pointer = event.pointerId; x = event.clientX; from = el.scrollLeft; } };
        const move = (event: PointerEvent) => {
            if (event.pointerId !== pointer) return;
            if (!dragged && Math.abs(event.clientX - x) < 6) return;
            if (!dragged) { dragged = true; el.setPointerCapture(event.pointerId); el.dataset.dragging = ''; }
            el.scrollLeft = from - (event.clientX - x);
        };
        const up = () => { pointer = null; delete el.dataset.dragging; };
        // Letting go after a drag must not open a story.
        const click = (event: MouseEvent) => { if (dragged) { event.preventDefault(); event.stopPropagation(); dragged = false; } };
        const picture = (event: DragEvent) => event.preventDefault();
        el.addEventListener('scroll', look, { passive: true });
        el.addEventListener('pointerdown', down);
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('click', click, true);
        el.addEventListener('dragstart', picture);
        return () => {
            size.disconnect();
            el.removeEventListener('scroll', look);
            el.removeEventListener('pointerdown', down);
            el.removeEventListener('pointermove', move);
            el.removeEventListener('pointerup', up);
            el.removeEventListener('pointercancel', up);
            el.removeEventListener('click', click, true);
            el.removeEventListener('dragstart', picture);
        };
    }, [bar, count]);
    const go = (side: 1 | -1) => bar.current?.scrollBy({ left: side * bar.current.clientWidth * .75, behavior: 'smooth' });
    return { more, go };
}

/** Further down the page: a small pill with the people whose stories are still unwatched. It leads back up to the circles. */
function NewStories({ wrap, people }: { wrap: React.RefObject<HTMLElement | null>; people: Person[] }) {
    const [away, setAway] = useState(false);
    const [top, setTop] = useState(70);
    const any = people.length > 0;
    useEffect(() => {
        const el = wrap.current;
        if (!el || !any) { setAway(false); return; }
        // The header lies over this page, which leaves room for it at its top.
        const room = parseFloat(getComputedStyle(el.closest('main') ?? el).paddingTop) || 96;
        setTop(room - 26);
        const watch = new IntersectionObserver(([entry]) => setAway(!entry.isIntersecting && entry.boundingClientRect.bottom < room), { rootMargin: `-${Math.round(room - 32)}px 0px 0px` });
        watch.observe(el);
        return () => watch.disconnect();
    }, [wrap, any]);
    if (!any) return null;
    const up = () => {
        window.parent.postMessage({ type: 'viola:haptic' }, window.location.origin);
        window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };
    return createPortal(<button type="button" className="stories-new" data-shown={away || undefined} style={{ top }} tabIndex={away ? 0 : -1} aria-hidden={!away} aria-label={`New stories from ${people.map(person => person.name).join(', ')}. Go up`} onClick={up}>
        <ArrowUp size={18} strokeWidth={2.25} aria-hidden="true" />
        <span>{people.slice(0, 3).map(person => <i key={person.id}>{person.avatar ? <img src={person.avatar} alt="" decoding="async" /> : person.name.slice(0, 1).toUpperCase()}</i>)}</span>
    </button>, document.body);
}

export default function StoriesBar({ initial }: { initial: StoriesFeed | null }) {
    const [feed, setFeed] = useState(initial);
    const [progress, setProgress] = useState<number | null>(null);
    const bar = useRef<HTMLElement>(null);
    const wrap = useRef<HTMLDivElement>(null);
    const { more, go } = useMouseScroll(bar, feed ? feed.people.length + 1 : 0);
    useEffect(() => setFeed(initial), [initial]);

    const refresh = useCallback(async () => {
        try {
            const response = await fetch('/clients-calendar/workspace/stories', { headers: { Accept: 'application/json' } });
            if (response.ok) setFeed((await response.json()).stories);
        } catch { /* The next refresh tries again. */ }
    }, []);

    const preparing = feed?.people.some(person => person.stories.some(story => story.status === 'preparing')) ?? false;
    // Home's own refresh (every minute and on return) brings new stories, so this adds no regular requests.
    useEffect(() => {
        if (!preparing) return;
        const timer = window.setInterval(() => { if (!document.hidden && document.documentElement.dataset.workspaceActive !== 'false') void refresh(); }, 6000);
        return () => window.clearInterval(timer);
    }, [preparing, refresh]);

    useEffect(() => {
        const receive = (event: MessageEvent) => {
            if (event.origin !== window.location.origin || event.source !== window.parent) return;
            if (event.data?.type === 'viola:stories-changed') void refresh();
            if (event.data?.type === 'viola:story-progress') setProgress(event.data.value);
            if (event.data?.type === 'viola:story-seen') {
                const seen = new Set<number>(event.data.ids);
                setFeed(current => current && { ...current, people: current.people.map(person => ({ ...person, stories: person.stories.map(story => (seen.has(story.id) ? { ...story, seen: true } : story)) })) });
            }
        };
        window.addEventListener('message', receive);
        return () => window.removeEventListener('message', receive);
    }, [refresh]);

    // The shell fetches what the circles will open with, so a story is there at once.
    useEffect(() => {
        if (!feed?.people.length || window.parent === window) return;
        const timer = window.setTimeout(() => window.parent.postMessage({ type: 'viola:story-feed', feed }, window.location.origin), 1200);
        return () => window.clearTimeout(timer);
    }, [feed]);

    const unreadTotal = feed?.people.find(person => person.mine)?.stories.reduce((sum, story) => sum + (story.unread ?? 0), 0) ?? 0;
    useEffect(() => {
        const key = 'viola.story-unread';
        const before = Number(localStorage.getItem(key) ?? 0);
        // Felt once when a comment arrives, not on every visit.
        if (unreadTotal > before) window.parent.postMessage({ type: 'viola:haptic', kind: 'success' }, window.location.origin);
        if (unreadTotal !== before) localStorage.setItem(key, String(unreadTotal));
    }, [unreadTotal]);

    if (!feed) return null;
    const mine = feed.people.find(person => person.mine);
    const others = feed.people.filter(person => !person.mine);
    if (!feed.can.post && !feed.people.length) return null;

    const send = (type: string, person?: Person, target?: HTMLElement) => {
        const box = target?.querySelector('.story-face')?.getBoundingClientRect();
        window.parent.postMessage({ type, feed, person: person?.id, box: box && { x: box.x, y: box.y, width: box.width, height: box.height } }, window.location.origin);
    };
    const face = (name: string, avatar: string | null) => <span className="story-face">{avatar ? <img src={avatar} alt="" loading="lazy" decoding="async" /> : name.slice(0, 1).toUpperCase()}</span>;
    const unread = unreadTotal;

    return <div ref={wrap} className="stories-wrap">
    <NewStories wrap={wrap} people={others.filter(person => person.stories.some(story => story.status === 'ready' && !story.seen))} />
    {more.left && <button type="button" className="stories-arrow is-left" aria-label="Earlier stories" onClick={() => go(-1)}><ChevronLeft size={20} aria-hidden="true" /></button>}
    {more.right && <button type="button" className="stories-arrow is-right" aria-label="More stories" onClick={() => go(1)}><ChevronRight size={20} aria-hidden="true" /></button>}
    <section ref={bar} className="stories-bar" aria-label="Stories">
        {(feed.can.post || mine) && <div className="story-item">
            <button type="button" className="story-open" aria-label={mine ? 'Watch your story' : 'Add a story'} onClick={event => (mine ? send('viola:story-open', mine, event.currentTarget) : send('viola:story-add'))}>
                <span className="story-circle">
                    {progress !== null
                        ? <svg className="story-ring" viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r={R} fill="none" stroke="#3f3f46" strokeWidth="3" /><circle cx="38" cy="38" r={R} fill="none" stroke={feed.settings.ring_new[0]} strokeWidth="3" transform="rotate(-90 38 38)" strokeDasharray={`${Math.max(.03, progress) * LENGTH} ${LENGTH}`} /></svg>
                        : mine ? <Ring person={mine} settings={feed.settings} /> : null}
                    {face(feed.me.name, feed.me.avatar)}
                    {unread > 0 && <span className="story-unread" aria-label={`${unread} new replies`}>{unread}</span>}
                </span>
                <span className="story-name">{progress !== null ? 'Posting…' : preparing && mine?.stories.some(story => story.status === 'preparing') ? 'Preparing…' : 'Your story'}</span>
            </button>
            {feed.can.post && progress === null && <button type="button" className="story-add" aria-label="Add a story" title="Add a story" onClick={() => send('viola:story-add')}><Plus size={14} strokeWidth={3} aria-hidden="true" /></button>}
        </div>}
        {others.map(person => {
            const fresh = person.stories.filter(story => !story.seen).length;
            return <div className="story-item" key={person.id}>
                <button type="button" className="story-open" aria-label={`${person.name}: ${person.stories.length} ${person.stories.length === 1 ? 'story' : 'stories'}${fresh ? `, ${fresh} new` : ', seen'}`} onClick={event => send('viola:story-open', person, event.currentTarget)}>
                    <span className="story-circle"><Ring person={person} settings={feed.settings} />{face(person.name, person.avatar)}</span>
                    <span className="story-name" dir="auto">{person.name.split(' ')[0]}</span>
                </button>
            </div>;
        })}
    </section></div>;
}
