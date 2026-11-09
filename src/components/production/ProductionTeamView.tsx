import React, { useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, Clock3, MapPin, Users, Video, X } from 'lucide-react';
import { VIOLA_CLIENTS } from '../../data/mockData';
import { INITIAL_SHOOTS } from '../../data/rolesData';
import { ShootProductionItem } from '../../types/roles';

const formatShootDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric',
});

export const ProductionTeamView: React.FC = () => {
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

  const shootsByClient = useMemo(() => INITIAL_SHOOTS.reduce<Record<string, ShootProductionItem[]>>((acc, shoot) => {
    acc[shoot.clientId] = [...(acc[shoot.clientId] || []), shoot];
    return acc;
  }, {}), []);

  const selectedClient = VIOLA_CLIENTS.find((client) => client.id === selectedClientId);
  const selectedClientShoots = selectedClientId ? shootsByClient[selectedClientId] || [] : [];
  const upcomingShoots = [...INITIAL_SHOOTS].sort((a, b) => a.date.localeCompare(b.date));
  const crewCount = new Set(INITIAL_SHOOTS.flatMap((shoot) => shoot.assignedCrew.map((person) => person.name))).size;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[var(--ui-color-0345b83006,#0A0A0B)] text-zinc-100 pb-28">
      <div className="mx-auto max-w-[1500px] space-y-8 px-4 py-6 sm:px-8 sm:py-8">
        <header className="flex flex-col gap-5 border-b border-white/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl" data-ui-copy="copy-fe45dbc7fe4d">Production Team</h1>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:min-w-[290px]">
            <div className="rounded-2xl border border-white/10 bg-[var(--ui-color-f79501f0c5,#15121c)] px-4 py-3">
              <p className="font-mono text-2xl font-bold text-[var(--workspace-primary,#f4e8be)]">{upcomingShoots.length}</p>
              <p className="text-[11px] text-zinc-400" data-ui-copy="copy-3d62f5e5d427">Scheduled shoots</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[var(--ui-color-f79501f0c5,#15121c)] px-4 py-3">
              <p className="font-mono text-2xl font-bold text-[var(--workspace-primary,#f4e8be)]">{crewCount}</p>
              <p className="text-[11px] text-zinc-400" data-ui-copy="copy-8fecba33137a">Crew assigned</p>
            </div>
          </div>
        </header>

        <section aria-label="Production clients" className="space-y-4" data-ui-aria-label="copy-b04ae7feb0ed">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {VIOLA_CLIENTS.map((client) => {
              const shoots = shootsByClient[client.id] || [];
              const reels = client.package?.summary?.match(/(\d+)\s*Reels?/i)?.[1] || '0';
              return (
                <article key={client.id} className="flex min-h-40 flex-col justify-between rounded-2xl border border-white/[0.08] bg-[var(--ui-color-ec9477858f,#11131b)] p-4 transition-colors hover:border-[var(--workspace-primary,#f4e8be)]/20">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[var(--ui-color-b156781647,#1a2030)]">
                      {client.logo || client.avatar ? <img src={client.logo || client.avatar} alt="" className="h-full w-full object-cover" /> : <Video size={18} className="text-zinc-500" />}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold">{client.name}</h3>
                      <p className="mt-1 truncate text-[10px] text-zinc-500">{client.industry}</p>
                    </div>
                  </div>
                  <div className="mt-5 flex items-center justify-between gap-3">
                    <div className="text-[10px] leading-relaxed text-zinc-400">
                      <p>{reels} {Number(reels) === 1 ? <span data-ui-copy="copy-432e5ade843f">{"reel"}</span> : <span data-ui-copy="copy-88655e6619ad">{"reels"}</span>} · {shoots.length}<span data-ui-copy="copy-0c4cb2fef048">recording </span>{shoots.length === 1 ? <span data-ui-copy="copy-20c699c6ce18">{"date"}</span> : <span data-ui-copy="copy-98915596774b">{"dates"}</span>}<span data-ui-copy="copy-d11b769201c7">in range</span></p>
                      <p>{shoots.length}<span data-ui-copy="copy-ee1cebe3d1d2">named </span>{shoots.length === 1 ? <span data-ui-copy="copy-9c03b401f91f">{"shoot"}</span> : <span data-ui-copy="copy-5c9a4957fa36">{"shoots"}</span>}</p>
                    </div>
                    <button onClick={() => setSelectedClientId(client.id)} className="shrink-0 text-[10px] font-semibold text-[var(--workspace-primary,#f4e8be)] hover:text-white" data-ui-copy="copy-41b9ff7e9331">Open tracker →</button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      {selectedClient && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setSelectedClientId(null)}>
          <section role="dialog" aria-modal="true" aria-labelledby="client-tracker-heading" onClick={(event) => event.stopPropagation()} className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-white/10 bg-[var(--ui-color-ca89e549de,#12101a)] p-5 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 overflow-hidden rounded-xl border border-white/10 bg-[var(--ui-color-b156781647,#1a2030)]">{(selectedClient.logo || selectedClient.avatar) && <img src={selectedClient.logo || selectedClient.avatar} alt="" className="h-full w-full object-cover" />}</div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-[var(--workspace-primary,#f4e8be)]" data-ui-copy="copy-77d9333aba85">Production tracker</p>
                  <h2 id="client-tracker-heading" className="mt-1 text-lg font-bold">{selectedClient.name}</h2>
                </div>
              </div>
              <button onClick={() => setSelectedClientId(null)} aria-label="Close tracker" className="rounded-full p-2 text-zinc-400 hover:bg-white/10 hover:text-white" data-ui-aria-label="copy-a2059466bf15"><X size={18} /></button>
            </div>
            {selectedClientShoots.length ? <div className="mt-6 space-y-3">{selectedClientShoots.map((shoot) => (
              <article key={shoot.id} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="flex items-start justify-between gap-3"><h3 className="text-sm font-semibold">{shoot.title}</h3><span className="text-[10px] text-[var(--workspace-primary,#f4e8be)]">{shoot.status}</span></div>
                <p className="mt-2 text-xs text-zinc-400">{formatShootDate(shoot.date)} · {shoot.callTime}–{shoot.wrapTime}</p>
                <p className="mt-1 text-xs text-zinc-500">{shoot.location}</p>
                <div className="mt-4 border-t border-white/[0.07] pt-3"><p className="text-[10px] uppercase tracking-wider text-zinc-500" data-ui-copy="copy-0ff36e3105d3">Assigned crew</p><div className="mt-2 flex flex-wrap gap-2">{shoot.assignedCrew.map((person) => <span key={person.name} className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[10px] text-zinc-300">{person.name}</span>)}</div></div>
              </article>
            ))}</div> : <p className="mt-6 rounded-2xl border border-white/10 bg-black/20 px-4 py-8 text-center text-sm text-zinc-400" data-ui-copy="copy-0e75e00af766">No recording dates in the selected range for this client.</p>}
          </section>
        </div>
      )}
    </div>
  );
};
