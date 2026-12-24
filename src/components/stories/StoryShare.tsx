import { useState } from 'react';
import { Search } from 'lucide-react';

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
