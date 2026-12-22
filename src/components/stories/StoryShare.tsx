import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { workspaceRequest } from '../../lib/workspace-request';
import { hoursLabel, message, type Audience, type Feed } from './stories';

export type Choice = { id: number; name: string; avatar?: string | null; client?: boolean };

export function Face({ person, size = 32 }: { person: { name: string; avatar?: string | null }; size?: number }) {
  return <span className="st-face" style={{ width: size, height: size, fontSize: size * .4 }}>{person.avatar ? <img src={person.avatar} alt="" loading="lazy" decoding="async" /> : person.name.slice(0, 1).toUpperCase()}</span>;
}

export function Picker({ label, choices, value, onChange }: { label: string; choices: Choice[]; value: number[]; onChange: (value: number[]) => void }) {
  const [query, setQuery] = useState('');
  const chosen = new Set(value);
  const shown = choices.filter(choice => choice.name.toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => Number(chosen.has(b.id)) - Number(chosen.has(a.id)));
  return <fieldset className="st-picker"><legend>{label}{value.length > 0 && ` · ${value.length} chosen`}</legend>
    {choices.length > 8 && <label className="st-search"><Search size={16} aria-hidden="true" /><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search" aria-label={`Search ${label.toLowerCase()}`} /></label>}
    <div className="st-picker-list">{shown.map(choice => <label key={choice.id}><input type="checkbox" checked={chosen.has(choice.id)} onChange={event => onChange(event.target.checked ? [...value, choice.id] : value.filter(id => id !== choice.id))} />
      {choice.avatar !== undefined && <Face person={choice} size={28} />}<span dir="auto">{choice.name}</span>{choice.client && <small>Client</small>}</label>)}
      {!shown.length && <p>No matches.</p>}</div>
  </fieldset>;
}

export function ShareFields({ feed, audience, onAudience, hours, onHours, keepTime }: { feed: Feed; audience: Audience; onAudience: (value: Audience) => void; hours: number | null; onHours: (value: number | null) => void; keepTime?: string }) {
  const { can, settings } = feed;
  const [options, setOptions] = useState<{ users: Choice[]; roles: Choice[] } | null>(null);
  const [error, setError] = useState('');
  const [picking, setPicking] = useState(audience.users.length > 0 || audience.roles.length > 0);
  const [custom, setCustom] = useState(hours !== null && !can.hours.includes(hours));
  const canPick = can.share.includes('users') || can.share.includes('roles');
  useEffect(() => {
    if (!picking || options) return;
    let active = true;
    workspaceRequest('stories/options').then(data => { if (active) setOptions(data); }).catch(reason => { if (active) setError(message(reason)); });
    return () => { active = false; };
  }, [picking, options]);
  const chip = (label: string, on: boolean, toggle: () => void) => <button key={label} type="button" className="st-chip" aria-pressed={on} onClick={toggle}>{label}</button>;
  const clientReach = audience.clients || audience.users.some(id => options?.users.find(user => user.id === id)?.client);

  return <>
    <div className="st-field"><h3>Who can see it</h3>
      <div className="st-chips">
        {can.share.includes('team') && chip('Team', audience.team, () => onAudience({ ...audience, team: !audience.team }))}
        {can.share.includes('clients') && chip('All clients', audience.clients, () => onAudience({ ...audience, clients: !audience.clients }))}
        {canPick && chip('Choose people', picking, () => { if (picking) onAudience({ ...audience, users: [], roles: [] }); setPicking(!picking); })}
      </div>
      {clientReach && <p className="st-warn">Clients will see this story.</p>}
      {picking && error && <p className="st-error" role="alert">{error}</p>}
      {picking && !error && !options && <p className="st-hint">Loading people…</p>}
      {picking && options && <>
        {options.roles.length > 0 && <Picker label="Roles" choices={options.roles} value={audience.roles} onChange={roles => onAudience({ ...audience, roles })} />}
        {options.users.length > 0 && <Picker label="People" choices={options.users} value={audience.users} onChange={users => onAudience({ ...audience, users })} />}
      </>}
    </div>
    <div className="st-field"><h3>{keepTime ? 'Time left' : 'How long it stays'}</h3>
      <div className="st-chips">
        {keepTime && chip(keepTime, hours === null, () => { setCustom(false); onHours(null); })}
        {can.hours.map(value => chip(hoursLabel(value), !custom && hours === value, () => { setCustom(false); onHours(value); }))}
        {can.custom_hours && chip('Custom', custom, () => { setCustom(true); onHours(hours ?? 12); })}
      </div>
      {custom && <label className="st-inline">Hours <input type="number" inputMode="numeric" min={1} max={settings.max_hours} value={hours || ''} onChange={event => onHours(Math.min(settings.max_hours, Math.max(0, Math.floor(Number(event.target.value)))))} /><small>up to {hoursLabel(settings.max_hours)}</small></label>}
    </div>
  </>;
}
