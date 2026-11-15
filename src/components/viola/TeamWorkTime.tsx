import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import { formatWorkTimer } from './workTimer';

type Member = { id: number; name: string; avatar: string | null; seconds: number; estimated: boolean };
export function TeamWorkTime({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<Member[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, retry] = useState(0);
  useEffect(() => { dialog.current?.showModal(); return () => dialog.current?.close(); }, []);
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    workspaceRequest('attendance/team-today').then(data => {
      if (!Array.isArray(data.items) || data.items.some((item: Member) => !Number.isFinite(item.seconds) || item.seconds < 0 || typeof item.name !== 'string')) throw new Error('Invalid attendance response.');
      if (active) setItems(data.items);
    }).catch(error => { if (active) setError(error instanceof Error ? error.message : 'Attendance unavailable.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);
  return <dialog ref={dialog} className="team-work-time" aria-labelledby="team-work-time-title" onClose={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <header><div><h2 id="team-work-time-title">Team work time</h2><p>Today · Asia/Baghdad · Recorded totals</p></div><button type="button" onClick={onClose} aria-label="Close work time"><X size={18} /></button></header>
    {loading ? <p role="status">Loading work time…</p> : error ? <div role="alert"><p>{error}</p><button type="button" onClick={() => retry(value => value + 1)}>Retry</button></div> : <table><thead><tr><th scope="col"><span className="sr-only">Photo</span></th><th scope="col">Name</th><th scope="col">Time</th></tr></thead><tbody>{items.map(member => <tr key={member.id}><td>{member.avatar ? <img src={member.avatar} alt="" /> : <span className="team-time-avatar">{member.name.slice(0,1)}</span>}</td><th scope="row">{member.name}</th><td>{formatWorkTimer(member.seconds)}{member.estimated && <small>Estimated</small>}</td></tr>)}</tbody></table>}
    {!loading && !error && !items.length && <p>No linked attendance records available today.</p>}
  </dialog>;
}
