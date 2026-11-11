import React from 'react';
import { ArrowRight, ChevronsDown, Inbox } from 'lucide-react';

interface HomeDashboardProps {
  onOpenCalendar: () => void;
}

const DAY_TASKS = {
  Yesterday: [
    { client: 'Heaven Super Market', mark: 'e∞', color: '#373737', date: '04/11/2026' },
    { client: 'Shex Kitchen', mark: 'SHE', color: '#2e2e2e', date: '04/11/2026' },
    { client: 'Heaven Ice Cream', mark: 'heaven', color: '#373737', date: '04/11/2026' },
    { client: 'BSmiley London', mark: 'BS', color: '#2e2e2e', date: '04/11/2026' },
    { client: 'Zofia Cafe', mark: 'Z', color: '#38271c', date: '04/11/2026' },
  ],
  Today: [
    { client: 'Bolleria', mark: 'B', color: '#203a2b', date: '05/11/2026' },
    { client: 'Nmlie Restaurant', mark: 'N', color: '#38231f', date: '05/11/2026' },
    { client: 'Cleanify Company', mark: 'C', color: '#2d2d2d', date: '05/11/2026' },
    { client: 'LUPA LUPA 2', mark: 'L2', color: '#3b2433', date: '05/11/2026' },
    { client: 'LUPA LUPA 1', mark: 'L1', color: '#3b2433', date: '05/11/2026' },
  ],
};

const SUMMARY = [
  { value: '5', label: "TODAY'S TASKS" },
  { value: '0', label: 'COMPLETED', tone: 'completed' },
  { value: '5', label: 'PENDING', tone: 'pending' },
  { value: '26', label: 'MONTHLY POSTS' },
];

export const HomeDashboard: React.FC<HomeDashboardProps> = ({ onOpenCalendar }) => (
  <div className="h-full overflow-y-auto bg-[var(--ui-color-b1b2e18351,#0b0b0b)] pb-28 text-slate-100">
    <main className="mx-auto w-full max-w-[1680px] space-y-7 px-4 py-7 sm:px-6 lg:px-8 lg:py-10">
      <header className="flex items-center gap-4 sm:gap-5">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--workspace-primary,#f4e8be)] text-[var(--ui-color-2ab6a0abdf,#3a3020)] sm:h-16 sm:w-16">
          <ChevronsDown size={31} strokeWidth={3} />
        </div>
        <div>
          <h1 className="font-display whitespace-nowrap text-xl font-extrabold tracking-tight text-[var(--workspace-primary)] min-[380px]:text-2xl sm:text-4xl lg:text-5xl" data-ui-copy="copy-7ba527bbbcbb">
            Good Morning, Admin!
          </h1>
          <p className="mt-1 text-base text-slate-400 sm:text-lg" data-ui-copy="copy-99332057d91c">Here's your work overview.</p>
        </div>
      </header>

      <section aria-label="Work summary" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4" data-ui-aria-label="copy-cb014ab854d1">
        {SUMMARY.map((item) => (
          <div
            key={item.label}
            className={`min-h-24 rounded-[24px] border p-4 sm:min-h-32 sm:p-6 ${
              item.tone === 'completed'
                ? 'border-emerald-400/20 bg-gradient-to-br from-emerald-500/[0.12] to-[var(--ui-color-1a088206e4,#181818)]'
                : item.tone === 'pending'
                  ? 'border-red-400/20 bg-gradient-to-br from-red-500/[0.12] to-[var(--ui-color-1a088206e4,#181818)]'
                  : 'border-white/[0.07] bg-[var(--ui-color-1a088206e4,#181818)]'
            }`}
          >
            <p className={`text-3xl font-extrabold tracking-tight sm:text-4xl ${item.tone === 'completed' ? 'text-emerald-300' : item.tone === 'pending' ? 'text-red-300' : 'text-slate-100'}`}>{item.value}</p>
            <p className={`mt-1 whitespace-nowrap text-[10px] font-semibold tracking-[0.04em] sm:text-sm sm:tracking-[0.09em] ${item.tone === 'completed' ? 'text-emerald-200/70' : item.tone === 'pending' ? 'text-red-200/70' : 'text-slate-400'}`} data-ui-label={item.label}>{item.label}</p>
          </div>
        ))}
      </section>

      <section aria-label="Posting schedule" className="grid grid-cols-1 gap-4 xl:grid-cols-3 xl:gap-5" data-ui-aria-label="copy-3a3baa52d76a">
        {(Object.entries(DAY_TASKS) as [keyof typeof DAY_TASKS, typeof DAY_TASKS.Yesterday][]).map(([day, tasks]) => (
          <div key={day} className="rounded-[24px] border border-white/[0.07] bg-[var(--ui-color-1a088206e4,#181818)] p-4 sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className={`text-xl font-bold ${day === 'Today' ? 'text-[var(--workspace-primary)]' : 'text-slate-100'}`}>{day}</h2>
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-amber-400/35 bg-amber-400/10 font-mono text-lg font-bold text-[var(--workspace-primary)]">
                {tasks.length}
              </span>
            </div>
            <div className="space-y-3">
              {tasks.map((task) => (
                <button
                  type="button"
                  key={`${day}-${task.client}`}
                  onClick={onOpenCalendar}
                  className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.07] bg-[var(--ui-color-1e0db969c0,#1d1d1d)] p-3 text-left transition-colors hover:border-amber-300/25 sm:gap-4 sm:p-4"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/[0.06] text-xs font-extrabold text-white" style={{ backgroundColor: task.color }}>
                    {task.mark}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-bold text-slate-100 sm:text-lg">{task.client}</span>
                    <span className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 font-semibold text-[var(--workspace-primary)]" data-ui-copy="copy-11010f6aa467">Post</span>
                      <span className="font-semibold text-slate-400"><span data-ui-copy="copy-93c2964d1373">Scheduled: </span>{task.date}</span>
                    </span>
                  </span>
                  <ArrowRight size={19} className="shrink-0 text-slate-400" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        ))}
        <div className="flex min-h-72 flex-col rounded-[24px] border border-white/[0.07] bg-[var(--ui-color-1a088206e4,#181818)] p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold" data-ui-copy="copy-e508d0aa5501">Tomorrow</h2>
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-amber-400/35 bg-amber-400/10 font-mono text-lg font-bold text-[var(--workspace-primary)]" data-ui-copy="copy-fe586ab043b4">0</span>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-10 text-slate-500">
            <Inbox size={38} strokeWidth={1.8} />
            <p className="text-lg font-semibold" data-ui-copy="copy-b3468a9f6cfa">No tasks tomorrow</p>
          </div>
        </div>
      </section>
    </main>
  </div>
);
