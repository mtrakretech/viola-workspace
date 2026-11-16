import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import { formatWorkTimer } from './workTimer';

type Member = { id: number | string; name: string; avatar: string | null; seconds: number | null; estimated: boolean };
export function TeamWorkTime({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<Member[]>([]);
  const [date, setDate] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, retry] = useState(0);
  useEffect(() => { dialog.current?.showModal(); return () => dialog.current?.close(); }, []);
  useEffect(() => {
    let active = true;
    let pending = false;
    setLoading(true); setError('');
    const refresh = async () => {
      if (pending) return;
      pending = true;
      try {
        const data = await workspaceRequest('attendance/team-today');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date) || !Array.isArray(data.items) || data.items.some((item: Member) => (item.seconds !== null && (!Number.isFinite(item.seconds) || item.seconds < 0)) || typeof item.name !== 'string')) throw new Error('Invalid attendance response.');
        if (active) { setItems(data.items); setDate(data.date); setError(''); }
      } catch (error) { if (active) setError(error instanceof Error ? error.message : 'Attendance unavailable.'); }
      finally { pending = false; if (active) setLoading(false); }
    };
    void refresh();
    const interval = window.setInterval(() => { if (!document.hidden) void refresh(); }, 60000);
    return () => { active = false; window.clearInterval(interval); };
  }, [attempt]);
  return <dialog ref={dialog} className="team-work-time" aria-labelledby="team-work-time-title" onClose={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <header><div><h2 id="team-work-time-title">Team work time</h2><p>Today{date && ` · ${date}`} · Asia/Baghdad</p></div><button type="button" onClick={onClose} aria-label="Close work time"><X size={18} /></button></header>
    <p className="team-work-time-info">Refreshes every minute · Device sync may lag · Open shifts are estimates</p>
    {loading ? <p role="status">Loading work time…</p> : error ? <div role="alert"><p>{error}</p><button type="button" onClick={() => retry(value => value + 1)}>Retry</button></div> : <table><thead><tr><th scope="col"><span className="sr-only">Photo</span></th><th scope="col">Name</th><th scope="col">Time</th></tr></thead><tbody>{items.map(member => <tr key={member.id}><td>{member.avatar ? <img src={member.avatar} alt="" /> : <span className="team-time-avatar">{member.name.slice(0,1)}</span>}</td><th scope="row">{member.name}</th><td>{member.seconds === null ? 'No record' : formatWorkTimer(member.seconds)}{member.estimated && <small>Estimated</small>}</td></tr>)}</tbody></table>}
    {!loading && !error && !items.length && <p>No employees found in the attendance service.</p>}
  </dialog>;
}
