import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft } from 'lucide-react';
import { GlassButton } from '../ui/glass-button';
import { workspaceRequest } from '../../lib/workspace-request';
import './attendance-manage.css';

type Entry = { id: number; employee_id: string; kind: string; start: string; end: string; reason: string; check_in: string; check_out: string; cancelled_at?: string };
type Snapshot = { sandbox?: boolean;
  employees: { employee_id: string; name: string }[];
  records: { employee_id: string; arrival: string | null; departure: string | null; seconds: number; status: string }[];
  corrections: Entry[];
  statuses: { id: number; employee_id: string; type: string; minutes: number }[];
  sync?: { state: string; last_success?: string; queued?: boolean };
};
const correctionTypes = { full: 'Complete day', hours: 'Set daily hours', times: 'Correct arrival and departure', arrival: 'Correct arrival only', departure: 'Correct departure only', ignore: 'Ignore scan', schedule: 'Employee start-time rule', intervals: 'Manual work intervals' };
const statusTypes = ['Paid leave', 'Unpaid leave', 'Sick leave', 'Public holiday', 'Business trip', 'Remote work', 'Absence', 'Overtime', 'Scan overtime approval'];
const dateToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const clock = (value?: string | null) => value?.slice(11) || '—';
const field = 'attendance-manage-field';
const label = 'attendance-manage-label';

export function AttendanceManage({ back, superAdmin }: { back: () => void; superAdmin: boolean }) {
  const [tab, setTab] = useState('Attendance');
  const [date, setDate] = useState(dateToday);
  const [employee, setEmployee] = useState('');
  const [kind, setKind] = useState<keyof typeof correctionTypes>('times');
  const [editing, setEditing] = useState<Entry>();
  const [cancelling, setCancelling] = useState<Entry>();
  const [data, setData] = useState<Snapshot>();
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setData(undefined);
    workspaceRequest('attendance/manage?' + new URLSearchParams({ date }))
      .then(result => { if (active) { setData(result); setError(''); } })
      .catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [date, revision]);

  const names = new Map(data?.employees.map(person => [person.employee_id, person.name]));
  const selected = (id: string) => !employee || id === employee;
  const person = <label className={label}>Employee<select className={field} name="employee_id" defaultValue={employee} required><option value="">Choose employee</option>{data?.employees.map(p => <option key={p.employee_id} value={p.employee_id}>{p.name}</option>)}</select></label>;

  async function save(operation: string, payload: object) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await workspaceRequest('attendance/manage/' + operation, payload);
      setEditing(undefined);
      setCancelling(undefined);
      setMessage(operation === 'sync' ? 'Device sync queued.' : operation === 'import' ? `Imported ${result.added} scans.` : 'Saved.');
      setRevision(value => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete the action.');
    } finally {
      setBusy(false);
    }
  }

  function submitCorrection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (cancelling) { void save('correction', { action: 'cancel', id: cancelling.id, reason: values.reason }); return; }
    if (editing) {
      const { reason, check_in, check_out } = values;
      void save('correction', { action: 'edit-times', id: editing.id, reason, ...(check_in && { check_in }), ...(check_out && { check_out }) });
      return;
    }
    const singleDate = ['arrival', 'departure', 'intervals'].includes(kind);
    const { hours, interval_start, interval_end, ...fields } = values;
    const intervals = kind === 'intervals' ? String(interval_start).split(',').map((start, i) => ({ start: start.trim(), end: String(interval_end).split(',')[i]?.trim() || '' })) : undefined;
    void save('correction', { ...fields, kind, end: singleDate ? values.start : values.end, friday: values.friday === 'on', minutes: Math.round(Number(hours) * 60), intervals });
  }

  return <div className="workspace-attendance-manage"><section className="attendance-manage-content" aria-labelledby="attendance-manage-title">
    <header className="attendance-manage-header"><GlassButton size="icon" aria-label="Back to Work Timer" onClick={back}><ArrowLeft size={20} /></GlassButton><h1 id="attendance-manage-title">Manage attendance</h1></header>
    <nav aria-label="Attendance sections" className="attendance-manage-nav">
      {['Attendance', 'Corrections', 'Leave & overtime', ...(superAdmin ? ['Import & sync'] : [])].map(name => <GlassButton key={name} aria-pressed={tab === name} onClick={() => { setTab(name); setEditing(undefined); setCancelling(undefined); }}>{name}</GlassButton>)}
    </nav>
    <div className="glass-surface attendance-manage-card attendance-manage-filters">
      <label className={label}>Date<input className={field} type="date" value={date} onChange={e => { if (e.target.value) { setDate(e.target.value); setEditing(undefined); setCancelling(undefined); } }} /></label>
      <label className={label}>Filter by employee<select className={field} value={employee} onChange={e => setEmployee(e.target.value)}><option value="">Everyone</option>{data?.employees.map(p => <option key={p.employee_id} value={p.employee_id}>{p.name}</option>)}</select></label>
    </div>
    {data?.sandbox && <p role="status" className="attendance-manage-feedback">Local sandbox: fictional employees, session-only form history. Entries do not recalculate attendance. Editing, cancellation, import and device sync are disabled. No live attendance is changed.</p>}
    {error && <p role="alert" className="attendance-manage-feedback attendance-manage-error">{error} <GlassButton onClick={() => setRevision(value => value + 1)}>Refresh</GlassButton></p>}
    {message && <p role="status" className="attendance-manage-feedback">{message}</p>}
    {!data && !error && <p role="status" className="attendance-manage-feedback">Loading attendance…</p>}
    {data && <section className="glass-surface attendance-manage-card attendance-manage-panel">
      <h2>{tab}</h2>
      {tab === 'Attendance' && <div className="attendance-manage-records" tabIndex={0} aria-label="Daily attendance records" role="region"><table className="attendance-manage-table"><thead><tr>{['Employee', 'Arrival', 'Departure', 'Total', 'Status'].map(col => <th scope="col" key={col}>{col}</th>)}</tr></thead><tbody>{data.employees.filter(p => selected(p.employee_id)).map(p => {
        const record = data.records.find(r => r.employee_id === p.employee_id);
        return <tr key={p.employee_id}>
          <th scope="row"><bdi>{p.name}</bdi></th>
          <td data-label="Arrival"><bdi>{clock(record?.arrival)}</bdi></td>
          <td data-label="Departure"><bdi>{clock(record?.departure)}</bdi></td>
          <td data-label="Total"><bdi>{record ? `${Math.floor(record.seconds / 3600)}h ${Math.floor(record.seconds / 60) % 60}m` : '—'}</bdi></td>
          <td className="attendance-manage-record-status">{record?.status || 'No record'}</td>
        </tr>;
      })}</tbody></table></div>}
      {tab === 'Corrections' && <>
        <form key={editing?.id ?? cancelling?.id ?? date} onSubmit={submitCorrection} className="attendance-manage-form">
          {(editing || cancelling) ? <h3 className="attendance-manage-form-wide">{editing ? 'Edit' : 'Cancel'} correction for {names.get((editing || cancelling)!.employee_id)}</h3> : <>
            {person}
            <label className={label}>Correction<select className={field} value={kind} onChange={e => setKind(e.target.value as keyof typeof correctionTypes)}>{Object.entries(correctionTypes).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>
            <label className={label}>Start date<input className={field} name="start" type="date" defaultValue={date} required /></label>
            {!['arrival', 'departure', 'intervals'].includes(kind) && <label className={label}>End date<input className={field} name="end" type="date" defaultValue={date} required /></label>}
            {kind === 'hours' && <label className={label}>Hours per day<input className={field} name="hours" type="number" min="0.017" max="16" step="any" required /></label>}
            {kind === 'ignore' && <label className={label}>Exact scan timestamp<input className={field} name="timestamp" placeholder="YYYY-MM-DDTHH:MM:SS" required /></label>}
            {kind === 'intervals' && <><label className={label}>Start times, separated by commas<input className={field} name="interval_start" placeholder="10:00, 13:00" required /></label><label className={label}>End times, separated by commas<input className={field} name="interval_end" placeholder="12:00, 18:00" required /></label></>}
            {['full', 'hours', 'times', 'arrival', 'departure', 'intervals'].includes(kind) && <label className="attendance-manage-checkbox"><input type="checkbox" name="friday" /> Approve Friday work</label>}
          </>}
          {!cancelling && ['times', 'arrival', 'schedule'].includes(editing?.kind || kind) && <label className={label}>Arrival{editing && ` (blank keeps ${editing.check_in})`}<input className={field} name="check_in" type="time" step={(editing?.kind || kind) === 'schedule' ? 60 : 1} required={!editing} /></label>}
          {!cancelling && ['times', 'departure', 'schedule'].includes(editing?.kind || kind) && <label className={label}>Departure{editing && ` (blank keeps ${editing.check_out})`}<input className={field} name="check_out" type="time" step={(editing?.kind || kind) === 'schedule' ? 60 : 1} required={!editing} /></label>}
          <label className={label + ' attendance-manage-form-wide'}>Reason<input className={field} name="reason" maxLength={500} required /></label>
          <div className="attendance-manage-actions attendance-manage-form-wide"><GlassButton className="attendance-manage-primary" type="submit" disabled={busy}>{cancelling ? 'Confirm cancellation' : editing ? 'Save edit' : 'Save correction'}</GlassButton>{(editing || cancelling) && <GlassButton type="button" onClick={() => { setEditing(undefined); setCancelling(undefined); }}>Close</GlassButton>}</div>
        </form>
        <h3>Correction history</h3>
        <ul className="attendance-manage-history">{data.corrections.filter(c => selected(c.employee_id)).map(c => <li key={c.id} className="attendance-manage-history-entry">
          <p><strong><bdi>{names.get(c.employee_id)}</bdi></strong> · {correctionTypes[c.kind as keyof typeof correctionTypes] || c.kind} · <bdi>{c.start} – {c.end}</bdi></p>
          <p><bdi>{[c.check_in, c.check_out].filter(Boolean).join(' – ')}</bdi> <bdi>{c.reason}</bdi></p>
          {c.cancelled_at ? <p>Cancelled {c.cancelled_at}</p> : <div className="attendance-manage-actions">{['times','arrival','departure'].includes(c.kind) && <GlassButton onClick={() => { setEditing(c); setCancelling(undefined); }}>Edit</GlassButton>}<GlassButton onClick={() => { setCancelling(c); setEditing(undefined); }}>Cancel correction</GlassButton></div>}
        </li>)}</ul>
      </>}
      {tab === 'Leave & overtime' && <>
        <form key={date} className="attendance-manage-form" onSubmit={e => { e.preventDefault(); const values = Object.fromEntries(new FormData(e.currentTarget)); void save('status', { ...values, minutes: Number(values.minutes) }); }}>
          {person}<label className={label}>Type<select className={field} name="type">{statusTypes.map(type => <option key={type}>{type}</option>)}</select></label>
          <label className={label}>From<input className={field} name="start" type="date" defaultValue={date} required /></label><label className={label}>Through<input className={field} name="end" type="date" defaultValue={date} required /></label>
          <label className={label}>Minutes per day<input className={field} name="minutes" type="number" min={1} max={1440} defaultValue={480} required /></label><label className={label}>Note<input className={field} name="note" maxLength={500} /></label>
          <div className="attendance-manage-actions attendance-manage-form-wide"><GlassButton className="attendance-manage-primary" type="submit" disabled={busy}>Save leave or overtime</GlassButton></div>
        </form>
        <ul className="attendance-manage-history">{data.statuses.filter(s => selected(s.employee_id)).map(s => <li className="attendance-manage-history-entry" key={s.id}>{names.get(s.employee_id)} · {s.type} · {s.minutes} min</li>)}</ul>
      </>}
      {tab === 'Import & sync' && superAdmin && <>
        <form className="attendance-manage-import" onSubmit={e => { e.preventDefault(); void save('import', new FormData(e.currentTarget)); }}>
          <label className={label}>Attendance file<input className={field} name="file" type="file" accept=".csv,.tsv,.xls,.xlsx" required /></label><GlassButton className="attendance-manage-primary" type="submit" disabled={busy}>Import records</GlassButton>
        </form>
        <p>Device sync: {data.sync?.queued ? 'Queued' : data.sync?.state || 'Unavailable'}{data.sync?.last_success && ` · Last success ${data.sync.last_success}`}</p>
        <GlassButton disabled={busy || data.sync?.queued} onClick={() => void save('sync', {})}>Sync device now</GlassButton>
      </>}
    </section>}
  </section></div>;
}
