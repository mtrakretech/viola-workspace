import { printReport } from "./printReport";
import './report-print.css';
import CountUp from '@/Components/CountUp';
import AvatarSelect from '@/Components/AvatarSelect';
import Icon from '@/Components/Icon';
import { Palette, Video } from 'lucide-react';
import { chartArrival } from './chartArrival';
import React, { useState, useEffect } from 'react';
import { Head, Link, usePage, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { PageProps } from '@/types';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    RadialLinearScale,
    Title,
    Tooltip,
    Legend,
    Filler,
} from 'chart.js';
import { Bar, Pie, PolarArea, Doughnut, Radar, Line } from 'react-chartjs-2';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    RadialLinearScale,
    Title,
    Tooltip,
    Legend,
    Filler
);

// Global Chart settings for dark theme
ChartJS.defaults.color = '#a6a6a6'; // var(--color-text-muted)
ChartJS.defaults.font.family = getComputedStyle(document.body).fontFamily;

interface ReportProps extends PageProps {
    lateWork: number | null;
    productionReport: { clients:{id:number;name:string;logo_url:string|null}[]; filters:{client_id:string|number;status:string}; totals: Record<'planned' | 'extra' | 'saved' | 'unsaved' | 'editing' | 'posted' | 'pending', number> };
    reelSummary: { scheduled:number; completed:number; edited:number; pending:number; extra?:number };
    designSummary: { scheduled:number; completed:number; pending:number };
    packageMonth: string;
    packageProgress: {id:number;name:string;logo:string|null;progress:number;hasPackage:boolean;counts:Record<string,{quota:number;scheduled:number}>}[];

    topClients: {id:number;name:string;logo:string|null;posts:number;reels:number;stories:number}[];
    startDate: string;
    endDate: string;
    totalTasks: number;
    completedTasks: number;
    stats: {
        recordings: { name: string; total: number; edited: number; posted: number }[];
        employees: { name: string; count: number; design:number; video:number; avatar_url?: string }[];
        clients: { name: string; count: number; primary_color?: string | null }[];
        workTypes: { name: string; color: string; count: number }[];
        phases: { name: string; count: number }[];
        completion: { name: string; completed: number; pending: number }[];
        timeline: { date: string; posts: number; prepares: number; productions: number; total: number }[];
    };
}

type PackageProgress = ReportProps['packageProgress'][number];

function PackageProgressRing({ client }: { client: PackageProgress }) {
    const ring = React.useRef<HTMLDivElement>(null);
    const [entered, setEntered] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window));
    useEffect(() => {
        if (entered || !ring.current) return;
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                setEntered(true);
                observer.disconnect();
            }
        }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
        observer.observe(ring.current);
        return () => observer.disconnect();
    }, [entered]);

    return <div ref={ring} className={`reports-package-ring${entered ? ' is-in-view' : ''}`} role="progressbar" aria-label={client.name + ' package coverage'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={client.progress}>
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" /><circle style={{stroke:client.progress < 100 ? '#ff5268' : '#20d997',strokeDashoffset:100-client.progress,'--package-ring-offset':100-client.progress} as React.CSSProperties} className="package-ring-progress" cx="50" cy="50" r="44" pathLength="100" strokeDasharray="100" /></svg>
        {client.logo ? <img loading="lazy" src={client.logo} alt="" /> : <span>{client.name.slice(0,2)}</span>}
    </div>;
}

export default function ReportsIndex() {
    const [themeVersion,setThemeVersion] = useState(0);
    const [primary, setPrimary] = useState(() => getComputedStyle(document.body).getPropertyValue('--workspace-primary').trim() || '#f4e8be');
    useEffect(() => {
        const update = (event: Event) => { setPrimary((event as CustomEvent).detail?.primary_color || getComputedStyle(document.body).getPropertyValue('--workspace-primary').trim() || '#f4e8be'); setThemeVersion(value=>value+1); };
        window.addEventListener('workspace-theme', update);
        document.addEventListener('workspace-appearance-copy', update);
        return () => {window.removeEventListener('workspace-theme', update);document.removeEventListener('workspace-appearance-copy', update);};
    }, []);

    const { auth, lateWork, designSummary, reelSummary, productionReport, packageProgress = [], packageMonth, topClients = [], startDate, endDate, stats, totalTasks, completedTasks } = usePage<ReportProps>().props;

    const packageSummary = React.useRef<HTMLElement>(null);
    const fullReport = React.useRef<HTMLElement>(null);
    const [filterStart, setFilterStart] = useState(startDate);
    const [filterEnd, setFilterEnd] = useState(endDate);
    const [filterClient, setFilterClient] = useState(String(productionReport.filters.client_id || ''));

    const handleFilter = (e: React.FormEvent) => {
        e.preventDefault();
        const action = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
        const printTarget = action === 'print-packages' ? packageSummary : action === 'print-report' ? fullReport : null;
        router.get('/clients-calendar/reports', { ...Object.fromEntries(new URLSearchParams(window.location.search)), start_date: filterStart, end_date: filterEnd, month: filterStart.slice(0, 7), client_id:filterClient, status:'all', page: 1 }, { preserveState: true, onSuccess: () => { if (printTarget) requestAnimationFrame(() => requestAnimationFrame(() => void printReport(printTarget.current))); } });
    };

    const chartColor = (token:string, fallback:string) => { void themeVersion; return getComputedStyle(document.body).getPropertyValue(token).trim() || fallback; };
    ChartJS.defaults.color = chartColor('--ui-color-177804c225', '#a6a6a6');
    ChartJS.defaults.font.family = getComputedStyle(document.body).fontFamily;
    const chartText=(key:string,fallback:string)=>{void themeVersion;try{const value=JSON.parse(document.documentElement.dataset.appearanceCopy || '{}')?.[key];return typeof value==='string' && value.length>0 && value.length<=500 ? value : fallback;}catch{return fallback;}};
    // --- Chart Data Setups ---

    // 1. Bar Chart (Tasks per Employee)
    const employeeData = {
        labels: stats.employees.map(e => e.name),
        datasets: [
            { label:'Design tasks', data:stats.employees.map(employee=>employee.design), backgroundColor:'#facc15', borderRadius:4 },
            { label:'Reel tasks', data:stats.employees.map(employee=>employee.video), backgroundColor:'#ef4444', borderRadius:4 },
        ]
    };

    // 2. Pie Chart (Tasks per Client)
    const clientData = {
        labels: stats.clients.map(c => c.name),
        datasets: [{
            data: stats.clients.map(c => c.count),
            backgroundColor: stats.clients.map(client => /^#[0-9a-f]{6}$/i.test(client.primary_color || '') ? client.primary_color! : '#737373'),
            borderWidth: 0,
        }]
    };

    // 3. Polar Area Chart (Tasks by Work Type)
    const workTypeData = {
        labels: stats.workTypes.map(wt => wt.name),
        datasets: [{
            data: stats.workTypes.map(wt => wt.count),
            backgroundColor: stats.workTypes.map(wt => /design/i.test(wt.name) ? '#facc15bb' : /reel|video/i.test(wt.name) ? '#ef4444bb' : wt.color),
            borderColor: stats.workTypes.map(wt => /design/i.test(wt.name) ? '#facc15' : /reel|video/i.test(wt.name) ? '#ef4444' : wt.color),
            borderWidth: 1,
        }]
    };

    // 4. Doughnut Chart (Tasks by Phase)
    const phaseData = {
        labels: stats.phases.filter(p => !/prepare/i.test(p.name)).map(p => /post only/i.test(p.name) ? 'Design tasks' : /production only/i.test(p.name) ? 'Reel tasks' : p.name),
        datasets: [{
            data: stats.phases.filter(p => !/prepare/i.test(p.name)).map(p => p.count),
            backgroundColor: stats.phases.filter(p => !/prepare/i.test(p.name)).map(p => /post only/i.test(p.name) ? '#facc15' : /production only/i.test(p.name) ? '#ef4444' : '#f97316'),
            borderWidth: 0,
            hoverOffset: 4
        }]
    };

    // 5. Radar Chart (Completion Status)
    const completionData = {
        labels: stats.completion.map(c => c.name),
        datasets: [
            {
                label: chartText('copy-9d0fccaa8beb', 'Completed'),
                data: stats.completion.map(c => c.completed),
                backgroundColor: chartColor('--ui-color-1702b93c0c', 'rgba(16, 185, 129, 0.2)'), // Green trans
                borderColor: chartColor('--ui-color-115e018f61', '#10B981'),
                pointBackgroundColor: chartColor('--ui-color-115e018f61', '#10B981'),
            },
            {
                label: chartText('copy-8297a7dae564', 'Pending'),
                data: stats.completion.map(c => c.pending),
                backgroundColor: chartColor('--ui-color-6b3ec9f999', 'rgba(212, 160, 23, 0.2)'), // Gold trans
                borderColor: primary,
                pointBackgroundColor: primary,
            }
        ]
    };

    // 6. Line Chart (Timeline)
    const timelineData = { labels: stats.timeline.map(t => t.date), datasets: [{label:'Design tasks',data:stats.timeline.map(t=>t.posts),borderColor:'#facc15',backgroundColor:'#facc151a',tension:0.4,fill:true},{label:'Reel tasks',data:stats.timeline.map(t=>t.productions),borderColor:'#ef4444',backgroundColor:'#ef44441a',tension:0.4,fill:true}] };
    // Common options for axes and grid
    const commonOptions = {
        responsive: true,
        maintainAspectRatio: false,
        animation: false as const,
        resizeDelay: 120,
        plugins: {
            legend: { position: 'bottom' as const, labels: { usePointStyle: true, pointStyle: 'circle' as const, boxWidth: 7, boxHeight: 7, padding: 14, color: chartColor('--ui-color-9643a6d44f', '#d6d6d6') } },
        },
        scales: {
            x: { grid: { color: chartColor('--ui-color-9ecb532b6e', 'rgba(255, 255, 255, 0.05)') }, ticks: { color: chartColor('--ui-color-177804c225', '#a6a6a6') } },
            y: { grid: { color: chartColor('--ui-color-9ecb532b6e', 'rgba(255, 255, 255, 0.05)') }, ticks: { color: chartColor('--ui-color-177804c225', '#a6a6a6'), precision: 0 } }
        }
    };

    // Options specific to circular charts
    const circularOptions = {
        responsive: true,
        maintainAspectRatio: false,
        animation: false as const,
        resizeDelay: 120,
        plugins: {
            legend: { position: 'bottom' as const, labels: { usePointStyle: true, pointStyle: 'circle' as const, boxWidth: 7, boxHeight: 7, padding: 14, color: chartColor('--ui-color-9643a6d44f', '#d6d6d6') } },
        }
    };

    const radarOptions = {
        responsive: true,
        maintainAspectRatio: false,
        animation: false as const,
        resizeDelay: 120,
        scales: {
            r: {
                angleLines: { color: chartColor('--ui-color-d371ff6396', 'rgba(255, 255, 255, 0.1)') },
                grid: { color: chartColor('--ui-color-d371ff6396', 'rgba(255, 255, 255, 0.1)') },
                pointLabels: { color: chartColor('--ui-color-9643a6d44f', '#d6d6d6'), font: { size: 12 } },
                ticks: { backdropColor: 'transparent', display: false }
            }
        },
        plugins: { legend: { position: 'bottom' as const, labels: { usePointStyle: true, pointStyle: 'circle' as const, boxWidth: 7, boxHeight: 7, padding: 14, color: chartColor('--ui-color-9643a6d44f', '#d6d6d6') } } }
    };

    return (
        <AuthenticatedLayout chrome={false} title="Reports & Analytics" data-ui-title="copy-b80fe9a6705a">
            <Head title="Reports & Analytics" data-ui-title="copy-b80fe9a6705a" />



            {/* Header & Filters */}
            <div className="card reports-hero">
                <div className="reports-heading-row">
                    <div className="reports-hero-copy"><h1 className="reports-hero-title"><Icon name="clipboard" size={21} /> Design &amp; Video Reports</h1></div>
                    {lateWork !== null && <Link href="/clients-calendar/reports/late-work" className="btn btn-secondary btn-sm"><Icon name="clock" size={15} /> Late work{lateWork > 0 && ` (${lateWork})`}</Link>}

                </div>

                <div className="reports-toolbar">

                    <form onSubmit={handleFilter} className="reports-filter-form">
                        <label className="reports-date-field"><span data-ui-copy="copy-c74a17910ad7"><Icon name="calendar" size={13} /> From</span><input type="date" aria-label="Report start date" className="form-input reports-filter-input" value={filterStart} onChange={e => setFilterStart(e.target.value)} required data-ui-aria-label="copy-19b6a19954eb" /></label>
                        <span className="reports-filter-separator" data-ui-copy="copy-0f1ab04516d2">to</span>
                        <label className="reports-date-field"><span data-ui-copy="copy-2af57c925907"><Icon name="calendar" size={13} /> Through</span><input type="date" aria-label="Report end date" className="form-input reports-filter-input" value={filterEnd} onChange={e => setFilterEnd(e.target.value)} required data-ui-aria-label="copy-f9c983a9606b" /></label>
                        {!auth.isClient && <div className="reports-date-field"><span><Icon name="building" size={13} /> Client</span><AvatarSelect logo label="All clients" value={filterClient} items={[{id:0,name:'All clients'},...productionReport.clients.map(client=>({...client,image:client.logo_url}))]} onChange={value=>setFilterClient(value === '0' ? '' : value)} /></div>}

                        <div className="report-filter-actions">
                            <button type="submit" className="btn btn-primary btn-sm" data-ui-copy="copy-7d7a8e5e43b1"><Icon name="check" size={15} /> Apply</button>
                            <button type="submit" value="print-report" className="btn btn-secondary btn-sm"><Icon name="printer" size={14} /> Print Data</button>
                            <button type="submit" value="print-packages" className="btn btn-secondary btn-sm"><Icon name="printer" size={14} /> Print Packages</button>
                        </div>
                    </form>

                </div>
            </div>

            <section className="report-summary-group" aria-label="Designs">
                <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Palette size={19} color="#facc15" aria-hidden="true" />Designs</h2>
                <div className="reports-stat-grid">
                    {([['scheduled', 'Total designs'], ['completed', 'Completed designs'], ['pending', 'Pending designs']] as const).map(([key,label]) => <div key={key} className="card reports-stat-card" data-summary-tone={key === 'completed' ? 'success' : key === 'pending' ? 'pending' : 'design'}>
                        <div className="reports-stat-label">{label}</div>
                        <div className="reports-stat-value"><CountUp value={designSummary[key]} replayOnView /></div>
                    </div>)}
                </div>
            </section>
            <section className="report-summary-group" aria-label="Reels">
                <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Video size={19} color="#ef4444" aria-hidden="true" />Reels</h2>
                <div className="reports-stat-grid">
                    {([['scheduled', 'Total reels'], ['completed', 'Completed reels'], ['edited', 'Edited, not posted'], ['pending', 'Pending reels']] as [keyof typeof reelSummary, string][]).map(([key,label]) => <div key={key} className="card reports-stat-card" data-summary-tone={key === 'completed' ? 'success' : key === 'edited' ? 'edited' : key === 'pending' ? 'pending' : 'design'}>
                        <div className="reports-stat-label">{label}</div>
                        <div className="reports-stat-value"><CountUp value={reelSummary[key] ?? 0} replayOnView /></div>
                    </div>)}
                </div>
            </section>
            {!auth.isClient && <section className="card reports-top-clients" aria-label="Top clients">
                <h2>Top Clients</h2>
                <p>Ranked by total designs, reels and stories</p>
                <div className="reports-podium">{topClients.map((client, index) => <article key={client.id} className={`reports-podium-place place-${index + 1}`} aria-label={`Rank ${index + 1}: ${client.name}`}>
                    <div className="reports-podium-identity">
                        <div className="reports-podium-avatar">{client.logo ? <img loading="lazy" src={client.logo} alt="" width={80} height={80} /> : <span>{client.name.slice(0,2).toUpperCase()}</span>}
                        </div>
                        <h3>{client.name}</h3>
                        <dl>{[['Designs',client.posts],['Reels',client.reels],['Stories',client.stories]].map(([label,value]) => <div key={label}><dt>{label}</dt><dd><CountUp value={Number(value)} /></dd></div>)}</dl>
                    </div>
                    <div className="reports-podium-step"><span>{index + 1}</span></div>
                </article>)}</div>
                {!topClients.length && <p>No active client packages available.</p>}
            </section>}

            {/* Charts Grid */}
            <div className="reports-chart-grid">
                <div className="card reports-chart-card">
                    <h3 className="reports-chart-title">XAM</h3>
                    <p className="text-sm text-muted">Saved, named recordings within the selected dates</p>
                    <div className="reports-chart-canvas"><Bar plugins={[chartArrival]} options={commonOptions} data={{labels:stats.recordings.map(row=>row.name),datasets:[
                        {label:'Recorded',data:stats.recordings.map(row=>Number(row.total)),backgroundColor:'#ef4444'},
                        {label:'Edited',data:stats.recordings.map(row=>Number(row.edited)),backgroundColor:'#3b82f6'},
                        {label:'Posted',data:stats.recordings.map(row=>Number(row.posted)),backgroundColor:'#10b981'}
                    ]}} /></div>
                </div>

                {/* 1. Bar Chart */}
                <div className="card reports-chart-card">
                    <h3 className="reports-chart-title" data-ui-copy="copy-18ea90731c72">Design &amp; video tasks by employee</h3>
                    <div className="reports-chart-canvas">
                        <Bar plugins={[chartArrival]} options={commonOptions} data={employeeData} /></div><div className="report-employee-people">{stats.employees.map(employee => <span key={employee.name} className="calendar-task-employee"><img loading="lazy" src={employee.avatar_url || '/clients-calendar/images/user-placeholder.svg'} alt=""/><span>{employee.name}</span></span>)}</div>
                </div>

                {/* 6. Line Chart */}
                <div className="card reports-chart-card">
                    <h3 className="reports-chart-title" data-ui-copy="copy-a0665af72988">Daily Timeline</h3>
                    <div className="reports-chart-canvas">
                        <Line plugins={[chartArrival]} options={commonOptions} data={timelineData} />
                    </div>
                </div>

                {/* 4. Doughnut Chart */}
                <div className="card reports-chart-card">
                    <h3 className="reports-chart-title" data-ui-copy="copy-c49e1e1838ea">Task Distribution by Phase</h3>
                    <div className="reports-chart-canvas">
                        <Doughnut plugins={[chartArrival]} options={circularOptions} data={phaseData} />
                    </div>
                </div>

                {/* 3. Polar Area Chart */}
                <div className="card reports-chart-card">
                    <h3 className="reports-chart-title" data-ui-copy="copy-72c8a3502714">Top Work Types</h3>
                    <div className="reports-chart-canvas">
                        <PolarArea plugins={[chartArrival]} options={{ ...circularOptions, scales: radarOptions.scales }} data={workTypeData} />
                    </div>
                </div>

                {/* 2. Pie Chart */}
                <div className="card reports-chart-card">
                    <h3 className="reports-chart-title" data-ui-copy="copy-dad8169c124d">Calendar tasks by client</h3>
                    <div className="reports-chart-canvas">
                        <Pie plugins={[chartArrival]} options={{ ...circularOptions, plugins: { legend: { display: false } } }} data={clientData} />
                    </div>
                    <ul aria-label="Client chart legend" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '10px 14px', listStyle: 'none', margin: '12px 0 0', padding: 0, width: '100%', flexShrink: 0 }}>
                        {stats.clients.map((client, index) => <li key={`${client.name}-${index}`} style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, maxWidth: '100%', fontSize: 12 }}>
                            <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: '50%', flexShrink: 0, background: clientData.datasets[0].backgroundColor[index] }} />
                            <span style={{ overflowWrap: 'anywhere' }}>{client.name}</span>
                        </li>)}
                    </ul>
                </div>

                {/* 5. Radar Chart */}
                <div className="card reports-chart-card">
                    <h3 className="reports-chart-title" data-ui-copy="copy-e888e9acc799">Completion vs Pending Ratio</h3>
                    <div className="reports-chart-canvas">
                        <Radar plugins={[chartArrival]} options={radarOptions} data={completionData} />
                    </div>
                </div>

            </div>

            <section className="card reports-packages">
                <h2>Clients Data</h2><p>{packageMonth} · Scheduled work and saved reels</p>
                <div className="reports-package-grid">{[...packageProgress].sort((a,b) => Number(b.hasPackage && b.progress === 100) - Number(a.hasPackage && a.progress === 100) || b.progress - a.progress || a.name.localeCompare(b.name)).map(client => <article key={client.id} style={client.hasPackage && client.progress > 0 && client.progress < 100 ? { backgroundColor: `rgba(239, 68, 68, ${0.025 + (1 - Math.max(0, Math.min(100, client.progress)) / 100) * 0.13})`, borderColor: `rgba(239, 68, 68, ${0.12 + (1 - Math.max(0, Math.min(100, client.progress)) / 100) * 0.23})` } : undefined} className={client.hasPackage && client.progress === 100 ? 'is-covered' : ''}>
                    <PackageProgressRing client={client} />
                    <h3>{client.name}</h3><p>{!client.hasPackage ? 'No package set' : client.progress === 100 ? 'Package covered' : client.progress + '% of the way'}</p>
                    <dl>{Object.entries(client.counts).map(([type,count]) => <div key={type}><dt>{type === 'posts' ? 'Designs' : type === 'reels' ? 'Reels' : 'Stories'}</dt><dd>{count.scheduled} / {count.quota}</dd></div>)}</dl>
                </article>)}</div>
            </section>
            <section ref={packageSummary} className="reports-package-sheet" aria-labelledby="package-summary-title">
                <header className="reports-package-summary-heading">
                    <h1 id="package-summary-title">Viola Client package</h1>
                    <p>{packageMonth}</p>
                </header>
                {packageProgress.length > 0 ? (
                    <table className="reports-package-targets">
                        <thead><tr><th scope="col">Client</th><th scope="col">Designs</th><th scope="col">Reels</th></tr></thead>
                        <tbody>{packageProgress.map(client => (
                            <tr key={client.id}>
                                <th scope="row">
                                    <span className="reports-package-client">
                                        <span className="reports-package-logo" aria-hidden="true">
                                            {client.logo ? <img loading="lazy" src={client.logo} alt="" width={32} height={32} /> : client.name.slice(0, 2).toUpperCase()}
                                        </span>
                                        <span>{client.name}</span>
                                    </span>
                                </th>
                                <td>{client.counts.posts.quota}</td>
                                <td>{client.counts.reels.quota}</td>
                            </tr>
                        ))}</tbody>
                        <tfoot aria-hidden="true"><tr><td colSpan={3} /></tr></tfoot>
                    </table>
                ) : <p>No active clients match these filters.</p>}
            </section>

            <article ref={fullReport} className="viola-print-report">
                <header><small>VIOLA WORKSPACE / CLIENT REPORT</small><h1>Design &amp; Video Report</h1><p>{packageMonth}</p></header>
                <p>Designs: {designSummary.completed} completed / {designSummary.scheduled} total · Reels: {reelSummary.completed} posted / {reelSummary.scheduled} planned</p>
                <h2>Client breakdown</h2>
                <table><thead><tr><th>Client</th><th>Designs</th><th>Reels</th><th>Stories</th><th>Coverage</th></tr></thead><tbody>
                    {packageProgress.map(client => <tr key={client.id}><th scope="row">{client.name}</th>{['posts','reels','stories'].map(type => <td key={type}>{client.counts[type].scheduled} / {client.counts[type].quota}</td>)}<td>{client.hasPackage ? client.progress + '%' : '—'}</td></tr>)}
                </tbody></table>
                {!packageProgress.length && <p>No active client packages match these filters.</p>}
                <footer>Counts shown against package targets. Reel coverage includes saved production recordings.</footer>
            </article>
        </AuthenticatedLayout>
    );
}
