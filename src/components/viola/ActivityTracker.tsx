import { ToolBackButton } from '../common/ToolHeader';
import { useWorkspaceDialog } from '../../lib/useWorkspaceDialog';
import { useEffect, useRef, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import { formatWorkTimer } from './workTimer';
import './activity-tracker.css';

type Period = 'day' | 'week' | 'month';
type Member = { id: number; name: string; avatar: string | null; role: string; daySeconds: number; weekSeconds: number; monthSeconds: number; online: boolean; lastActiveAt: string | null };
type Snapshot = { today: string; weekStart: string; monthStart: string; refreshedAt: string; items: Member[] };

const labels: Record<Period, string> = { day: 'Today', week: 'This week', month: 'This month' };
const valueFor = (member: Member, period: Period) => period === 'day' ? member.daySeconds : period === 'week' ? member.weekSeconds : member.monthSeconds;

export function ActivityTracker({ onClose, page = false, team = false }: { onClose: () => void; page?: boolean; team?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useWorkspaceDialog(dialog, !page);
  const [period, setPeriod] = useState<Period>('day');
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);

  useEffect(() => {
    let mounted = true;
    let pending = false;
    const refresh = async () => {
      if (pending || document.visibilityState !== 'visible') return;
      pending = true;
      if (mounted) { setRefreshing(true); setError(''); }
      try {
        const data = await workspaceRequest('activity/tracker') as Snapshot;
        if (!data || !Array.isArray(data.items) || !data.items.every((member: Member) => Number.isFinite(member.daySeconds) && Number.isFinite(member.weekSeconds) && Number.isFinite(member.monthSeconds) && typeof member.name === 'string')) throw new Error('The activity response was not valid.');
        if (mounted) { setSnapshot(data); setError(''); }
      } catch (cause) { if (mounted) setError(cause instanceof Error ? cause.message : 'Could not load activity.'); }
      finally { pending = false; if (mounted) { setLoading(false); setRefreshing(false); } }
    };
    void refresh();
    const interval = window.setInterval(() => { if (!document.hidden) void refresh(); }, 5 * 60_000);
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { mounted = false; window.clearInterval(interval); document.removeEventListener('visibilitychange', onVisible); };
  }, [retry]);

  const dateLabel = period === 'day' ? snapshot?.today : period === 'week' ? snapshot?.weekStart : snapshot?.monthStart;
  const members = snapshot?.items ?? [];
  const [search, setSearch] = useState('');
  const visibleMembers = members.filter(member => member.name.toLowerCase().includes(search.toLowerCase()));
  const max = Math.max(8 * 3600, ...members.map(member => valueFor(member, period)));

  const content = <>
    <header className="activity-tracker-head">
<ToolBackButton label="Back from Screen Time" onClick={onClose} />
      <div className="activity-tracker-heading"><h2 id="activity-tracker-title">Screen Time</h2><p>{team ? 'Team active time in Viola Workspace' : 'Your active time in Viola Workspace'}</p></div>
    </header>
    <div className="activity-tracker-toolbar">
      <div className="activity-tracker-tabs" role="tablist" aria-label="Activity period">
        {(['day', 'week', 'month'] as const).map(value => <button key={value} type="button" role="tab" aria-selected={period === value} className={period === value ? 'is-active' : ''} onClick={() => setPeriod(value)}>{labels[value]}</button>)}
      </div>
      {team && <input type="search" aria-label="Search activity by name" placeholder="Search name…" value={search} onChange={event => setSearch(event.target.value)} />}
      <span className="activity-tracker-updated">{refreshing ? 'Refreshing…' : snapshot?.refreshedAt ? `Updated ${new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',timeZone:'Asia/Baghdad'}).format(new Date(snapshot.refreshedAt))}` : 'Updates every 5 min'}</span>
    </div>
    {error && <div className="activity-tracker-error" role="alert"><p>{error}</p><button type="button" onClick={() => setRetry(value => value + 1)}><RefreshCw size={15} /> Retry</button></div>}
    {loading && !snapshot ? <p className="activity-tracker-message" role="status">Loading screen time…</p> : !snapshot ? null : members.length ? <div className="activity-tracker-list" aria-live="polite">
      {visibleMembers.map(member => {
        const seconds = valueFor(member, period);
        return <article className="activity-tracker-member" key={member.id}>
          <div className="activity-tracker-avatar">{member.avatar ? <img src={member.avatar} alt="" loading="lazy" /> : <span>{member.name.trim().slice(0,1).toUpperCase() || '?'}</span>}</div>
          <div className="activity-tracker-member-copy"><div className="activity-tracker-member-title"><strong>{member.name}</strong><span>{member.role}</span></div><div className="activity-tracker-meter" aria-hidden="true"><span style={{ width: `${Math.min(100, seconds / max * 100)}%` }} /></div></div>
          <div className="activity-tracker-time"><strong>{formatWorkTimer(seconds)}</strong><span className={member.online ? 'is-online' : ''}><i />{member.online ? 'Active now' : seconds ? 'Recorded' : 'No activity'}</span></div>
        </article>;
      })}
    </div> : <div className="activity-tracker-message">No active workspace members were found.</div>}
    <footer className="activity-tracker-foot"><span>Times use Asia/Baghdad and exclude idle or hidden periods.</span>{dateLabel && <span>{period === 'day' ? dateLabel : `Since ${dateLabel}`}</span>}</footer>
  </>;
  return page
    ? <section className="activity-tracker workspace-focused-page" aria-labelledby="activity-tracker-title">{content}</section>
    : <dialog ref={dialog} className="activity-tracker workspace-centered-panel glass-surface composer-glass" aria-labelledby="activity-tracker-title" onCancel={event => { event.preventDefault(); onClose(); }}>{content}</dialog>;
}
