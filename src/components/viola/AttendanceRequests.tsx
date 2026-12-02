import { GlassButton } from '../ui/glass-button';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';
import { ArrowDown, ArrowLeft, ArrowUp, Camera, Check, ChevronDown, ClipboardPlus, RotateCw, X } from 'lucide-react';

type Kind = 'hours' | 'time_off' | 'check_in' | 'check_out';
const requestTypeSorani: Record<Kind, string> = {
  hours: 'کاتژمێرە تۆمارکراوەکانی کار',
  time_off: 'داوای پشوو',
  check_in: 'تۆمارکردنی هاتن لە دەرەوەی ئۆفیس',
  check_out: 'تۆمارکردنی ڕۆیشتن لە دەرەوەی ئۆفیس',
};

type Item = {
  id: string; user_id: number; name: string; kind: Kind; has_photo?: boolean; approval?: { name: string; avatar: string | null; at: string } | null;
  status: 'pending' | 'recording' | 'approved' | 'declined';
  created_at: string; start_date: string; end_date: string | null; punch_at: string | null;
};
type Thread = { has_proof?: boolean; status: Item['status']; messages: { id: number; name: string; body: string }[] };
const statuses = { pending: 'Awaiting manager approval', recording: 'Recording punch', approved: 'Approved', declined: 'Declined' };
const endpoint = 'attendance/requests';
const title = 'Talk with Manager';

type ChatMember = { id: number; name: string; avatar: string | null };

function ChatAvatar({ name, avatar }: Pick<ChatMember, 'name' | 'avatar'>) {
  return avatar ? <img className="attendance-chat-person" src={avatar} alt="" loading="lazy" />
    : <span className="attendance-chat-person" aria-hidden="true">{name.trim().slice(0, 1).toUpperCase()}</span>;
}

const dateLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const approvalDate = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Baghdad',
});

type ChatMessage = ChatMember & { user_id: number; body: string; created_at: string };

function AttendanceChat({ accountId, onBack, onRequest, requests, renderRequest, loadMoreRequests, requestError }: {
  accountId: number | string; onBack: () => void; onRequest: () => void;
  requests: Item[]; renderRequest: (request: Item, avatar: string | null) => ReactNode; loadMoreRequests?: () => void; requestError?: string;
}) {
  const [members, setMembers] = useState<ChatMember[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasOlder, setHasOlder] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showJump, setShowJump] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  const follow = useRef(true);

  function merge(incoming: ChatMessage[]) {
    setMessages(previous => [...new Map([...previous, ...incoming].map(message => [message.id, message])).values()].sort((a, b) => a.id - b.id));
  }
  useEffect(() => {
    let active = true;
    let loaded = false;
    let pending = false;
    const refresh = async () => {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const data = await workspaceRequest(endpoint + '/chat');
        if (!active) return;
        merge(data.messages);
        setMembers(data.members ?? []);
        if (!loaded) setHasOlder(data.has_older);
        loaded = true;
      } catch { if (active) setError('Unable to load the staff chat.'); }
      finally { pending = false; }
    };
    void refresh();
    const timer = window.setInterval(refresh, 12000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  useEffect(() => { if (scroll.current && follow.current) scroll.current.scrollTop = scroll.current.scrollHeight; }, [messages, requests]);

  const timeline = [...messages.map(message => ({ date: message.created_at, message } as const)),
    ...requests.map(request => ({ date: request.created_at, request } as const))].sort((a, b) => a.date.localeCompare(b.date));
  const member = (id: number | string) => members.find(person => String(person.id) === String(id));
  const me = member(accountId);
  return <>
    <header className="attendance-chat-top">
      <GlassButton size="icon" onClick={onBack} aria-label="Back to tools"><ArrowLeft size={21} aria-hidden="true" /></GlassButton>
      <h1 className="glass-surface attendance-chat-channel"><strong>{title}</strong></h1>
      <span className="attendance-chat-avatar"><ChatAvatar name={me?.name ?? 'You'} avatar={me?.avatar ?? null} /></span>
    </header>
    <div className="attendance-chat-scroll" ref={scroll} onScroll={event => {
      const area = event.currentTarget;
      follow.current = area.scrollHeight - area.clientHeight - area.scrollTop < 48;
      setShowJump(!follow.current);
    }}>
      {requestError && <p role="alert">{requestError}</p>}
      {error && <p role="alert">{error}</p>}
      {hasOlder && <button type="button" disabled={busy} onClick={async () => {
        if (!messages.length) return;
        setBusy(true); setError('');
        try {
          const data = await workspaceRequest(endpoint + '/chat?before=' + messages[0].id);
          follow.current = false;
          merge(data.messages); setHasOlder(data.has_older);
        } catch { setError('Unable to load older messages.'); }
        finally { setBusy(false); }
      }}>Older messages</button>}
      {loadMoreRequests && <button type="button" onClick={loadMoreRequests}>Older attendance requests</button>}
      {showDemo && <RequestCardDemo />}
      <ol className="attendance-request-chat" aria-label="Staff conversation">
        {timeline.map((entry, index) => {
          const day = entry.date.slice(0, 10);
          const divider = day !== timeline[index - 1]?.date.slice(0, 10) && <time className="attendance-chat-date" dateTime={day}>{dateLabel.format(new Date(day + 'T00:00:00Z'))}</time>;
          if ('request' in entry) return <li className="attendance-chat-timeline-entry" key={'request-' + entry.request.id}>{divider}{renderRequest(entry.request, member(entry.request.user_id)?.avatar ?? null)}</li>;
          const own = String(entry.message.user_id) === String(accountId);
          return <li className="attendance-chat-timeline-entry" key={'message-' + entry.message.id}>{divider}<div className="attendance-chat-message" data-own={own}>
            {!own && <ChatAvatar {...entry.message} />}
            <div className="attendance-chat-bubble"><strong>{entry.message.name}</strong><p>{entry.message.body}</p></div>
          </div></li>;
        })}
      </ol>
    </div>
    <div className="attendance-chat-bottom">
      {showJump && <GlassButton size="icon" className="attendance-chat-jump" onClick={() => { if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight; }} aria-label="Jump to latest message"><ArrowDown size={20} aria-hidden="true" /></GlassButton>}
      <div className="attendance-chat-composer">
        <GlassButton size="icon" aria-label="New request" title="New request" onClick={onRequest}><ClipboardPlus size={21} aria-hidden="true" /></GlassButton>
        <div className="attendance-composer-space" aria-hidden="true" />
        <button type="button" className="attendance-demo-toggle" aria-pressed={showDemo} onClick={() => { setShowDemo(value => !value); if (scroll.current) scroll.current.scrollTop = 0; }}>Status demo</button>
      </div>
    </div>
  </>;
}

function RequestCardDemo() {
  const [states, setStates] = useState<Record<string, string>>({});
  return <section className="attendance-status-demo" aria-label="Request card demo">
    <small>Interactive demo · no attendance records changed</small>
    {(['time_off', 'hours', 'check_in', 'check_out'] as const).map((kind, index) => <article key={kind} className="attendance-demo-request">
      <div className="attendance-demo-person"><img src={index % 2 ? "/images/intro/memoji-2.png" : "/images/intro/faces-resting.png"} alt="Sample avatar" /><strong>{["Sara · Demo", "Omar · Demo", "Dilan · Demo", "Rana · Demo"][index]}</strong></div>
      <p lang="ckb" dir="rtl">{requestTypeSorani[kind]}</p>
      {kind !== 'time_off' && <div className="attendance-demo-proof"><img src={index % 2 ? '/images/intro/memoji-2.png' : '/images/intro/faces-resting.png'} alt="Illustrative demo proof — not an attendance photo" /><span>Sample proof image · demo only</span></div>}
      {!states[kind] ? <div className="attendance-demo-decisions">
        <button type="button" onClick={() => setStates(value => ({ ...value, [kind]: 'Accepted' }))}><Check size={20} />Accept</button>
        <button type="button" onClick={() => setStates(value => ({ ...value, [kind]: 'Declined' }))}><X size={20} />Decline</button>
      </div> : <div className={states[kind] === 'Accepted' ? 'attendance-demo-approved' : 'attendance-demo-declined'}>
        <strong>{states[kind]}</strong>
        {states[kind] === 'Accepted' && <p>{kind === 'check_out' ? 'Demo: check-out recorded at the requested time. Work timer stopped.' : kind === 'check_in' ? 'Demo: check-in recorded at the requested time. Work timer running.' : kind === 'time_off' ? 'Demo: requested dates marked as off-days in attendance.' : 'Demo: hours correction accepted for review.'}</p>}
        <button type="button" onClick={() => setStates(value => ({ ...value, [kind]: '' }))}>Reset demo</button>
      </div>}
    </article>)}
  </section>;
}

function LiveProof({ photo, onCapture }: { photo: Blob | null; onCapture: (photo: Blob | null) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const opening = useRef(0);
  const [camera, setCamera] = useState(false);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');

  function stopCamera() {
    opening.current += 1;
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
  }

  useEffect(() => stopCamera, []);
  useEffect(() => {
    if (!photo) { setPreview(''); return; }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function openCamera() {
    setError('');
    onCapture(null);
    stopCamera();
    const attempt = opening.current;
    try {
      const next = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (attempt !== opening.current) { next.getTracks().forEach(track => track.stop()); return; }
      stream.current = next;
      if (video.current) video.current.srcObject = next;
      setCamera(true);
    } catch {
      if (attempt === opening.current) setError('Camera unavailable. Allow camera access and try again.');
    }
  }

  function takePhoto() {
    const frame = video.current;
    if (!frame?.videoWidth) { setError('Wait for the camera preview, then try again.'); return; }
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1600 / Math.max(frame.videoWidth, frame.videoHeight));
    canvas.width = Math.round(frame.videoWidth * scale);
    canvas.height = Math.round(frame.videoHeight * scale);
    canvas.getContext('2d')?.drawImage(frame, 0, 0, canvas.width, canvas.height);
    const attempt = opening.current;
    canvas.toBlob(blob => {
      if (attempt !== opening.current) return;
      if (!blob) { setError('Could not capture the photo.'); return; }
      onCapture(blob);
      stopCamera();
      setCamera(false);
      setError('');
    }, 'image/jpeg', 0.85);
  }

  return <div className="attendance-live-proof">
    <video ref={video} autoPlay muted playsInline hidden={!camera} />
    {preview && <img src={preview} alt="Captured proof photo" />}
    {error && <p role="alert">{error}</p>}
    <button type="button" className="attendance-proof-camera"
      aria-label={camera ? 'Take photo' : photo ? 'Retake proof photo' : 'Open camera for proof'}
      title={camera ? 'Take photo' : photo ? 'Retake proof photo' : 'Open camera for proof'}
      onClick={camera ? takePhoto : () => void openCamera()}><Camera size={22} aria-hidden="true" /></button>
    {camera && <button type="button" onClick={() => { stopCamera(); setCamera(false); }}>Cancel camera</button>}
  </div>;
}

export function AttendanceRequests({ accountId, onClose }: { accountId: number | string; onClose: () => void }) {
  const [kind, setKind] = useState<Kind>('time_off');
  const [proofPhoto, setProofPhoto] = useState<Blob | null>(null);
  const [selected, select] = useState<Item['id'] | null>(null);
  const [thread, setThread] = useState<Thread | null>(null);
  const [reviewer, setReviewer] = useState(false);
  const [newRequest, showForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [reviewRevision, setReviewRevision] = useState(0);
  const historyPage = useRef(1);
  const [history, setHistory] = useState<Item[]>([]);

  useEffect(() => {

    let active = true;
    const refresh = async () => {
      try {
        const data = await workspaceRequest(`${endpoint}?page=${page}`);
        const details = selected ? await workspaceRequest(`${endpoint}/${selected}/messages`) : null;
        if (!active) return;
        setHistory(previous => [...new Map([...previous, ...data.items.data].map((row: Item) => [row.id, row])).values()]);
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
  }, [page, selected, newRequest, reviewRevision]);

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
    if (kind !== 'time_off' && !proofPhoto) return;
    const fields = new FormData(event.currentTarget);
    fields.set('kind', kind);
    if (kind !== 'time_off' && proofPhoto) fields.set('proof', proofPhoto, 'attendance-proof.jpg');
    void submit(endpoint, fields, data => {
      setProofPhoto(null);
      showForm(false);
      setPage(1);
      select(data.id);
    });
  }

  function back() {
    setError('');
    if (newRequest) {
      setProofPhoto(null);
      showForm(false);
    } else onClose();
  }

  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const photoDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (previewPhoto && !photoDialog.current?.open) photoDialog.current?.showModal();
  }, [previewPhoto]);

  const requestDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = requestDialog.current;
    if (newRequest && dialog && !dialog.open) dialog.showModal();
  }, [newRequest]);

  function decide(request: Item, decision: 'approved' | 'declined') {
    void submit(`${endpoint}/${request.id}/decision`, { decision }, data => {
      setHistory(previous => previous.map(row => row.id === request.id ? { ...row, status: data.status } : row));
      setThread(previous => previous && selected === request.id ? { ...previous, status: data.status } : previous);
      setReviewRevision(value => value + 1);
    });
  }

  function renderRequest(request: Item, avatar: string | null) {
    const expanded = selected === request.id;
    const status = expanded && thread ? thread.status : request.status;
    const canReview = reviewer && String(request.user_id) !== String(accountId);
    const photoUrl = `/clients-calendar/workspace/${endpoint}/${request.id}/proof?preview=1`;
    return <div className="attendance-chat-request-row">
      <ChatAvatar name={request.name} avatar={avatar} />
      <article className="attendance-chat-request-card">
      <button type="button" className="attendance-chat-request-entry" aria-expanded={expanded} onClick={() => {
        setError('');
        setThread(null);
        select(expanded ? null : request.id);
      }}>
        <span><strong>{request.name}</strong><span lang="ckb" dir="rtl">{requestTypeSorani[request.kind]}</span></span>
      </button>
      {request.has_photo && <button type="button" className="attendance-request-photo" aria-label="Enlarge proof photo"
        onClick={() => setPreviewPhoto(photoUrl)}><img src={photoUrl} alt="Attendance proof photo" loading="lazy" /></button>}
      {expanded && <div className="attendance-chat-request-details">
        <p>{request.start_date}{request.end_date ? ` to ${request.end_date}` : ''}{request.punch_at ? ` · ${request.punch_at.slice(11, 16)}` : ''}</p>
        {thread ? <>


          <ol className="attendance-request-chat" aria-label="Request conversation">{thread.messages.map(message => <li key={message.id}><strong>{message.name}</strong><p>{message.body}</p></li>)}</ol>
        </> : <p role="status">Loading request…</p>}
      </div>}
      {canReview && ['pending', 'recording'].includes(status) && <div className="attendance-request-actions">
        <button type="button" className="attendance-request-accept" disabled={busy} onClick={() => decide(request, 'approved')}>
          {status === 'recording' ? <><RotateCw size={16} aria-hidden="true" /> Retry punch recording</> : <><Check size={16} aria-hidden="true" /> Accept</>}
        </button>
        {status === 'pending' && <button type="button" className="attendance-request-decline" disabled={busy} onClick={() => decide(request, 'declined')}>
          <X size={16} aria-hidden="true" /> Decline
        </button>}
      </div>}
      {request.approval && <div className="attendance-request-approval">
        <ChatAvatar name={request.approval.name} avatar={request.approval.avatar} />
        <span><strong>Accepted by {request.approval.name}</strong>
          <time dateTime={request.approval.at}>{approvalDate.format(new Date(request.approval.at))}</time>
        </span>
      </div>}
      {status === 'declined' && <p className="attendance-request-declined">{statuses.declined}</p>}
      </article>
    </div>;
  }

  return <section className="attendance-requests attendance-chat-page attendance-chat-room" aria-label={title}>
    <AttendanceChat accountId={accountId} onBack={back} onRequest={() => { setError(''); showForm(true); }}
      requests={history} renderRequest={renderRequest} requestError={newRequest ? undefined : error}
      loadMoreRequests={historyPage.current < lastPage ? () => { historyPage.current += 1; setPage(historyPage.current); } : undefined} />
    {previewPhoto && <dialog ref={photoDialog} className="attendance-request-dialog attendance-photo-dialog" aria-label="Proof photo"
      onCancel={event => { event.preventDefault(); setPreviewPhoto(null); }}>
      <button type="button" onClick={() => setPreviewPhoto(null)}>Close photo</button>
      <img src={previewPhoto} alt="Attendance proof photo" />
    </dialog>}
    {newRequest && <dialog ref={requestDialog} className="attendance-request-dialog glass-surface RESTYLE2026" aria-labelledby="attendance-request-title"
      onCancel={event => { event.preventDefault(); if (!busy) back(); }}>
      <header className="workspace-tool-header"><GlassButton size="icon" onClick={() => { if (!busy) back(); }} aria-label="Close request"><ArrowLeft size={21} aria-hidden="true" /></GlassButton><h1 id="attendance-request-title">New attendance request</h1></header>
      {error && <p role="alert">{error}</p>}
      <form onSubmit={create}>
      <label>Request type<span className="attendance-request-type"><select lang="ckb" dir="rtl" value={kind} onChange={event => { setProofPhoto(null); setKind(event.target.value as Kind); }}>
        {Object.entries(requestTypeSorani).filter(([value]) => value !== 'hours').map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select><ChevronDown size={16} aria-hidden="true" /></span></label>
      {kind === 'time_off' && <label>Last day<input type="date" name="end_date" required /></label>}
      <div className="attendance-request-message">
        <textarea name="body" aria-label="Request message" placeholder="Add a note" required maxLength={2000} rows={1} />
        {kind !== 'time_off' && <LiveProof key={kind} photo={proofPhoto} onCapture={setProofPhoto} />}
      </div>
      <GlassButton type="submit" className="attendance-request-submit" disabled={busy || (kind !== 'time_off' && !proofPhoto)}>Send request</GlassButton>
      </form>
    </dialog>}
  </section>;
}
