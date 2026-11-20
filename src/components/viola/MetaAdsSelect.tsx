import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

export type MetaAdsOption = { value: string; label: string; detail?: string; image?: string | null; icon?: ReactNode };
export function MetaAdsSelect({label, value, options, onChange, disabled, searchable = false}: {label: string; value: string; options: MetaAdsOption[]; onChange: (value: string) => void; disabled?: boolean; searchable?: boolean}) {
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  const [query, setQuery] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const reduced = useReducedMotion();
  const selected = options.find(option => option.value === value);
  const shown = options.filter(option => `${option.label} ${option.detail || ''}`.toLowerCase().includes(query.toLowerCase()));
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  function visual(option?: MetaAdsOption) {
    return option?.image ? <img src={option.image} alt="" className="meta-ads-client-logo" onError={event => { event.currentTarget.style.display = 'none'; }} /> : option?.icon;
  }
  return <div ref={root} className="meta-ads-select" onBlur={event => {if (!event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false);}} onKeyDown={event => {
    if (event.key === 'Escape') {event.stopPropagation(); setOpen(false); trigger.current?.focus();}
    if (open && ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const buttons = Array.from(root.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') || []);
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    }
  }}>
    <button ref={trigger} type="button" className="meta-ads-select-trigger" aria-label={label} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined} disabled={disabled} onClick={() => {
      const bounds = trigger.current?.getBoundingClientRect();
      const panel = root.current?.closest('[role="dialog"]')?.getBoundingClientRect();
      setAbove(Boolean(bounds && (panel?.bottom ?? window.innerHeight) - bounds.bottom < 350 && bounds.top - (panel?.top ?? 0) > 350));
      setOpen(!open); setQuery('');
    }}>
      {visual(selected)}<span className="min-w-0 flex-1 text-left truncate">{selected?.label || label}</span><ChevronDown size={16} className={open ? 'rotate-180 transition-transform' : 'transition-transform'}/>
    </button>
    <AnimatePresence>{open && <motion.div className={"meta-ads-select-menu" + (above ? " meta-ads-select-menu-above" : "")} initial={{opacity: 0, y: reduced ? 0 : -5}} animate={{opacity: 1, y: 0}} exit={{opacity: 0}} transition={{duration: reduced ? 0 : .15}}>
      {searchable && <label className="meta-ads-select-search"><Search size={16}/><input autoFocus aria-label={`Search ${label.toLowerCase()}`} placeholder="Search clients…" value={query} onChange={event => setQuery(event.target.value)}/></label>}
      <div id={id} role="listbox" aria-label={label} className="meta-ads-select-options">{shown.map(option => <button type="button" role="option" aria-selected={option.value === value} key={option.value} onClick={() => {onChange(option.value); setOpen(false); trigger.current?.focus();}}>
        {visual(option)}<span className="min-w-0 flex-1"><span className="block truncate">{option.label}</span>{option.detail && <small className="block truncate text-zinc-500">{option.detail}</small>}</span>{option.value === value && <Check size={16}/>}
      </button>)}{!shown.length && <p className="p-4 text-sm text-zinc-500">No matches found.</p>}</div>
    </motion.div>}</AnimatePresence>
  </div>;
}
