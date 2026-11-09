import React from 'react';
import { ChevronDown } from 'lucide-react';
import { useSessionNavigation } from '../../hooks/useSessionNavigation';
import Users from './admin/Users';
import Models from './admin/Models';
import Memory from './admin/Memory';
import Clients from './admin/Clients';
import Usage from './admin/Usage';
import Settings from './admin/Settings';
const sections = [{ id: 'users', label: 'Users & access', component: Users }, { id: 'models', label: 'Models', component: Models }, { id: 'memory', label: 'Memory', component: Memory }, { id: 'clients', label: 'Clients', component: Clients }, { id: 'usage', label: 'Usage', component: Usage }, { id: 'settings', label: 'Settings', component: Settings }];
export function Administration() {
  const [selected, setSelected] = useSessionNavigation<string>('viola_ai_admin_section', 'users', ['users', 'models', 'memory', 'clients', 'usage', 'settings']);
  const Page = sections.find(s => s.id === selected)!.component;
  return <div className="flex min-h-0 flex-1 flex-col"><header className="border-b border-white/10 px-4 pt-4 sm:px-6"><h2 className="text-lg font-bold" data-ui-copy="copy-c7944e2ea4cf">AI administration</h2><p className="mt-1 text-xs text-zinc-400" data-ui-copy="copy-2fb525f33fe5">Manage access, models, memory and settings</p><div className="relative mt-3 pb-3 sm:hidden"><label htmlFor="ai-admin-section" className="sr-only" data-ui-copy="copy-969024536683">Administration section</label><select id="ai-admin-section" value={selected} onChange={e => setSelected(e.target.value)} className="h-10 w-full appearance-none rounded-xl border border-white/10 bg-[var(--ui-color-51bf92e542,#17171d)] pl-3 pr-10 text-sm text-zinc-100 [color-scheme:dark]">{sections.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select><ChevronDown aria-hidden="true" size={16} className="pointer-events-none absolute right-3 top-3 text-zinc-400"/></div><nav aria-label="AI administration" className="mt-3 hidden gap-1 overflow-x-auto sm:flex" data-ui-aria-label="copy-978266b16e0d">{sections.map(s => <button key={s.id} onClick={() => setSelected(s.id)} aria-current={selected === s.id ? 'page' : undefined} className={`shrink-0 border-b-2 px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-amber-200 ${selected === s.id ? 'border-[var(--workspace-primary,#f4e8be)] text-[var(--workspace-primary,#f4e8be)]' : 'border-transparent text-zinc-400 hover:text-white'}`}><span data-ui-label={s.label}>{s.label}</span></button>)}</nav></header><div className="ai-admin min-h-0 flex-1 overflow-auto"><Page /></div></div>;
}
