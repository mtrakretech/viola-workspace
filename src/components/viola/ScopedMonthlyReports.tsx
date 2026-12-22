import { onLive } from '../../lib/live';
import { useEffect, useState } from 'react';
import { ArrowUpRight, BarChart3, CalendarDays, Download, Film, Image, Layers, Users } from 'lucide-react';
import { MetaAdsSelect } from './MetaAdsSelect';
import './meta-ads.css';
import './scoped-monthly-reports.css';

import { BackIcon } from '../common/BackIcon';
type ReportPost = { date?: string; platform?: string; type?: string; url?: string };
type Report = { id: string; name: string; posts: ReportPost[]; excludedPostUrls: string[] };
const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit' });
const postDate = (date?: string) => date && Number.isFinite(Date.parse(date)) ? dateFormat.format(new Date(date)) : '';

export function ScopedMonthlyReports({ canExport, onBack, clientAccount = false }: { clientAccount?: boolean; canExport: boolean; onBack: () => void }) {
  const [reports, setReports] = useState<Report[]>([]);
  const [clientId, setClientId] = useState('');
  const [month, setMonth] = useState(dateFormat.format(new Date()).slice(0, 7));
  const [status, setStatus] = useState('Loading reports…');
  useEffect(() => {
    const request = new AbortController();
    const load = () => fetch('/monthly-report/api/scoped-reports', { signal: request.signal }).then(async response => {
      if (!response.ok) throw new Error('Could not load reports.');
      const data = await response.json();
      setReports(data.reports);
      setClientId(current => data.reports.some((entry: Report) => entry.id === current) ? current : data.reports[0]?.id || '');
      setStatus(data.reports.length ? '' : 'No reports are linked to your clients yet. Ask your admin to link them.');
    });
    load().catch(() => { if (!request.signal.aborted) setStatus('Could not load reports. Please try again.'); });
    const stopLive = onLive(['report', 'clients'], () => { load().catch(() => {}); });
    return () => { stopLive(); request.abort(); };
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
  const reels = posts.filter(post => post.type?.toLowerCase() === 'reel').length;
  return <section className="scoped-reports" aria-label="Monthly report">
    <header className="scoped-reports-header">
      <button type="button" className="scoped-reports-back" onClick={onBack} aria-label="Back to tools"><BackIcon size={20}/></button>
      <div><p className="scoped-reports-eyebrow">Client workspace</p><h1>Monthly report</h1><p>Your published content, all in one place.</p></div>
      {canExport && <button type="button" className="scoped-reports-export" disabled={!posts.length} onClick={download}><Download size={17}/>Download CSV</button>}
    </header>
    {status && <p role="status" className="scoped-reports-panel">{status}</p>}
    {report && <>
      <div className="scoped-reports-panel scoped-reports-filters">
        {!clientAccount && <div><span className="scoped-reports-label">Client</span><MetaAdsSelect label="Report client" value={clientId} onChange={setClientId} options={reports.map(entry => ({value: entry.id, label: entry.name, icon: <Users size={18}/>}))}/></div>}
        <label className="scoped-reports-month"><span className="scoped-reports-label">Reporting month</span><span><CalendarDays size={18}/><input aria-label="Reporting month" type="month" value={month} onChange={event => {if (event.target.value) setMonth(event.target.value);}}/></span></label>
        <p>Published content for <strong>{report.name}</strong></p>
      </div>
      <div className="scoped-reports-stats">{[
        {label: 'Published posts', value: posts.length, icon: Layers},
        {label: 'Reels', value: reels, icon: Film},
        {label: 'Other posts', value: posts.length - reels, icon: Image},
      ].map(({label, value, icon: Icon}) => <div className="scoped-reports-panel" key={label}><span className="scoped-reports-stat-icon"><Icon size={20}/></span><div><p>{label}</p><strong>{value}</strong></div></div>)}</div>
      <section className="scoped-reports-panel scoped-reports-posts" aria-label="Published content">
        <header><div><h2><BarChart3 size={19}/>Published content</h2><p>Publication dates, formats and original post links.</p></div><span className="scoped-reports-count">{posts.length} posts</span></header>
        {posts.length ? <div className="scoped-reports-table"><table><caption className="sr-only">Published posts for {report.name}, {month}</caption><thead><tr><th scope="col">Published</th><th scope="col">Platform</th><th scope="col">Format</th><th scope="col"><span className="sr-only">Post link</span></th></tr></thead><tbody>{posts.map((post, index) => <tr key={index}><td><span className="scoped-reports-date"><CalendarDays size={16}/>{postDate(post.date) || '—'}</span></td><td className="capitalize">{post.platform || '—'}</td><td><span className="scoped-reports-badge">{post.type?.toLowerCase() === 'reel' ? <Film size={14}/> : <Image size={14}/>}{!post.type || post.type.toLowerCase() === 'post' ? 'Design' : post.type}</span></td><td>{post.url && /^https?:\/\//i.test(post.url) && <a target="_blank" rel="noopener noreferrer" href={post.url} aria-label={'View ' + (post.type || 'post') + ' from ' + postDate(post.date) + ' (opens in new tab)'}>View post<ArrowUpRight size={16}/></a>}</td></tr>)}</tbody></table></div> : <div className="scoped-reports-empty"><CalendarDays size={30}/><h3>No published posts this month</h3><p>Choose another month to view your published content.</p></div>}
      </section>
    </>}
  </section>;
}
