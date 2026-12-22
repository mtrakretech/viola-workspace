import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';

type Story = { id: number; status: 'ready' | 'preparing' | 'failed'; seen: boolean; clients: boolean; unread?: number };
type Person = { id: number; name: string; avatar: string | null; mine: boolean; ring: [string, string] | null; stories: Story[] };
export type StoriesFeed = {
    me: { id: number; name: string; avatar: string | null };
    people: Person[];
    can: { post: boolean };
    settings: { ring_new: [string, string]; ring_seen: string; ring_clients: [string, string] };
};

const R = 35;
const LENGTH = 2 * Math.PI * R;

/** One piece per story: bright when new, grey when seen. It draws itself once and then stays still. */
function Ring({ person, settings }: { person: Person; settings: StoriesFeed['settings'] }) {
    const count = person.stories.length;
    const gap = count > 1 ? Math.min(6, LENGTH / count / 3) : 0;
    const piece = LENGTH / count - gap;
    const gradient = (name: string, colors: [string, string]) => <linearGradient id={`story-${name}-${person.id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={colors[0]} /><stop offset="1" stopColor={colors[1]} /></linearGradient>;
    return <svg className="story-ring" viewBox="0 0 76 76" aria-hidden="true">
        <defs>{gradient('new', person.ring ?? settings.ring_new)}{gradient('clients', person.ring ?? settings.ring_clients)}</defs>
        <g transform="rotate(-90 38 38)">{person.stories.map((story, index) => {
            const fresh = person.mine ? story.status === 'ready' : !story.seen;
            return <circle key={story.id} cx="38" cy="38" r={R} fill="none" strokeWidth={fresh ? 3 : 2} strokeLinecap={count > 1 ? 'round' : 'butt'}
                stroke={story.status === 'failed' ? '#ef4444' : fresh ? `url(#story-${story.clients ? 'clients' : 'new'}-${person.id})` : settings.ring_seen}
                strokeDasharray={`${piece} ${LENGTH - piece}`} strokeDashoffset={-index * (piece + gap)} />;
        })}</g>
    </svg>;
}

export default function StoriesBar({ initial }: { initial: StoriesFeed | null }) {
    const [feed, setFeed] = useState(initial);
    const [progress, setProgress] = useState<number | null>(null);
    const bar = useRef<HTMLElement>(null);
    useEffect(() => setFeed(initial), [initial]);
    const on = feed !== null;

    const refresh = useCallback(async () => {
        try {
            const response = await fetch('/clients-calendar/workspace/stories', { headers: { Accept: 'application/json' } });
            if (response.ok) setFeed((await response.json()).stories);
        } catch { /* The next refresh tries again. */ }
    }, []);

    const preparing = feed?.people.some(person => person.stories.some(story => story.status === 'preparing')) ?? false;
    useEffect(() => {
        if (!on) return;
        const visible = () => !document.hidden && document.documentElement.dataset.workspaceActive !== 'false';
        const timer = window.setInterval(() => { if (visible()) void refresh(); }, preparing ? 6000 : 60000);
        const resume = () => { if (visible()) void refresh(); };
        window.addEventListener('workspace:resume', resume);
        document.addEventListener('visibilitychange', resume);
        return () => { window.clearInterval(timer); window.removeEventListener('workspace:resume', resume); document.removeEventListener('visibilitychange', resume); };
    }, [on, preparing, refresh]);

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

    if (!feed) return null;
    const mine = feed.people.find(person => person.mine);
    const others = feed.people.filter(person => !person.mine);
    if (!feed.can.post && !feed.people.length) return null;

    const send = (type: string, person?: Person, target?: HTMLElement) => {
        const box = target?.querySelector('.story-face')?.getBoundingClientRect();
        window.parent.postMessage({ type, feed, person: person?.id, box: box && { x: box.x, y: box.y, width: box.width, height: box.height } }, window.location.origin);
    };
    const face = (name: string, avatar: string | null) => <span className="story-face">{avatar ? <img src={avatar} alt="" loading="lazy" decoding="async" /> : name.slice(0, 1).toUpperCase()}</span>;
    const unread = mine?.stories.reduce((sum, story) => sum + (story.unread ?? 0), 0) ?? 0;

    return <section ref={bar} className="stories-bar" aria-label="Stories">
        {(feed.can.post || mine) && <div className="story-item">
            <button type="button" className="story-open" aria-label={mine ? 'Watch your story' : 'Add a story'} onClick={event => (mine ? send('viola:story-open', mine, event.currentTarget) : send('viola:story-add'))}>
                <span className="story-circle">
                    {progress !== null
                        ? <svg className="story-ring" viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r={R} fill="none" stroke="#3f3f46" strokeWidth="3" /><circle cx="38" cy="38" r={R} fill="none" stroke={feed.settings.ring_new[0]} strokeWidth="3" transform="rotate(-90 38 38)" strokeDasharray={`${Math.max(.03, progress) * LENGTH} ${LENGTH}`} /></svg>
                        : mine ? <Ring person={mine} settings={feed.settings} /> : <span className="story-empty-ring" />}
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
    </section>;
}
