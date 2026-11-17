import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { calendarPanel, calendarRow } from './calendarMotion';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, UsersRound, UserRound, X } from 'lucide-react';

type Model = { modelId: string; displayName: string };
type Client = { id: string; name: string; source?: string; logo?: string };
export function ChatSettings({ models, modelId, onModelChange, clients, clientId, onClientChange, refreshClients, needsClient = false }: {
  models: Model[]; modelId: string; onModelChange: (id: string) => void; clients: Client[]; clientId: string; onClientChange: (id: string) => void; refreshClients: () => Promise<void>; needsClient?: boolean;
}) {
  const reduced = useReducedMotion();
  const selectedClient = clients.find(client => client.id === clientId);
  const [failedLogo, setFailedLogo] = useState('');
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const [panelStyle, setPanelStyle] = useState<React.CSSProperties>({ visibility: 'hidden' });
  useLayoutEffect(() => {
    if (!open) return;
    const position = () => {
      const rect = button.current?.getBoundingClientRect();
      if (!rect) return;
      const viewport = window.visualViewport;
      const leftEdge = viewport?.offsetLeft ?? 0;
      const topEdge = viewport?.offsetTop ?? 0;
      const viewportWidth = viewport?.width ?? window.innerWidth;
      const viewportHeight = viewport?.height ?? window.innerHeight;
      const width = Math.max(0, Math.min(300, viewportWidth * 0.8, viewportWidth - 24));
      const left = Math.max(leftEdge + 12, Math.min(rect.right - width, leftEdge + viewportWidth - width - 12));
      const above = rect.top - topEdge - 12;
      const below = topEdge + viewportHeight - rect.bottom - 12;
      const opensUp = above >= Math.min(280, below);
      const available = Math.max(80, Math.min((opensUp ? above : below) - 8, viewportHeight * 0.5, 360));
      setPanelStyle({ position: 'fixed', left, width, maxHeight: available, ...(opensUp ? { bottom: window.innerHeight - rect.top + 8 } : { top: rect.bottom + 8 }), zIndex: 100 });
    };
    position();
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    window.visualViewport?.addEventListener('resize', position);
    window.visualViewport?.addEventListener('scroll', position);
    return () => { window.removeEventListener('resize', position); window.removeEventListener('scroll', position, true); window.visualViewport?.removeEventListener('resize', position); window.visualViewport?.removeEventListener('scroll', position); };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node) && !panel.current?.contains(event.target as Node)) { setOpen(false); } };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape); };
  }, [open]);
  return <div ref={root} className="relative shrink-0">
    <button ref={button} type="button" aria-label={clientId ? 'Selected client: ' + (clients.find(client => client.id === clientId)?.name || clientId) : 'Select client'} aria-expanded={open} aria-controls="ai-chat-settings" aria-describedby={needsClient ? "ai-client-required" : undefined} data-client-required={needsClient || undefined} onClick={() => { const next = !open; setOpen(next); setError(''); if (next) void refreshClients().catch(() => setError('Could not refresh clients.')); }} className="flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-[var(--ui-color-51bf92e542,#1a1a1a)] px-3 text-xs text-zinc-300 transition hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-amber-200"><span className="flex h-5 w-5 shrink-0 items-center justify-center">{selectedClient?.logo && failedLogo !== selectedClient.logo ? <img src={selectedClient.logo} alt="" className="h-full w-full object-contain" onError={() => setFailedLogo(selectedClient.logo!)}/> : <UsersRound size={16} aria-hidden="true"/>}</span><span className="max-w-[9rem] truncate">{selectedClient?.name || 'Select client'}</span><ChevronDown size={14} style={{ transform: open ? 'rotate(180deg)' : undefined, transition: reduced ? 'none' : 'transform 120ms ease-out' }}/></button>
    {createPortal(<AnimatePresence initial={false}>{open && <motion.section key="client-picker" {...(reduced ? {} : calendarPanel)} ref={panel} id="ai-chat-settings" aria-label="Chat settings" style={panelStyle} className="box-border overflow-y-auto rounded-2xl border border-white/10 bg-[var(--ui-color-51bf92e542,#1a1a1a)] p-4 text-left text-sm shadow-[0_20px_60px_rgba(0,0,0,.45)] sm:p-5" data-ui-aria-label="copy-09a4018dd73b">
      <div className="space-y-4"><div><div className="mb-2 flex items-center justify-between gap-2"><span id="ai-client-label" className="text-xs font-medium text-zinc-300">Clients</span></div><div className="relative"><div id="ai-client" className="ai-client-logo-list" role="group" aria-labelledby="ai-client-label">{clients.map(client => <motion.button {...(reduced ? {} : calendarRow)} layout="position" key={client.id} type="button" aria-pressed={clientId === client.id} onClick={() => { onClientChange(client.id); setOpen(false); }} className="ai-client-logo-option">{client.logo ? <img src={client.logo} alt="" onError={e => { e.currentTarget.style.visibility = 'hidden'; }}/> : <span className="ai-client-logo-fallback" aria-hidden="true"><UserRound size={18}/></span>}<span>{client.name}</span>{clientId === client.id && <Check size={15}/>}</motion.button>)}</div></div></div>
      {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}</div>
    </motion.section>}</AnimatePresence>, document.body)}
  </div>;
}
