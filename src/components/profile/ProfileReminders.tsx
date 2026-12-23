import { useCallback, useEffect, useState } from 'react';
import { AlarmClock, BellRing, Check, Clock, Hourglass, Trash2 } from 'lucide-react';
import { haptic } from '../../lib/navigationHaptics';
import { onLive } from '../../lib/live';
import { workspaceRequest } from '../../lib/workspace-request';
import './profile-reminders.css';

type Person = { id: number; name: string; avatar: string | null };
type Status = 'upcoming' | 'waiting' | 'done' | 'removed' | 'sent';
type Reminder = { key: string; finish: number | null; status: Status; title: string; logo: string | null; note: string; remind_at: string; set_at: string | null; closed_at: string | null; for: Person | null; set_by: Person | null; closed_by: Person | null };
type Data = { user: number; reminders: Reminder[]; team: { id: number; name: string }[] };

const STATUS: Record<Status, [string, typeof Check]> = { upcoming: ['Upcoming', Clock], waiting: ['Not done yet', Hourglass], done: ['Done', Check], removed: ['Removed', Trash2], sent: ['Sent', BellRing] };
const FILTERS = [['all', 'All'], ['open', 'Open'], ['done', 'Done'], ['removed', 'Removed']] as const;
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Baghdad', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
/** How long after its time it was finished. */
function late(from: string, to: string) {
  const minutes = Math.round((Date.parse(to) - Date.parse(from)) / 60000);
  if (minutes < 5) return 'on time';
  if (minutes < 60) return `${minutes} min late`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${hours} ${hours === 1 ? 'hour' : 'hours'} late` : `${Math.round(hours / 24)} days late`;
}
const PAGE = 30;

export function ProfileReminders() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [person, setPerson] = useState(0);
  const [side, setSide] = useState<'for' | 'by'>('for');
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const [shown, setShown] = useState(PAGE);
  const [asking, setAsking] = useState(0);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');
  const load = useCallback(() => workspaceRequest(`reminders${person ? `?user=${person}` : ''}`).then(result => { setData(result); setError(''); }).catch(() => setError('Your reminders could not be loaded. Try again in a moment.')), [person]);
  useEffect(() => { void load(); return onLive(['tasks'], () => void load()); }, [load]);
  const finish = async (id: number) => {
    setSaving(true); setProblem('');
    try { await workspaceRequest(`reminders/${id}/done`, {}); haptic('success'); setAsking(0); await load(); } catch (reason) { setProblem(reason instanceof Error ? reason.message : 'Please try again.'); } finally { setSaving(false); }
  };
  useEffect(() => setShown(PAGE), [person, side, filter]);
  if (!data) return <p className="pr-empty" role="status">{error || 'Loading…'}</p>;

  const mine = data.reminders.filter(item => item.for?.id === data.user);
  const set = data.reminders.filter(item => item.set_by?.id === data.user && item.for?.id !== data.user);
  const list = (side === 'for' ? mine : set).filter(item => filter === 'all' || (filter === 'open' ? item.status === 'upcoming' || item.status === 'waiting' : filter === 'done' ? item.status === 'done' || item.status === 'sent' : item.status === 'removed'));
  const name = (who: Person | null) => who ? who.id === data.user && !person ? 'You' : who.name : 'Someone who left';
  const counts = { open: mine.filter(item => item.status === 'upcoming').length, waiting: mine.filter(item => item.status === 'waiting').length, done: mine.filter(item => item.status === 'done').length };
  return <div className="pr">
    {data.team.length > 0 && <label className="pr-person">Reminders of<select value={data.user} onChange={event => setPerson(Number(event.target.value))}>{data.team.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
    <dl className="pr-counts"><div><dt>Upcoming</dt><dd>{counts.open}</dd></div><div><dt>Not done yet</dt><dd className={counts.waiting ? 'is-late' : ''}>{counts.waiting}</dd></div><div><dt>Done</dt><dd>{counts.done}</dd></div></dl>
    <div className="pr-tabs" role="group" aria-label="Whose reminders"><button type="button" aria-pressed={side === 'for'} onClick={() => setSide('for')}>{person ? 'For them' : 'For me'} <b>{mine.length}</b></button><button type="button" aria-pressed={side === 'by'} onClick={() => setSide('by')}>Set for others <b>{set.length}</b></button></div>
    <div className="pr-filters" role="group" aria-label="Status">{FILTERS.map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}</div>
    {error && <p className="pr-empty" role="alert">{error}</p>}
    {list.length ? <ul>{list.slice(0, shown).map(item => { const [label, Icon] = STATUS[item.status]; return <li key={item.key}>
      <span className="pr-logo">{item.logo ? <img src={item.logo} alt="" loading="lazy" /> : <AlarmClock size={20} />}</span>
      <div className="pr-text"><header><strong dir="auto">{item.title}</strong><em className={`is-${item.status}`}><Icon size={13} />{label}</em></header>
        {item.note && <p dir="auto">{item.note}</p>}
        <dl><div><dt>Time</dt><dd>{when(item.remind_at)}</dd></div>
          {side === 'by' && <div><dt>For</dt><dd dir="auto">{name(item.for)}</dd></div>}
          <div><dt>Set by</dt><dd><bdi>{name(item.set_by)}</bdi>{item.set_at && ` · ${when(item.set_at)}`}</dd></div>
          {item.closed_at && item.status !== 'sent' && <div><dt>{item.status === 'done' ? 'Marked done' : 'Removed'}</dt><dd><bdi>{name(item.closed_by)}</bdi> · {when(item.closed_at)}{item.status === 'done' && ` · ${late(item.remind_at, item.closed_at)}`}</dd></div>}</dl>
        {item.finish !== null && (asking === item.finish ? <div className="pr-sure" role="group" aria-label="Confirm"><span>Is it finished?</span><button type="button" disabled={saving} onClick={() => setAsking(0)}>Not yet</button><button type="button" className="is-yes" disabled={saving} onClick={() => void finish(item.finish!)}>{saving ? 'Saving…' : 'Yes, done'}</button>{problem && <p role="alert">{problem}</p>}</div>
          : <button type="button" className="pr-done" onClick={() => { haptic(); setProblem(''); setAsking(item.finish!); }}><Check size={16} />Done</button>)}</div></li>; })}</ul>
      : <p className="pr-empty">{filter === 'all' ? 'No reminders here yet.' : 'No reminders with this status.'}</p>}
    {list.length > shown && <button type="button" className="pr-more" onClick={() => setShown(shown + PAGE)}>Show more</button>}
  </div>;
}
