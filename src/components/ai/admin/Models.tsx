import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Pencil, Plus, RefreshCw, Search, X } from 'lucide-react';
import { connectWorkspaceAI } from '../../calendar/WorkspaceAuth';
import { ChatDialog } from '../ChatDialog';
import ModelSelect from './ModelSelect';

type Model = { id: string; name: string | null; contextSize: number | null; supportsTools: boolean; isActive: boolean; used?: number };
type Choices = { roles: Record<string, string>; users: Record<string, string> };
type Defaults = Choices & { global: string; work: Choices & { global?: string }; backup?: string };
type Person = { id: string; name: string; email: string; avatar_url?: string | null };
type Mode = 'chat' | 'work';

// Same order as ROLE_ORDER on the server: with several roles, the higher one counts.
const ROLES = ['super-admin', 'manager', 'content-writer', 'designer', 'production-team', 'viola-staff', 'employee', 'client'];
const PAGE = 40;
const place = (slug: string) => { const index = ROLES.indexOf(slug); return index < 0 ? ROLES.length : index; };
const provider = (id: string) => id.includes('/') ? id.split('/')[0] : 'other';
const tidy = (saved: Partial<Defaults>): Defaults => ({
  global: saved.global || '', roles: saved.roles || {}, users: saved.users || {}, backup: saved.backup || undefined,
  work: { global: saved.work?.global || undefined, roles: saved.work?.roles || {}, users: saved.work?.users || {} },
});

async function request(path: string, method = 'GET', body?: object) {
  const response = await fetch('/api/admin/' + path, { cache: 'no-store', method, ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}

function Row({ title, note, onRemove, children }: { key?: string; title: ReactNode; note?: string; onRemove?: () => void; children: ReactNode }) {
  return <div className="ai-team-row"><div className="ai-team-who"><span>{title}</span>{note && <small>{note}</small>}{onRemove && <button type="button" onClick={onRemove}>Remove</button>}</div>{children}</div>;
}

export default function Models() {
  const [models, setModels] = useState<Model[]>([]);
  const [saved, setSaved] = useState<Defaults>(tidy({}));
  const [draft, setDraft] = useState<Defaults>(tidy({}));
  const [roles, setRoles] = useState<{ slug: string; name: string }[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [added, setAdded] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState<{ bad: boolean; text: string } | null>(null);
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('all');
  const [status, setStatus] = useState('all');
  const [shown, setShown] = useState(PAGE);
  const [editing, setEditing] = useState<{ id: string; name: string; isNew: boolean } | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        await connectWorkspaceAI();
        const [settings, list, users, directory] = await Promise.all([request('settings'), request('models'), request('users'), fetch('/clients-calendar/workspace/ai-directory', { cache: 'no-store' }).then(response => { if (!response.ok) throw new Error('The team roles could not be loaded.'); return response.json(); })]);
        if (!live) return;
        setSaved(tidy(settings.modelDefaults)); setDraft(tidy(settings.modelDefaults)); setModels(list.models);
        setRoles(directory.roles.filter((role: { slug: string }) => role.slug !== 'ai-no-client-info').sort((a: { slug: string }, b: { slug: string }) => place(a.slug) - place(b.slug)));
        const faces = new Map<string, string | null>(directory.users.map((user: { email: string; avatar_url: string | null }) => [user.email.toLowerCase(), user.avatar_url]));
        setPeople(users.users.map((user: { id: string; displayName: string; email: string }) => ({ id: user.id, name: user.displayName, email: user.email, avatar_url: faces.get(user.email.toLowerCase()) })).sort((a: Person, b: Person) => a.name.localeCompare(b.name)));
        setReady(true);
      } catch (error) { if (live) setNotice({ bad: true, text: (error as Error).message }); }
    })();
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!notice || notice.bad) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const names = useMemo(() => new Map(models.map(model => [model.id, model.name || model.id])), [models]);
  const usable = useMemo(() => models.filter(model => model.isActive).sort((a, b) => (b.used || 0) - (a.used || 0) || (a.name || a.id).localeCompare(b.name || b.id)).map(model => ({ id: model.id, name: model.name || model.id })), [models]);
  const inUse = useMemo(() => new Set([saved.global, saved.backup, saved.work.global, ...[saved.roles, saved.users, saved.work.roles, saved.work.users].flatMap(entries => Object.values(entries))].filter(Boolean)), [saved]);
  const changed = JSON.stringify(draft) !== JSON.stringify(saved);
  const nameOf = (id?: string) => names.get(id || '') || id || '';

  const run = async (label: string, work: () => Promise<string>) => {
    setBusy(label); setNotice(null);
    try { setNotice({ bad: false, text: await work() }); return true; } catch (error) { setNotice({ bad: true, text: (error as Error).message }); return false; } finally { setBusy(''); }
  };
  const save = () => run('save', async () => { await request('settings', 'POST', { modelDefaults: draft }); setSaved(draft); setAdded([]); return 'Saved. New messages use these models now.'; });
  const assign = (mode: Mode, kind: 'roles' | 'users', id: string, model: string) => setDraft(current => {
    const entries = { ...(mode === 'work' ? current.work : current)[kind] };
    if (model) entries[id] = model; else delete entries[id];
    return mode === 'work' ? { ...current, work: { ...current.work, [kind]: entries } } : { ...current, [kind]: entries };
  });
  const everyoneWork = draft.work.global || draft.global;
  const cells = (kind: 'roles' | 'users', id: string, who: string, work = true) => <>
    <ModelSelect label={`${who}, Chat`} value={draft[kind][id] || ''} models={usable} inherit inheritLabel={kind === 'roles' ? `Same as everyone (${nameOf(draft.global)})` : 'Same as their role'} onChange={value => assign('chat', kind, id, value)}/>
    {work ? <ModelSelect label={`${who}, Work`} value={draft.work[kind][id] || ''} models={usable} inherit inheritLabel={draft[kind][id] ? `Same as Chat (${nameOf(draft[kind][id])})` : kind === 'roles' ? `Same as everyone (${nameOf(everyoneWork)})` : 'Same as their role'} onChange={value => assign('work', kind, id, value)}/> : <p className="ai-team-none">No Work for this role</p>}
  </>;
  const special = people.filter(person => added.includes(person.id) || draft.users[person.id] || draft.work.users[person.id]);

  const providers = useMemo(() => { const counts = new Map<string, number>(); models.forEach(model => counts.set(provider(model.id), (counts.get(provider(model.id)) || 0) + 1)); return [...counts].sort((a, b) => b[1] - a[1]); }, [models]);
  const filtered = useMemo(() => models.filter(model => `${model.name} ${model.id}`.toLowerCase().includes(search.trim().toLowerCase()) && (from === 'all' || provider(model.id) === from)
    && (status === 'all' || (status === 'on' ? model.isActive : status === 'off' ? !model.isActive : inUse.has(model.id) || Boolean(model.used))))
    .sort((a, b) => Number(inUse.has(b.id)) - Number(inUse.has(a.id)) || (b.used || 0) - (a.used || 0) || a.id.localeCompare(b.id)), [models, search, from, status, inUse]);
  useEffect(() => setShown(PAGE), [search, from, status]);
  const on = models.filter(model => model.isActive).length;

  const toggle = (model: Model) => run(model.id, async () => { await request('models', 'PATCH', { modelId: model.id, isActive: !model.isActive }); setModels(current => current.map(item => item.id === model.id ? { ...item, isActive: !model.isActive } : item)); return `${model.name || model.id} is ${model.isActive ? 'off' : 'on'}.`; });
  const bulk = (isActive: boolean) => {
    const modelIds = filtered.filter(model => model.isActive !== isActive && (isActive || !inUse.has(model.id))).map(model => model.id);
    if (!modelIds.length) { setNotice({ bad: false, text: isActive ? 'These models are already on.' : 'Nothing to switch off: models in use stay on.' }); return; }
    if (window.confirm(`Switch ${isActive ? 'on' : 'off'} ${modelIds.length} models?${isActive ? '' : ' Models in use stay on.'}`)) void run('bulk', async () => { const data = await request('models', 'POST', { action: 'bulk', modelIds, isActive }); setModels(data.models); return data.message; });
  };
  const submitModel = async (event: FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    const { id, name, isNew } = editing;
    const done = await run('edit', async () => {
      if (isNew) { const data = await request('models', 'POST', { action: 'add', modelId: id.trim(), name: name.trim() }); setModels(data.models); return 'Model added.'; }
      await request('models', 'PATCH', { modelId: id, name: name.trim() }); setModels(current => current.map(item => item.id === id ? { ...item, name: name.trim() } : item)); return 'Name saved.';
    });
    if (done) setEditing(null);
  };

  return <div className="ai-models-page">
    {notice && <p role={notice.bad ? 'alert' : 'status'} className="ai-models-notice" data-bad={notice.bad || undefined}><span>{notice.text}</span><button type="button" aria-label="Close message" onClick={() => setNotice(null)}><X size={15}/></button></p>}
    {!ready && !notice && <p role="status" className="text-sm text-zinc-400">Loading models…</p>}
    {ready && <>
      <section className="ai-models-card" aria-labelledby="ai-team-title">
        <header><div><h3 id="ai-team-title">Models for the team</h3><p>You decide which model answers. A person's own model counts first, then their role, then everyone.</p></div></header>
        <div className="ai-team-row ai-team-head" aria-hidden="true"><span/><span>Chat</span><span>Work</span></div>
        <Row title="Everyone">
          <ModelSelect label="Everyone, Chat" value={draft.global} models={usable} onChange={value => setDraft(current => ({ ...current, global: value }))}/>
          <ModelSelect label="Everyone, Work" value={draft.work.global || ''} models={usable} inherit inheritLabel={`Same as Chat (${nameOf(draft.global)})`} onChange={value => setDraft(current => ({ ...current, work: { ...current.work, global: value || undefined } }))}/>
        </Row>
        <Row title="Backup" note="Answers when the model above fails">
          <div className="ai-team-wide"><ModelSelect label="Backup model" value={draft.backup || ''} models={usable} inherit inheritLabel="No backup" onChange={value => setDraft(current => ({ ...current, backup: value || undefined }))}/></div>
        </Row>
        <h4>By role</h4>
        <p className="ai-team-hint">With several roles, the one higher in this list counts.</p>
        {roles.map(role => <Row key={role.slug} title={role.name}>{cells('roles', role.slug, role.name, role.slug !== 'client')}</Row>)}
        <h4>By person</h4>
        {special.map(person => <Row key={person.id} title={person.name} note={person.email} onRemove={() => { assign('chat', 'users', person.id, ''); assign('work', 'users', person.id, ''); setAdded(current => current.filter(id => id !== person.id)); }}>{cells('users', person.id, person.name)}</Row>)}
        <div className="ai-team-add"><ModelSelect label="Add a person" value="" placeholder="Add a person…" models={people.filter(person => !special.includes(person)).map(person => ({ ...person, note: person.email }))} onChange={id => { if (id) setAdded(current => [...current, id]); }}/></div>
        {changed && <footer className="ai-team-save"><span>Not saved yet</span><button type="button" disabled={Boolean(busy)} onClick={() => { setDraft(saved); setAdded([]); }}>Cancel</button><button type="button" className="ai-accent-control" disabled={Boolean(busy)} onClick={() => void save()}>{busy === 'save' ? 'Saving…' : 'Save'}</button></footer>}
      </section>

      <section className="ai-models-card" aria-labelledby="ai-list-title">
        <header><div><h3 id="ai-list-title">All models</h3><p>{on} of {models.length} are on. Only these can be chosen above.</p></div>
          <div className="ai-models-actions"><button type="button" disabled={Boolean(busy)} onClick={() => setEditing({ id: '', name: '', isNew: true })}><Plus size={15}/>Add model</button><button type="button" disabled={Boolean(busy)} onClick={() => void run('sync', async () => { const data = await request('models', 'POST', { action: 'sync' }); setModels(data.models); return data.message; })}><RefreshCw size={15} className={busy === 'sync' ? 'animate-spin' : ''}/>{busy === 'sync' ? 'Getting…' : 'Get new models'}</button></div>
        </header>
        <div className="ai-models-filters">
          <label className="ai-models-search"><Search size={16} aria-hidden="true"/><input aria-label="Search models" placeholder="Search models" value={search} onChange={event => setSearch(event.target.value)}/></label>
          <select aria-label="Provider" value={from} onChange={event => setFrom(event.target.value)}><option value="all">All providers</option>{providers.map(([id, count]) => <option key={id} value={id}>{id} ({count})</option>)}</select>
          <select aria-label="Status" value={status} onChange={event => setStatus(event.target.value)}><option value="all">On and off</option><option value="on">On</option><option value="off">Off</option><option value="used">In use</option></select>
        </div>
        <div className="ai-models-bulk"><span>{filtered.length} {filtered.length === 1 ? 'model' : 'models'}</span><button type="button" disabled={Boolean(busy)} onClick={() => bulk(true)}>Switch all on</button><button type="button" disabled={Boolean(busy)} onClick={() => bulk(false)}>Switch all off</button></div>
        <ul className="ai-models-list">{filtered.slice(0, shown).map(model => <li key={model.id} data-off={!model.isActive || undefined}>
          <div><span className="ai-models-name">{model.name || model.id}<button type="button" aria-label={`Rename ${model.name || model.id}`} onClick={() => setEditing({ id: model.id, name: model.name || '', isNew: false })}><Pencil size={13}/></button>{inUse.has(model.id) && <em>In use</em>}</span>
            <small>{model.id}{model.contextSize ? ` · ${Math.round(model.contextSize / 1000)}K` : ''}{model.used ? ` · ${model.used} answers in 30 days` : ''}</small></div>
          <button type="button" role="switch" aria-checked={model.isActive} aria-label={`${model.name || model.id} on`} title={inUse.has(model.id) ? 'In use: choose another model for the team first' : undefined} disabled={Boolean(busy) || (model.isActive && inUse.has(model.id))} onClick={() => void toggle(model)} className="ai-models-switch"><span/></button>
        </li>)}</ul>
        {!filtered.length && <p className="ai-team-hint">No models match.</p>}
        {filtered.length > shown && <button type="button" className="ai-models-more" onClick={() => setShown(count => count + PAGE)}>Show more</button>}
      </section>
    </>}
    {editing && <ChatDialog title={editing.isNew ? 'Add model' : 'Rename model'} onClose={() => { if (!busy) setEditing(null); }}>
      <form className="grid gap-4" onSubmit={event => void submitModel(event)}>
        {editing.isNew ? <label className="grid gap-2 text-sm">Model ID<input required autoFocus placeholder="cx/gpt-6-luna" className="rounded-xl border border-white/15 bg-zinc-900 p-3" value={editing.id} onChange={event => setEditing({ ...editing, id: event.target.value })}/></label> : <p className="break-all text-xs text-zinc-400">{editing.id}</p>}
        <label className="grid gap-2 text-sm">Name<input required={!editing.isNew} autoFocus={!editing.isNew} maxLength={100} className="rounded-xl border border-white/15 bg-zinc-900 p-3" value={editing.name} onChange={event => setEditing({ ...editing, name: event.target.value })}/></label>
        {notice?.bad && <p role="alert" className="text-sm text-rose-300">{notice.text}</p>}
        <button type="submit" disabled={Boolean(busy)} className="rounded-xl bg-amber-100 p-3 text-black disabled:opacity-50">{busy === 'edit' ? 'Saving…' : 'Save'}</button>
      </form>
    </ChatDialog>}
  </div>;
}
