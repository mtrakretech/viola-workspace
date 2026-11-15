import { useEffect, useRef, useState } from 'react';
import { Clapperboard, Globe, LayoutGrid, PenTool, X } from 'lucide-react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';

type Client = { id: string; name: string; logo?: string | null };
const disciplines = [
  { title: 'Brand identity', description: 'Logos, typography and visual systems.', icon: PenTool },
  { title: 'Video production', description: 'Commercial shoots, editing and motion design.', icon: Clapperboard },
  { title: 'Digital experiences', description: 'Web design and creative digital campaigns.', icon: Globe },
];

export function PortfolioDialog({ onClose, canOpenClients }: { onClose: () => void; canOpenClients: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [clients, setClients] = useState<Client[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
    let active = true;
    workspaceRequest('clients').then(data => {
      if (active) setClients(Array.isArray(data.clients) ? data.clients : []);
    }).catch(() => { if (active) setUnavailable(true); });
    return () => { active = false; };
  }, []);
  return <dialog ref={dialog} onClose={onClose} aria-labelledby="portfolio-title" className="workspace-portfolio-dialog">
    <header className="flex items-start justify-between gap-4 border-b border-white/10 p-5 sm:p-6">
      <div className="flex items-start gap-3"><span className="profile-action-icon"><LayoutGrid size={18} /></span><div><h2 id="portfolio-title" className="text-xl font-bold">Portfolio</h2><p className="mt-1 text-sm text-zinc-400">Creative work and client brands at Viola.</p></div></div>
      <button type="button" autoFocus onClick={onClose} aria-label="Close portfolio" className="grid size-10 shrink-0 place-items-center rounded-full bg-white/5 hover:bg-white/10"><X size={20} /></button>
    </header>
    <div className="space-y-6 p-5 sm:p-6">
      <div className="grid gap-3 sm:grid-cols-3">{disciplines.map(({ title, description, icon: Icon }) => <article key={title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"><Icon size={18} className="mb-3 text-[var(--workspace-primary)]" /><h3 className="text-sm font-semibold">{title}</h3><p className="mt-1 text-xs text-zinc-400">{description}</p></article>)}</div>
      <section aria-labelledby="portfolio-clients"><h3 id="portfolio-clients" className="mb-3 text-sm font-semibold">Client brands</h3>
        {unavailable ? <p role="alert" className="text-sm text-zinc-400">Could not load client brands.</p> : clients === null ? <p role="status" className="text-sm text-zinc-400">Loading client brands…</p> : clients.length === 0 ? <p className="text-sm text-zinc-400">No client brands are available to this account.</p> : <ul className="grid gap-2 sm:grid-cols-2">
          {clients.map(client => {
            const content = <>{client.logo && <img src={client.logo} alt="" loading="lazy" width={36} height={36} className="size-9 shrink-0 object-contain" />}<span className="break-words min-w-0">{client.name}</span></>;
            const row = 'flex min-h-14 items-center gap-3 rounded-xl border border-white/10 px-3 py-2 text-sm';
            return <li key={client.id}>{canOpenClients ? <a href={`/clients-calendar/clients/${encodeURIComponent(client.id)}`} target="_blank" rel="noopener" className={row + ' hover:bg-white/5'}>{content}</a> : <div className={row}>{content}</div>}</li>;
          })}
        </ul>}
      </section>
    </div>
  </dialog>;
}
