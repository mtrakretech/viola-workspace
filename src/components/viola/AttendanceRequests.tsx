import { useEffect, useRef, useState, type FormEvent } from 'react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import { ToolHeader } from '../common/ToolHeader';

const labels = {
  hours: 'Recorded hours',
  time_off: 'Time off',
  check_in: 'Off-site check-in',
  check_out: 'Off-site checkout',
};

type Kind = keyof typeof labels;
type Item = {
  id: string; user_id: number; name: string; kind: Kind;
  status: 'pending' | 'recording' | 'approved' | 'declined';
  start_date: string; end_date: string | null; punch_at: string | null;
};
type Thread = { status: Item['status']; messages: { id: number; name: string; body: string }[] };
const statuses = { pending: 'Pending', recording: 'Recording punch', approved: 'Approved', declined: 'Declined' };
const endpoint = 'attendance/requests';

export function AttendanceRequests({ accountId, onClose }: { accountId: number | string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<Kind>('hours');
  const [selected, select] = useState<Item['id'] | null>(null);
  const [thread, setThread] = useState<Thread | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [reviewer, setReviewer] = useState(false);
  const [newRequest, showForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const item = items.find(row => row.id === selected);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const data = await workspaceRequest(`${endpoint}?page=${page}`);
        const details = selected ? await workspaceRequest(`${endpoint}/${selected}/messages`) : null;
        if (!active) return;
        setItems(data.items.data);
        setLastPage(data.items.last_page);
        setReviewer(data.reviewer);
        setThread(details);
      } catch (failure) {
        if (active) setError(failure instanceof Error ? failure.message : 'Unable to load requests.');
      }
    };
    void refresh();
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 15000);
    return () => { active = false; clearInterval(timer); };
  }, [page, selected]);

  async function submit(path: string, body: object, done: (data: any) => void) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      done(await workspaceRequest(path, body));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to save.');
      if (selected && path.endsWith('/decision')) {
        const details = await workspaceRequest(`${endpoint}/${selected}/messages`).catch(() => null);
        if (details) setThread(details);
      }
    } finally {
      setBusy(false);
    }
  }

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    void submit(endpoint, { ...fields, kind }, data => {
      showForm(false);
      setPage(1);
      select(data.id);
    });
  }

  function reply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form).get('body');
    void submit(`${endpoint}/${selected}/messages`, { body }, async () => {
      form.reset();
      const details = await workspaceRequest(`${endpoint}/${selected}/messages`).catch(() => null);
      if (details) setThread(details);
    });
  }

  function back() {
    setError('');
    if (selected || newRequest) {
      select(null);
      setThread(null);
      showForm(false);
    } else onClose();
  }

  return <dialog ref={dialog} className="team-work-time attendance-requests" aria-label="Attendance Requests"
    onCancel={event => { event.preventDefault(); if (!busy) back(); }}>
    <ToolHeader title="Attendance Requests" onBack={() => { if (!busy) back(); }} />
    {error && <p role="alert">{error}</p>}
    {newRequest ? <form onSubmit={create}>
      <label>Request type<select value={kind} onChange={event => setKind(event.target.value as Kind)}>
        {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label>{kind === 'time_off' ? 'First day' : 'Date'}<input type="date" name="start_date" required /></label>
      {kind === 'time_off' && <label>Last day<input type="date" name="end_date" required /></label>}
      {(kind === 'check_in' || kind === 'check_out') && <label>Time in Baghdad<input type="time" name="time" required /></label>}
      <label>Message<textarea name="body" required maxLength={2000} rows={3} /></label>
      <button type="submit" disabled={busy}>Send request</button>
    </form> : selected ? <>
      {item && <div className="attendance-request-summary">
        <strong>{labels[item.kind]} · {item.name}</strong>
        <span>{item.start_date}{item.end_date ? ` to ${item.end_date}` : ''}{item.punch_at ? ` · ${item.punch_at.slice(11, 16)} Baghdad` : ''}</span>
      </div>}
      {thread && <>
        <p aria-live="polite">{statuses[thread.status]}</p>
        <ol className="attendance-request-chat" aria-label="Request conversation">
          {thread.messages.map(message => <li key={message.id}><strong>{message.name}</strong><p>{message.body}</p></li>)}
        </ol>
        <form onSubmit={reply}>
          <label>Reply<textarea name="body" required maxLength={2000} rows={2} /></label>
          <button type="submit" disabled={busy}>Send reply</button>
        </form>
        {reviewer && item && String(item.user_id) !== String(accountId) && ['pending', 'recording'].includes(thread.status) &&
          <div className="attendance-request-actions">
            <button type="button" disabled={busy} onClick={() => void submit(`${endpoint}/${selected}/decision`, { decision: 'approved' }, data => setThread({ ...thread, status: data.status }))}>
              {thread.status === 'recording' ? 'Retry punch recording' : 'Approve'}
            </button>
            {thread.status === 'pending' && <button type="button" disabled={busy} onClick={() => void submit(`${endpoint}/${selected}/decision`, { decision: 'declined' }, data => setThread({ ...thread, status: data.status }))}>Decline</button>}
          </div>}
      </>}
    </> : <>
      <button type="button" onClick={() => showForm(true)}>New request</button>
      {items.length ? <ul className="attendance-request-list">{items.map(row => <li key={row.id}>
        <button type="button" onClick={() => { setError(''); select(row.id); }}>
          <strong>{labels[row.kind]} · {row.name}</strong>
          <span>{row.start_date} · {statuses[row.status]}</span>
        </button>
      </li>)}</ul> : <p>No requests yet.</p>}
      {lastPage > 1 && <div className="attendance-request-actions">
        <button type="button" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Previous</button>
        <button type="button" disabled={page >= lastPage} onClick={() => setPage(value => value + 1)}>Next</button>
      </div>}
    </>}
  </dialog>;
}
