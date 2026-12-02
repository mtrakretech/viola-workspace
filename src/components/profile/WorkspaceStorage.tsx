import { HardDrive } from 'lucide-react';
import { useState } from 'react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';

type Report = { measuredAt: string; rows: { label: string; bytes: number | null; guidance: string }[] };
function size(bytes: number | null) {
  if (bytes === null) return 'Unavailable';
  const unit = bytes >= 1024 ** 3 ? 3 : bytes >= 1024 ** 2 ? 2 : bytes >= 1024 ? 1 : 0;
  return (bytes / 1024 ** unit).toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' ' + ['B', 'KiB', 'MiB', 'GiB'][unit];
}
export function WorkspaceStorage() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [report, setReport] = useState<Report>();
  async function load() {
    setLoading(true); setError(false);
    try {
      const response = await workspaceRequest('storage');
      if (!response.rows) {
        const estimate = await navigator.storage?.estimate();
        setReport({ measuredAt: new Date().toISOString(), rows: [{ label: 'This browser storage', bytes: estimate?.usage ?? null, guidance: 'Includes this device’s local cache. Private account data stays protected.' }] });
      } else setReport(response);
    }
    catch { setError(true); }
    finally { setLoading(false); }
  }
  return <div>
    <button type="button" className="profile-action profile-action-card" aria-expanded={open} onClick={() => { setOpen(!open); if (!open && !report && !loading) void load(); }}>
      <span className="profile-action-icon"><HardDrive size={18} /></span>
      <span className="profile-action-copy"><strong>Storage &amp; cache</strong><small>Review disk usage and safe cleanup guidance</small></span>
    </button>
    {open && <div className="mt-2 space-y-3 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm">
      <p>Calendar server files only. Databases, hosting backups, other tools and browser cache are not included.</p>
      {loading && <p role="status">Checking storage…</p>}
      {error && <p role="alert">Storage usage could not be loaded.</p>}
      {report && <><dl className="divide-y divide-white/10">{report.rows.map(row => <div key={row.label} className="py-2"><dt className="font-semibold">{row.label}</dt><dd>{size(row.bytes)}</dd><dd className="text-zinc-400">{row.guidance}</dd></div>)}</dl><p>Measured {new Date(report.measuredAt).toLocaleString()}. Cached for five minutes.</p></>}
      <button type="button" disabled={loading} className="rounded-lg border border-white/20 px-3 py-2" onClick={() => void load()}>Check usage</button>
    </div>}
  </div>;
}
