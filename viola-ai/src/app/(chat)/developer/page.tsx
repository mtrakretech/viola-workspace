'use client';

import { confirmDelete } from '@/lib/confirmDelete';
import { useEffect, useState } from 'react';
import Link from 'next/link';

type Key = { id: string; name: string; prefix: string; scopes: string[]; expiresAt: string | null; revokedAt: string | null };
const scopes = ['chat:read', 'chat:write', 'memory:read', 'memory:write', 'mcp:use', 'admin:read', 'admin:write'];

export default function DeveloperPage() {
  const [keys, setKeys] = useState<Key[]>([]);
  const [name, setName] = useState('My agent');
  const [selected, setSelected] = useState(scopes.slice(0, 5));
  const [neverExpires, setNeverExpires] = useState(false);
  const [created, setCreated] = useState('');
  const [error, setError] = useState('');
  const load = async () => { const response = await fetch('/api/api-keys'); if (response.ok) setKeys((await response.json()).keys); };
  useEffect(() => { load(); }, []);
  const create = async () => {
    setError(''); setCreated('');
    const response = await fetch('/api/api-keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, scopes: selected, neverExpires }) });
    const data = await response.json();
    if (!response.ok) return setError(data.error || 'Key creation failed.');
    setCreated(data.key.value); await load();
  };
  const revoke = async (id: string) => { if (!await confirmDelete("Revoke this API key? Applications using it will lose access.")) return; await fetch(`/api/api-keys?id=${id}`, { method: 'DELETE' }); await load(); };
  return <div className="flex-1 overflow-y-auto bg-[var(--ui-color-99caaa3535,#07060a)] p-4 md:p-6 font-mono text-xs text-white"><div className="mx-auto max-w-3xl space-y-5"><header><Link href="/chat" className="text-viola-400">&lt; CHAT</Link><h1 className="mt-3 text-lg font-bold" data-ui-copy="copy-9331261b5bec">DEVELOPER ACCESS</h1><p className="mt-1 text-muted-foreground" data-ui-copy="copy-3909a9e8f078">Key value appears once. Super-admin scopes control MCP governance access.</p></header>{created && <div className="border border-amber-500/50 bg-amber-950/30 p-3"><p className="mb-2 text-amber-300" data-ui-copy="copy-8943cdfd31ce">Copy now. This value cannot be shown again.</p><code className="break-all text-white">{created}</code></div>}<section className="space-y-3 border border-white/15 bg-[var(--ui-color-8b969826d8,#090810)] p-4"><input value={name} onChange={(event) => setName(event.target.value)} className="w-full border border-white/15 bg-[var(--ui-color-5053fddbe1,#06050a)] p-2" placeholder="Key name" /><div className="flex flex-wrap gap-2">{scopes.map((scope) => <label key={scope} className="flex items-center gap-1 border border-white/15 p-2"><input type="checkbox" checked={selected.includes(scope)} onChange={() => setSelected(selected.includes(scope) ? selected.filter((item) => item !== scope) : [...selected, scope])} />{scope}</label>)}</div><label className="flex items-center gap-2 text-amber-300"><input type="checkbox" checked={neverExpires} onChange={(event) => setNeverExpires(event.target.checked)} />Never expires</label>{error && <p className="text-red-300">{error}</p>}<button onClick={create} className="border border-viola-400 bg-viola-600 px-3 py-2 font-bold" data-ui-copy="copy-50b5bda85e71">CREATE KEY</button></section><section className="space-y-2"><h2 className="font-bold" data-ui-copy="copy-debcb574369e">ACTIVE / REVOKED KEYS</h2>{keys.map((key) => <div key={key.id} className="flex items-center justify-between border border-white/10 bg-[var(--ui-color-8b969826d8,#090810)] p-3"><div><p>{key.name} <span className="text-muted-foreground">{key.prefix}...</span></p><p className="mt-1 text-[10px] text-muted-foreground">{key.scopes.join(', ')} | expires {key.expiresAt ? new Date(key.expiresAt).toISOString().slice(0, 10) : <span data-ui-copy="copy-9187d55b0bbd">{"never"}</span>} {key.revokedAt ? <span data-ui-copy="copy-e987779affd3">{"| REVOKED"}</span> : ''}</p></div>{!key.revokedAt && <button onClick={() => revoke(key.id)} className="border border-red-500/40 px-2 py-1 text-red-300" data-ui-copy="copy-417c6f82b275">REVOKE</button>}</div>)}</section><section className="border border-white/15 bg-[var(--ui-color-8b969826d8,#090810)] p-4"><h2 className="font-bold" data-ui-copy="copy-0bee1e2dad2b">MCP</h2><p className="mt-2 text-muted-foreground">Endpoint: <code>https://ai.violakrd.com/mcp</code></p><p className="mt-1 text-muted-foreground">OpenAPI: <a className="text-viola-400" href="/api/openapi" data-ui-copy="copy-19e50e0994ba">/api/openapi</a></p></section></div></div>;
}
