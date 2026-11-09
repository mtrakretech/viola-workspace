import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

type Model = { modelId: string; displayName: string };
export function ModelPicker({ models, value, onChange, fullWidth = false }: { models: Model[]; value: string; onChange: (value: string) => void; fullWidth?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const filtered = models.filter(m => `${m.displayName} ${m.modelId}`.toLowerCase().includes(query.toLowerCase()));
  useEffect(() => {
    if (!open) return;
    search.current?.focus();
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => { document.removeEventListener('pointerdown', close); };
  }, [open]);
  return <div ref={root} onKeyDown={event => { if (open && event.key === 'Escape') { event.stopPropagation(); setOpen(false); root.current?.querySelector('button')?.focus(); } }} className="relative min-w-0 max-w-full">
    <button type="button" aria-label={`Model: ${models.find(m => m.modelId === value)?.displayName || 'Select model'}`} aria-haspopup="listbox" aria-expanded={open} onClick={() => { setOpen(!open); setQuery(''); }} className={`flex h-11 min-w-0 items-center justify-between gap-2 rounded-xl border border-white/10 bg-[var(--ui-color-26d35c171f,#101015)] px-3 text-left text-sm text-zinc-100 transition hover:border-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 ${fullWidth ? 'w-full' : 'w-[min(13rem,46vw)]'}`}><span className="min-w-0 truncate">{models.find(m => m.modelId === value)?.displayName || <span data-ui-copy="copy-17a83633bd68">{"Select model"}</span>}</span><ChevronDown size={15} className={`shrink-0 text-zinc-400 transition-transform ${open ? 'rotate-180' : ''}`}/></button>
    {open && <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-[min(22rem,calc(100vw-3rem))] overflow-hidden rounded-2xl border border-white/10 bg-[var(--ui-color-c4f197bf31,#1a1a20)] shadow-2xl"><label className="flex items-center gap-2 border-b border-white/10 px-3 text-zinc-400"><Search size={16}/><input ref={search} aria-label="Search models" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search models" className="h-11 w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-500" data-ui-placeholder="copy-19603a82a5e1" data-ui-aria-label="copy-3b6ba8ad2b3a"/></label><div role="listbox" aria-label="Models" className="max-h-[min(50vh,24rem)] overflow-y-auto overscroll-contain p-1" data-ui-aria-label="copy-93433facc15d">{filtered.length ? filtered.map(m => <button type="button" role="option" aria-selected={m.modelId === value} key={m.modelId} onClick={() => { onChange(m.modelId); setOpen(false); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-zinc-200 hover:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-none"><span className="min-w-0 flex-1"><span className="block truncate">{m.displayName}</span><span className="block truncate text-xs text-zinc-500">{m.modelId}</span></span>{m.modelId === value && <Check size={16} className="shrink-0 text-[var(--workspace-primary,#f4e8be)]"/>}</button>) : <p className="p-4 text-sm text-zinc-400" data-ui-copy="copy-ad985f3ac383">No matching models.</p>}</div></div>}
  </div>;
}
