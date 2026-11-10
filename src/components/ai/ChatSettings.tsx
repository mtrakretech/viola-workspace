import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, SlidersHorizontal, UserRound, X } from 'lucide-react';
import { ModelPicker } from './ModelPicker';

type Model = { modelId: string; displayName: string };
type Client = { id: string; name: string; source?: string; logo?: string };
export function ChatSettings({ models, modelId, onModelChange, clients, clientId, onClientChange, onClientCreated, refreshClients, canCreate }: {
  models: Model[]; modelId: string; onModelChange: (id: string) => void; clients: Client[]; clientId: string; onClientChange: (id: string) => void; onClientCreated: (client: Client) => void; refreshClients: () => Promise<void>; canCreate: boolean;
}) {
  const selectedClient = clients.find(client => client.id === clientId);
  const [failedLogo, setFailedLogo] = useState('');
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) { setOpen(false); setAdding(false); } };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); setAdding(false); button.current?.focus(); } };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape); };
  }, [open]);
  const create = async () => {
    setError(''); setLoading(true);
    try {
      const response = await fetch('/api/clients', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to add client.');
      onClientCreated(data.client); setName(''); setAdding(false);
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to add client.'); } finally { setLoading(false); }
  };
  return <div ref={root} className="relative shrink-0">
    <button ref={button} type="button" aria-label={clientId ? 'Selected client: ' + (clients.find(client => client.id === clientId)?.name || clientId) : 'Select client'} aria-expanded={open} aria-controls="ai-chat-settings" onClick={() => { const next = !open; setOpen(next); setError(''); if (next) void refreshClients().catch(() => setError('Could not refresh clients.')); }} className="flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-[var(--ui-color-51bf92e542,#17171d)] px-3 text-xs text-zinc-300 transition hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-200"><span className="flex h-5 w-5 shrink-0 items-center justify-center">{selectedClient?.logo && failedLogo !== selectedClient.logo ? <img src={selectedClient.logo} alt="" className="h-full w-full object-contain" onError={() => setFailedLogo(selectedClient.logo!)}/> : <SlidersHorizontal size={15}/>}</span><span className="max-w-[9rem] truncate">{selectedClient?.name || 'Select client'}</span><ChevronDown size={14}/></button>
    {open && <section id="ai-chat-settings" aria-label="Chat settings" className="fixed left-4 right-4 top-28 z-40  rounded-2xl border border-white/10 bg-[var(--ui-color-51bf92e542,#17171d)] p-4 text-left shadow-[0_20px_60px_rgba(0,0,0,.45)] sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:bottom-[calc(100%+8px)] sm:w-[23rem] sm:p-5" data-ui-aria-label="copy-09a4018dd73b">
      <div className="space-y-4"><div><div className="mb-2 flex items-center justify-between gap-2"><label htmlFor="ai-client" className="text-xs font-medium text-zinc-300" data-ui-copy="copy-bbcdf271217a">Client context</label>{canCreate && !adding && <button type="button" onClick={() => { setAdding(true); setError(''); }} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--workspace-primary,#f4e8be)] hover:text-white"><Plus size={14}/><span data-ui-copy="copy-feb4ad54de30">Add client</span></button>}</div><div className="relative"><div id="ai-client" className="ai-client-logo-list" aria-label="Client context">{clients.map(client => <button key={client.id} type="button" aria-pressed={clientId === client.id} onClick={() => { onClientChange(client.id); setOpen(false); }} className="ai-client-logo-option">{client.logo ? <img src={client.logo} alt="" onError={e => { e.currentTarget.style.visibility = 'hidden'; }}/> : <span className="ai-client-logo-fallback" aria-hidden="true"><UserRound size={18}/></span>}<span>{client.name}</span>{clientId === client.id && <Check size={15}/>}</button>)}</div></div><p className="mt-2 text-xs text-zinc-500">{clientId.startsWith('workspace:') ? <span data-ui-copy="copy-a0baab89da6d">{"Workspace context is sent with your next message. Client memory is available for AI clients only."}</span> : clientId ? <span data-ui-copy="copy-2e06f2a43d20">{"This client’s context will be used in your next message."}</span> : <span data-ui-copy="copy-ebae58dc80e4">{"Select a client to use its context and save notes."}</span>}</p></div>
      {adding && <div className="space-y-2 rounded-xl border border-white/10 bg-black/20 p-3"><label htmlFor="new-chat-client" className="block text-xs font-medium text-zinc-300" data-ui-copy="copy-2e9f20182919">Client name</label><input id="new-chat-client" autoFocus required minLength={2} maxLength={100} value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Smart City" className="h-10 w-full rounded-lg border border-white/10 bg-[var(--ui-color-26d35c171f,#101015)] px-3 text-sm text-white outline-none focus:border-[var(--workspace-primary,#f4e8be)]/50" data-ui-placeholder="copy-1db0862a6c4c"/><div className="flex justify-end gap-2"><button type="button" onClick={() => { setAdding(false); setError(''); }} className="rounded-lg px-3 py-2 text-xs text-zinc-400" data-ui-copy="copy-326d9b6c3786">Cancel</button><button type="button" onClick={() => void create()} disabled={loading || name.trim().length < 2} className="inline-flex items-center gap-1 rounded-lg bg-[var(--workspace-primary,#f4e8be)] px-3 py-2 text-xs font-semibold text-zinc-950 disabled:opacity-40"><Check size={14}/>{loading ? <span data-ui-copy="copy-6916072856ae">{"Adding…"}</span> : <span data-ui-copy="copy-e0c6a98d78d0">{"Add client"}</span>}</button></div></div>}{error && <p role="alert" className="text-xs text-rose-300">{error}</p>}</div>
    </section>}
  </div>;
}
