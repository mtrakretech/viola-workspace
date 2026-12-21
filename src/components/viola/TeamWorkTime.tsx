import { GlassButton } from '../ui/glass-button';

import { useWorkspaceDialog } from '../../lib/useWorkspaceDialog';
import { useEffect, useRef, useState } from 'react';
import { cachedAttendance, loadAttendance, prefetchAttendance, managePath, baghdadToday } from './attendanceCache';
import { elapsedWorkSeconds, formatWorkTimer } from './workTimer';

import { BackIcon } from '../common/BackIcon';
type Member = { id: number | string; name: string; avatar: string | null; seconds: number | null; estimated: boolean; onLeave?: boolean; arrival?: string | null; departure?: string | null };

const punchClock = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Baghdad',
});

const precisePunchClock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Baghdad' });

function punchLabel(timestamp?: string | null) {
  const date = timestamp ? new Date(timestamp + '+03:00') : null;
  return date && Number.isFinite(date.getTime()) ? (date.getUTCSeconds() ? precisePunchClock : punchClock).format(date) : '';
}
export function TeamWorkTime({ onClose, onManage }: { onClose: () => void; onManage: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useWorkspaceDialog(dialog, true);
  const cached = cachedAttendance<{ date: string; items: Member[] }>('attendance/team-today');
  const [items, setItems] = useState<Member[]>(cached?.items ?? []);
  const [date, setDate] = useState(cached?.date ?? '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!cached);
  const [receivedAt, setReceivedAt] = useState(Date.now());
  const [now, setNow] = useState(Date.now());
  const [attempt, retry] = useState(0);
  useEffect(() => { dialog.current?.showModal(); return () => dialog.current?.close(); }, []);
  useEffect(() => {
    let active = true;
    let pending = false;
    if (!cachedAttendance('attendance/team-today')) setLoading(true);
    setError('');
    prefetchAttendance(managePath(baghdadToday())); // Manage opens without waiting.
    const refresh = async () => {
      if (pending) return;
      pending = true;
      try {
        const data = await loadAttendance('attendance/team-today');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date) || !Array.isArray(data.items) || data.items.some((item: Member) => (item.seconds !== null && (!Number.isFinite(item.seconds) || item.seconds < 0)) || typeof item.name !== 'string')) throw new Error('Invalid attendance response.');
        if (active) { setItems(data.items); setDate(data.date); setReceivedAt(Date.now()); setError(''); }
      } catch (error) { if (active) setError(error instanceof Error ? error.message : 'Attendance unavailable.'); }
      finally { pending = false; if (active) setLoading(false); }
    };
    void refresh();
    const interval = window.setInterval(() => { if (!document.hidden) void refresh(); }, 60000);
    return () => { active = false; window.clearInterval(interval); };
  }, [attempt]);
  useEffect(() => {
    if (!items.some(member => member.estimated)) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [items]);
  return <dialog ref={dialog} className="team-work-time workspace-centered-panel glass-surface" aria-label="Team work time" onCancel={event => { event.preventDefault(); onClose(); }} tabIndex={-1} onClick={event => {
    if (event.target !== event.currentTarget) return;
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
    if (event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom) onClose();
  }}>
    <header className="workspace-editor-heading"><GlassButton size="icon" aria-label="Close team work time" onClick={onClose}><BackIcon size={20} /></GlassButton><h2 className="flex-1">Team work time</h2><GlassButton size="sm" className="team-work-time-manage" onClick={onManage}>Manage</GlassButton></header>
    {loading ? <p role="status">Loading work time…</p> : error ? <div role="alert"><p>{error}</p><button type="button" onClick={() => retry(value => value + 1)}>Retry</button></div> : <table>
      <thead><tr><th scope="col">Name</th><th scope="col" className="team-time-arrival">Arrival</th><th scope="col">Total</th><th scope="col" className="team-time-departure">Departure</th></tr></thead>
      <tbody>{items.map(member => {
        const seconds = member.seconds === null ? null : elapsedWorkSeconds(member.seconds, member.estimated, receivedAt, now) ?? member.seconds;
        return <tr key={member.id}>
          <th scope="row">
            <span className="team-time-member">
              {member.avatar ? <img src={member.avatar} alt="" /> : <span className="team-time-avatar" aria-hidden="true">{member.name.slice(0, 1)}</span>}
              <span title={member.name}>{member.name}</span>
              {member.onLeave && (member.arrival || seconds !== null || member.departure) && <span className="team-time-leave" lang="ckb" dir="rtl">پشوو</span>}
            </span>
          </th>
          {!member.arrival && seconds === null && !member.departure ? (
            <td colSpan={3}>
              {member.onLeave ? <span className="team-time-leave" lang="ckb" dir="rtl">پشوو</span>
                : <small lang="ckb" dir="rtl" className="team-time-empty">هیچ کاتی کار تۆمار نەکراوە</small>}
            </td>
          ) : <>
            <td className="team-time-arrival">{punchLabel(member.arrival)}</td>
            <td>{seconds === null ? null : formatWorkTimer(seconds)}</td>
            <td className="team-time-departure">{punchLabel(member.departure)}</td>
          </>}
        </tr>;
      })}</tbody>
    </table>}
    {!loading && !error && !items.length && <p>No employees found in the attendance service.</p>}
  </dialog>;
}
