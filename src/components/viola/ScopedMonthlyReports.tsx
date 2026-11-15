import { useEffect, useState } from 'react';

type ReportPost = { date?: string; platform?: string; type?: string; url?: string };
type Report = { id: string; name: string; posts: ReportPost[]; excludedPostUrls: string[] };
const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit' });
const postDate = (date?: string) => date && Number.isFinite(Date.parse(date)) ? dateFormat.format(new Date(date)) : '';

export function ScopedMonthlyReports({ canExport }: { canExport: boolean }) {
  const [reports, setReports] = useState<Report[]>([]);
  const [clientId, setClientId] = useState('');
  const [month, setMonth] = useState(dateFormat.format(new Date()).slice(0, 7));
  const [status, setStatus] = useState('Loading reports…');
  useEffect(() => {
    const request = new AbortController();
    fetch('/monthly-report/api/scoped-reports', { signal: request.signal }).then(async response => {
      if (!response.ok) throw new Error('Could not load reports.');
      const data = await response.json();
      setReports(data.reports);
      setClientId(data.reports[0]?.id || '');
      setStatus(data.reports.length ? '' : 'No reports are linked to your clients yet. Ask your admin to link them.');
    }).catch(() => { if (!request.signal.aborted) setStatus('Could not load reports. Please try again.'); });
    return () => request.abort();
  }, []);
  const report = reports.find(entry => entry.id === clientId);
  const posts = report?.posts.filter(post => postDate(post.date).startsWith(month) && !report.excludedPostUrls.includes(post.url || '')) ?? [];
  function download() {
    const csv = (value: string) => '"' + (/^[=+\-@\t\r\n]/.test(value) ? "'" : '') + value.replaceAll('"', '""') + '"';
    const rows = [['Date', 'Platform', 'Type', 'URL'], ...posts.map(post => [postDate(post.date), post.platform ?? '', post.type ?? '', post.url ?? ''])];
    const url = URL.createObjectURL(new Blob([rows.map(row => row.map(csv).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `monthly-report-${month}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <section className="mx-auto w-full max-w-3xl overflow-y-auto px-4 py-6 pb-28">
    {status && <p role="status">{status}</p>}
    {report && <>
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-white/10 p-4">
        <label className="grid gap-1 text-sm">Client<select className="rounded-lg bg-zinc-900 p-2" value={clientId} onChange={event => setClientId(event.target.value)}>{reports.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
        <label className="grid gap-1 text-sm">Month<input className="rounded-lg bg-zinc-900 p-2" type="month" value={month} onChange={event => setMonth(event.target.value)} /></label>
        {canExport && <button type="button" className="rounded-lg bg-white/10 p-2" disabled={!posts.length} onClick={download}>Download CSV</button>}
      </div>
      <p className="my-4 text-sm">{posts.length} published posts</p>
      <ul className="divide-y divide-white/10">{posts.map((post, index) => <li className="flex gap-3 py-2 text-sm" key={index}><span>{postDate(post.date)}</span><span>{post.platform}</span><span>{post.type}</span>{post.url && /^https?:\/\//i.test(post.url) && <a className="ml-auto underline" target="_blank" rel="noreferrer" href={post.url}>View post</a>}</li>)}</ul>
    </>}
  </section>;
}
