import { useEffect, useState } from 'react';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Plus, Trash2 } from 'lucide-react';
import { workspaceRequest } from '../../lib/workspace-request';
import { confirmDelete } from '../../lib/confirmDelete';
import { ToolHeader } from '../common/ToolHeader';
import { Face, Picker, type Choice } from './StoryShare';
import { hoursLabel, message } from './stories';
import './stories.css';

type Scope = 'team' | 'clients' | 'role' | 'user';
type Permissions = Record<string, any>;
type Rule = { scope: Scope; subject_id: number; permissions: Permissions };
type General = { enabled: boolean; photo_seconds: number; hours: number[]; max_hours: number; ring_new: string[]; ring_seen: string; ring_clients: string[]; emojis: string[]; clients_see_clients: boolean };
type Data = { general: General; base: Permissions; rules: Rule[]; roles: (Choice & { slug: string })[]; users: Choice[] };

const PRESETS = [
  ['admin', 'Only super admin', 'Nobody else has stories'], ['team', 'Team only', 'Staff post and watch'],
  ['team-clients', 'Team posts, clients watch', 'Clients see only what is shared with them'], ['everyone', 'Everyone', 'Clients can post to the team too'],
] as const;
const SWITCHES: [string, string][] = [
  ['watch', 'Can watch'], ['post', 'Can post'], ['photo', 'Photos'], ['video', 'Videos'], ['text', 'Text stories'], ['custom_hours', 'Can choose a custom time'],
  ['react', 'Can react with emoji'], ['reply', 'Can reply'], ['seen', 'Sees who watched their stories'], ['manage', "Can edit, hide and delete others' stories"],
];
const NUMBERS: [string, string, number, number][] = [['per_day', 'Stories a day', 1, 200], ['video_seconds', 'Longest video (seconds)', 3, 300], ['video_mb', 'Largest video (MB)', 1, 500]];
const SHARES: [string, string][] = [['team', 'Team'], ['clients', 'Clients'], ['roles', 'Chosen roles'], ['users', 'Chosen people']];
const LABELS: Record<string, string> = { ...Object.fromEntries(SWITCHES), ...Object.fromEntries(NUMBERS.map(([key, label]) => [key, label])), watch_from: 'Whose stories they see', share: 'Can share with', share_default: 'Chosen at first', hours: 'Times they can choose', ring: 'Ring colour' };
const parseHours = (text: string) => [...new Set(text.split(/[\s,]+/).map(Number).filter(value => Number.isInteger(value) && value > 0))];

export function StorySettings({ onExit }: { onExit: () => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [status, setStatus] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Rule | null>(null);
  const load = () => { setStatus(null); workspaceRequest('stories/settings').then(setData).catch(error => setStatus({ text: message(error), bad: true })); };
  useEffect(load, []);
  const save = async (path: string, body: object, text: string) => {
    setBusy(true); setStatus(null);
    try { setData(await workspaceRequest(`stories/settings${path}`, body)); setStatus({ text }); return true; } catch (error) { setStatus({ text: message(error), bad: true }); return false; } finally { setBusy(false); }
  };
  return <div className="calendar-notification-dashboard workspace-dashboard-spacing st-settings flex-1 min-h-0 overflow-y-auto">
    <ToolHeader title="Stories" onBack={editing ? () => setEditing(null) : onExit} />
    <div className="mx-auto w-full max-w-3xl space-y-3">
      {status && <p className={status.bad ? 'st-error' : 'st-ok'} role={status.bad ? 'alert' : 'status'}>{status.text}{status.bad && !data && <button type="button" className="st-link" onClick={load}>Try again</button>}</p>}
      {!data ? !status && <p className="st-hint">Loading…</p> : editing
        ? <RuleEditor key={`${editing.scope}-${editing.subject_id}`} data={data} rule={editing} busy={busy} onCancel={() => setEditing(null)} onSave={async permissions => { if (await save('/rule', { ...editing, permissions }, 'Rule saved.')) setEditing(null); }} />
        : <>
          <section className="st-card"><h2>Quick setup</h2><p className="st-hint">Replaces all rules below. You can change everything afterwards.</p>
            <div className="st-presets">{PRESETS.map(([id, title, text]) => <button key={id} type="button" disabled={busy} onClick={() => { if (!data.rules.length || window.confirm(`Replace all story rules with "${title}"?`)) void save('/preset', { preset: id }, `Set to: ${title}.`); }}><strong>{title}</strong><small>{text}</small></button>)}</div></section>
          <Rules data={data} busy={busy} onEdit={setEditing} save={save} />
          <Check data={data} />
          <GeneralCard key={JSON.stringify(data.general)} value={data.general} busy={busy} onSave={value => save('', value, 'Settings saved.')} />
        </>}
    </div>
  </div>;
}

function Rules({ data, busy, onEdit, save }: { data: Data; busy: boolean; onEdit: (rule: Rule) => void; save: (path: string, body: object, text: string) => Promise<boolean> }) {
  const find = (scope: Scope, id = 0) => data.rules.find(rule => rule.scope === scope && rule.subject_id === id) ?? { scope, subject_id: id, permissions: {} };
  const saved = data.rules.filter(rule => rule.scope === 'role').map(rule => rule.subject_id);
  const [order, setOrder] = useState(saved);
  const key = saved.join();
  useEffect(() => setOrder(saved), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const roles = data.roles.filter(role => !saved.includes(role.id) && role.slug !== 'super-admin');
  const people = data.rules.filter(rule => rule.scope === 'user' && data.users.some(user => user.id === rule.subject_id));
  const remove = async (rule: Rule, name: string) => { if (await confirmDelete(`Remove the rule for ${name}? They will follow the next rule that fits.`)) void save('/rule', { ...rule, permissions: {}, remove: true }, 'Rule removed.'); };
  const drop = async ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const next = arrayMove(order, order.indexOf(Number(active.id)), order.indexOf(Number(over.id)));
    setOrder(next);
    if (!await save('/order', { roles: next }, 'Order saved.')) setOrder(order);
  };
  return <section className="st-card"><h2>Rules</h2><p className="st-hint">A person's own rule wins, then their role, then the default.</p>
    <h3>Defaults</h3>
    {(['team', 'clients'] as const).map(scope => <Row key={scope} name={scope === 'team' ? 'Team' : 'Clients'} note={`${summary(find(scope).permissions, data.base)} Also for new ${scope === 'team' ? 'people and roles' : 'clients'}.`} onEdit={() => onEdit(find(scope))} />)}
    <h3>Roles</h3>{order.length > 1 && <p className="st-hint">Someone with several roles gets the highest one. Drag to change the order.</p>}
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={drop}><SortableContext items={order} strategy={verticalListSortingStrategy}>
      {order.map(id => { const role = data.roles.find(item => item.id === id); return role && <Row key={id} sortable={id} name={role.name} note={summary(find('role', id).permissions)} onEdit={() => onEdit(find('role', id))} onRemove={() => remove(find('role', id), role.name)} />; })}
    </SortableContext></DndContext>
    <Add label="Add a role" choices={roles} disabled={busy} onPick={id => onEdit(find('role', id))} />
    <h3>People</h3>
    {people.map(rule => { const user = data.users.find(item => item.id === rule.subject_id)!; return <Row key={user.id} person={user} name={user.name} note={summary(rule.permissions)} onEdit={() => onEdit(rule)} onRemove={() => remove(rule, user.name)} />; })}
    <Add label="Add a person" choices={data.users.filter(user => !people.some(rule => rule.subject_id === user.id))} disabled={busy} onPick={id => onEdit(find('user', id))} />
  </section>;
}

function summary(permissions: Permissions, base: Permissions = {}) {
  const value = (key: string) => permissions[key] ?? base[key];
  const parts = [value('watch') !== undefined && (value('watch') ? 'Watches' : 'Cannot watch'), value('post') !== undefined && (value('post') ? 'posts' : 'cannot post'), permissions.manage && 'manages others'].filter(Boolean);
  const more = Object.keys(permissions).filter(key => !['watch', 'post', 'manage'].includes(key)).length;
  if (more) parts.push(`${more} ${parts.length ? 'more ' : ''}${more === 1 ? 'setting' : 'settings'}`);
  return parts.length ? `${parts.join(', ')}.` : 'Nothing set yet.';
}

function Row({ name, note, onEdit, onRemove, person, sortable }: { name: string; note: string; onEdit: () => void; onRemove?: () => void; person?: Choice; sortable?: number }) {
  const drag = useSortable({ id: sortable ?? `fixed-${name}`, disabled: sortable === undefined });
  return <div ref={sortable === undefined ? undefined : drag.setNodeRef} className="st-row" style={sortable === undefined ? undefined : { transform: CSS.Translate.toString(drag.transform), transition: drag.transition, zIndex: drag.isDragging ? 1 : undefined }}>
    {sortable !== undefined && <button type="button" className="st-icon st-grip" aria-label={`Move ${name}`} {...drag.attributes} {...drag.listeners}><GripVertical size={18} /></button>}
    {person && <Face person={person} />}
    <button type="button" className="st-row-main" onClick={onEdit}><strong dir="auto">{name}</strong><small>{note}</small></button>
    <button type="button" className="st-small" onClick={onEdit}>Edit</button>
    {onRemove && <button type="button" className="st-icon" aria-label={`Remove rule for ${name}`} onClick={onRemove}><Trash2 size={17} /></button>}
  </div>;
}

function Add({ label, choices, onPick, disabled }: { label: string; choices: Choice[]; onPick: (id: number) => void; disabled: boolean }) {
  if (!choices.length) return null;
  return <label className="st-add"><Plus size={17} aria-hidden="true" /><select value="" disabled={disabled} aria-label={label} onChange={event => { if (event.target.value) onPick(Number(event.target.value)); }}><option value="">{label}…</option>{choices.map(choice => <option key={choice.id} value={choice.id}>{choice.name}{choice.client ? ' (client)' : ''}</option>)}</select></label>;
}

function RuleEditor({ data, rule, busy, onSave, onCancel }: { data: Data; rule: Rule; busy: boolean; onSave: (permissions: Permissions) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState<Permissions>({ ...rule.permissions });
  const [hours, setHours] = useState((rule.permissions.hours ?? []).join(', '));
  const isDefault = rule.scope === 'team' || rule.scope === 'clients';
  const person = rule.scope === 'user' ? data.users.find(user => user.id === rule.subject_id) : undefined;
  const role = rule.scope === 'role' ? data.roles.find(item => item.id === rule.subject_id) : undefined;
  const name = person?.name ?? role?.name ?? (rule.scope === 'team' ? 'Team default' : 'Clients default');
  const client = rule.scope === 'clients' || person?.client || role?.slug === 'client';
  const set = (key: string, value: unknown) => setDraft(current => { const next = { ...current }; if (value === undefined) delete next[key]; else next[key] = value; return next; });
  const inherit = (key: string) => (isDefault ? `Standard (${show(key, data.base[key], data)})` : 'Same as the next rule');
  const own = (key: string, start: unknown) => <select aria-label={LABELS[key]} value={draft[key] === undefined ? '' : 'own'} onChange={event => { set(key, event.target.value ? start : undefined); if (key === 'hours') setHours(event.target.value ? (start as number[]).join(', ') : ''); }}><option value="">{inherit(key)}</option><option value="own">Choose here</option></select>;
  const toggle = (key: string, item: string) => { const list: string[] = draft[key]; set(key, list.includes(item) ? list.filter(value => value !== item) : [...list, item]); };
  const from = draft.watch_from;
  const reachesClients = draft.share?.includes('clients');
  const invalid = draft.share?.length === 0 || (draft.hours !== undefined && !parseHours(hours).length);

  return <section className="st-card"><h2 dir="auto">{name}</h2>
    {role?.slug === 'super-admin' || person ? <p className="st-hint">Super admins can always watch, post and manage. Only limits and colours change for them.</p> : null}
    <div className="st-grid">{SWITCHES.map(([key, label]) => <label key={key}><span>{label}</span><select value={draft[key] === undefined ? '' : draft[key] ? 'on' : 'off'} onChange={event => set(key, event.target.value ? event.target.value === 'on' : undefined)}><option value="">{inherit(key)}</option><option value="on">Yes</option><option value="off">No</option></select></label>)}
      {NUMBERS.map(([key, label, min, max]) => <label key={key}><span>{label}</span><input type="number" inputMode="numeric" min={min} max={max} value={draft[key] ?? ''} placeholder={inherit(key)} onChange={event => set(key, event.target.value ? Number(event.target.value) : undefined)} /></label>)}</div>

    <div className="st-group"><label><span>{LABELS.watch_from}</span>{own('watch_from', { ...data.base.watch_from })}</label>
      {from && <><div className="st-chips"><button type="button" className="st-chip" aria-pressed={from.team} onClick={() => set('watch_from', { ...from, team: !from.team })}>All team</button>{!client && <button type="button" className="st-chip" aria-pressed={from.clients} onClick={() => set('watch_from', { ...from, clients: !from.clients })}>All clients</button>}</div>
        <Picker label="Chosen roles" choices={data.roles.filter(item => item.slug !== 'client')} value={from.roles} onChange={roles => set('watch_from', { ...from, roles })} />
        <Picker label="Chosen people" choices={data.users} value={from.users} onChange={users => set('watch_from', { ...from, users })} /></>}
      {client && <p className="st-hint">A client still sees only stories that were shared with clients or with them by name.</p>}</div>
    <div className="st-group"><label><span>{LABELS.share}</span>{own('share', [...data.base.share])}</label>
      {draft.share && <div className="st-chips">{SHARES.map(([key, label]) => <button key={key} type="button" className="st-chip" aria-pressed={draft.share.includes(key)} onClick={() => toggle('share', key)}>{label}</button>)}</div>}
      {reachesClients && <p className="st-warn">They can make stories visible to clients.</p>}</div>
    <div className="st-group"><label><span>{LABELS.share_default}</span>{own('share_default', [...data.base.share_default])}</label>
      {draft.share_default && <div className="st-chips">{SHARES.slice(0, 2).map(([key, label]) => <button key={key} type="button" className="st-chip" aria-pressed={draft.share_default.includes(key)} onClick={() => toggle('share_default', key)}>{label}</button>)}</div>}</div>
    <div className="st-group"><label><span>{LABELS.hours}</span>{own('hours', [...data.general.hours])}</label>
      {draft.hours !== undefined && <label><span>Hours, separated by commas</span><input value={hours} inputMode="text" onChange={event => setHours(event.target.value)} /></label>}</div>
    <div className="st-group"><label><span>{LABELS.ring}</span>{own('ring', [...data.general.ring_new])}</label>
      {draft.ring && <Colors value={draft.ring} label="Ring colour" onChange={value => set('ring', value)} />}</div>
    <div className="st-actions"><button type="button" className="st-small" onClick={onCancel}>Cancel</button><button type="button" className="st-primary" disabled={busy || invalid} onClick={() => onSave({ ...draft, ...(draft.hours !== undefined ? { hours: parseHours(hours) } : {}) })}>{busy ? 'Saving…' : 'Save rule'}</button></div>
  </section>;
}

function show(key: string, value: any, data: Data): string {
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (value === null || value === undefined) return 'general colours';
  if (key === 'hours') return value.map(hoursLabel).join(', ');
  if (key === 'share' || key === 'share_default') return value.map((item: string) => SHARES.find(([id]) => id === item)?.[1].toLowerCase()).join(', ') || 'nobody';
  if (key === 'watch_from') return [value.team && 'team', value.clients && 'clients', ...value.roles.map((id: number) => data.roles.find(role => role.id === id)?.name), ...value.users.map((id: number) => data.users.find(user => user.id === id)?.name)].filter(Boolean).join(', ') || 'nobody';
  if (key === 'ring') return value.join(' → ');
  return String(value);
}

function Check({ data }: { data: Data }) {
  const [id, setId] = useState('');
  const [result, setResult] = useState<{ values: Permissions; sources: Record<string, string> } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    setResult(null); setError('');
    if (!id) return;
    let active = true;
    workspaceRequest(`stories/settings/check/${id}`).then(value => { if (active) setResult(value); }).catch(reason => { if (active) setError(message(reason)); });
    return () => { active = false; };
  }, [id, data]);
  return <section className="st-card"><h2>Check a person</h2><p className="st-hint">See what someone can really do, and which rule decides it.</p>
    <select aria-label="Person to check" value={id} onChange={event => setId(event.target.value)}><option value="">Choose a person…</option>{data.users.map(user => <option key={user.id} value={user.id}>{user.name}{user.client ? ' (client)' : ''}</option>)}</select>
    {error && <p className="st-error" role="alert">{error}</p>}
    {result && <dl className="st-check">{Object.keys(LABELS).map(key => <div key={key}><dt>{LABELS[key]}</dt><dd>{show(key, result.values[key], data)}</dd><dd>{result.sources[key]}</dd></div>)}</dl>}
  </section>;
}

function Colors({ value, label, onChange }: { value: string[]; label: string; onChange: (value: string[]) => void }) {
  return <span className="st-colors"><i style={{ background: value.length > 1 ? `linear-gradient(135deg, ${value.join(',')})` : value[0] }} />{value.map((color, index) => <input key={index} type="color" value={color} aria-label={`${label} ${index + 1}`} onChange={event => onChange(value.map((item, position) => (position === index ? event.target.value : item)))} />)}</span>;
}

function GeneralCard({ value, busy, onSave }: { value: General; busy: boolean; onSave: (value: General) => void }) {
  const [draft, setDraft] = useState(value);
  const [hours, setHours] = useState(value.hours.join(', '));
  const [emojis, setEmojis] = useState(value.emojis.join(' '));
  const set = (change: Partial<General>) => setDraft(current => ({ ...current, ...change }));
  const list = [...new Set(emojis.trim().split(/\s+/).filter(Boolean))];
  return <section className="st-card"><h2>General</h2>
    <label className="st-check-row"><input type="checkbox" checked={draft.enabled} onChange={event => set({ enabled: event.target.checked })} /><span>Stories are on<small>Off hides stories from everyone. Nothing is deleted.</small></span></label>
    <label className="st-check-row"><input type="checkbox" checked={draft.clients_see_clients} onChange={event => set({ clients_see_clients: event.target.checked })} /><span>Clients see other clients' stories</span></label>
    {draft.clients_see_clients && <p className="st-warn">Your clients will see each other's names, photos and stories.</p>}
    <div className="st-grid">
      <label><span>Seconds for a photo or text</span><input type="number" min={2} max={30} value={draft.photo_seconds || ''} onChange={event => set({ photo_seconds: Number(event.target.value) })} /></label>
      <label><span>Longest custom time (hours)</span><input type="number" min={1} max={720} value={draft.max_hours || ''} onChange={event => set({ max_hours: Number(event.target.value) })} /></label>
      <label><span>Suggested times for new rules (hours)</span><input value={hours} onChange={event => setHours(event.target.value)} /></label>
      <label><span>Emoji, separated by spaces</span><input value={emojis} onChange={event => setEmojis(event.target.value)} /></label>
      <div><span>Ring: new story</span><Colors label="New story colour" value={draft.ring_new} onChange={ring_new => set({ ring_new })} /></div>
      <div><span>Ring: shared with clients</span><Colors label="Client story colour" value={draft.ring_clients} onChange={ring_clients => set({ ring_clients })} /></div>
      <div><span>Ring: seen</span><Colors label="Seen colour" value={[draft.ring_seen]} onChange={([ring_seen]) => set({ ring_seen })} /></div>
    </div>
    <div className="st-actions"><button type="button" className="st-primary" disabled={busy || !parseHours(hours).length || !list.length} onClick={() => onSave({ ...draft, hours: parseHours(hours), emojis: list })}>{busy ? 'Saving…' : 'Save settings'}</button></div>
  </section>;
}
