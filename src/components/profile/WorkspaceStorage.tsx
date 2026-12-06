import { HardDrive, FolderLock, FolderOpen, Layers, FileCode, ShieldCheck, ScrollText, RefreshCw, ChevronDown, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { workspaceRequest } from '../calendar/WorkspaceAuth';

type Report = { measuredAt: string; rows: { label: string; bytes: number | null; guidance: string }[] };
const icons: Record<string, LucideIcon> = { 'Private Calendar files': FolderLock, 'Public Calendar files': FolderOpen, 'Application cache': Layers, 'Compiled templates': FileCode, Sessions: ShieldCheck, Logs: ScrollText };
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
  return <div className="profile-storage">
    <button type="button" className="profile-action profile-action-card" aria-expanded={open} aria-controls="profile-storage-report" onClick={() => { setOpen(!open); if (!open && !report && !loading) void load(); }}>
      <span className="profile-action-icon"><HardDrive size={18} /></span>
      <span className="profile-action-copy"><strong>Storage</strong><small>Review disk usage and safe cleanup guidance</small></span>
      <ChevronDown size={16} aria-hidden="true" />
    </button>
    {open && <div id="profile-storage-report" className="storage-report" aria-busy={loading}>
      <div className="storage-report-heading"><span className="storage-row-icon"><HardDrive size={20} aria-hidden="true" /></span><div><h4>{report?.rows[0]?.label === 'This browser storage' ? 'On this device' : 'Calendar storage'}</h4><p>Read-only usage overview</p></div></div>
      <p className="storage-scope">{report?.rows[0]?.label === 'This browser storage' ? 'Local browser cache only. Server storage is restricted to administrators.' : 'Calendar files only. Excludes databases, hosting backups, other tools and browser cache.'}</p>
      {loading && <p role="status">Checking storage…</p>}
      {error && <p role="alert">Storage usage could not be loaded.</p>}
      {report && <><dl className="storage-rows">{report.rows.map(row => { const Icon = icons[row.label] || HardDrive; return <div key={row.label} className="storage-row"><dt><span className="storage-row-icon"><Icon size={18} aria-hidden="true" /></span><span>{row.label.replace(' Calendar', '')}</span></dt><dd className="storage-size">{size(row.bytes)}</dd><dd className="storage-guidance">{row.guidance}</dd></div>; })}</dl><p className="storage-measured">Measured {new Date(report.measuredAt).toLocaleString()}<br />{report.rows[0]?.label === 'This browser storage' ? 'Current device estimate' : 'Refreshes every five minutes'}</p></>}
      <button type="button" disabled={loading} className="storage-refresh" onClick={() => void load()}><RefreshCw size={15} aria-hidden="true" />{loading ? 'Checking…' : 'Check usage'}</button>
    </div>}
  </div>;
}
