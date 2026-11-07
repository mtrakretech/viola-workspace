import React, { useState } from 'react';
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
ChartJS.defaults.color = '#9ca3af'; // var(--color-text-muted)
ChartJS.defaults.font.family = "'Inter', sans-serif";

interface ReportProps extends PageProps {
    startDate: string;
    endDate: string;
    totalTasks: number;
    completedTasks: number;
    stats: {
        employees: { name: string; count: number }[];
        clients: { name: string; count: number }[];
        workTypes: { name: string; color: string; count: number }[];
        phases: { name: string; count: number }[];
        completion: { name: string; completed: number; pending: number }[];
        timeline: { date: string; posts: number; prepares: number; productions: number; cgis: number; total: number }[];
    };
}

export default function ReportsIndex() {
    const { startDate, endDate, stats, totalTasks, completedTasks } = usePage<ReportProps>().props;

    const [filterStart, setFilterStart] = useState(startDate);
    const [filterEnd, setFilterEnd] = useState(endDate);

    const handleFilter = (e: React.FormEvent) => {
        e.preventDefault();
        router.get('/clients-calendar/reports', { start_date: filterStart, end_date: filterEnd }, { preserveState: true });
    };

    const handleMonthChange = (offset: number) => {
        // Parse current year/month from filterStart to avoids UTC shifts
        const parts = filterStart.split('-');
        let year = parseInt(parts[0]);
        let month = parseInt(parts[1]) - 1; // 0-indexed for Date constructor

        // Apply offset
        const date = new Date(year, month + offset, 1);
        const newYear = date.getFullYear();
        const newMonth = date.getMonth();

        // Construct local date strings YYYY-MM-DD
        const firstDay = new Date(newYear, newMonth, 1);
        const lastDay = new Date(newYear, newMonth + 1, 0);

        const formatDate = (d: Date) => {
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        };

        const newStart = formatDate(firstDay);
        const newEnd = formatDate(lastDay);

        setFilterStart(newStart);
        setFilterEnd(newEnd);

        router.get('/clients-calendar/reports', { start_date: newStart, end_date: newEnd }, { preserveState: true });
    };

    // --- Chart Data Setups ---

    // 1. Bar Chart (Tasks per Employee)
    const employeeData = {
        labels: stats.employees.map(e => e.name),
        datasets: [{
            label: 'Total Tasks',
            data: stats.employees.map(e => e.count),
            backgroundColor: '#D4A017', // var(--gold-500)
            borderRadius: 6,
        }]
    };

    // 2. Pie Chart (Tasks per Client)
    const clientData = {
        labels: stats.clients.map(c => c.name),
        datasets: [{
            data: stats.clients.map(c => c.count),
            backgroundColor: [
                '#D4A017', '#8B5CF6', '#10B981', '#F59E0B', '#3B82F6', '#EC4899', '#6366F1'
            ],
            borderWidth: 0,
        }]
    };

    // 3. Polar Area Chart (Tasks by Work Type)
    const workTypeData = {
        labels: stats.workTypes.map(wt => wt.name),
        datasets: [{
            data: stats.workTypes.map(wt => wt.count),
            backgroundColor: stats.workTypes.map(wt => `${wt.color}BB`), // Add transparency
            borderColor: stats.workTypes.map(wt => wt.color),
            borderWidth: 1,
        }]
    };

    // 4. Doughnut Chart (Tasks by Phase)
    const phaseData = {
        labels: stats.phases.map(p => p.name),
        datasets: [{
            data: stats.phases.map(p => p.count),
            backgroundColor: ['#8B5CF6', '#10B981', '#F59E0B', '#3B82F6', '#F97316'],
            borderWidth: 0,
            hoverOffset: 4
        }]
    };

    // 5. Radar Chart (Completion Status)
    const completionData = {
        labels: stats.completion.map(c => c.name),
        datasets: [
            {
                label: 'Completed',
                data: stats.completion.map(c => c.completed),
                backgroundColor: 'rgba(16, 185, 129, 0.2)', // Green trans
                borderColor: '#10B981',
                pointBackgroundColor: '#10B981',
            },
            {
                label: 'Pending',
                data: stats.completion.map(c => c.pending),
                backgroundColor: 'rgba(212, 160, 23, 0.2)', // Gold trans
                borderColor: '#D4A017',
                pointBackgroundColor: '#D4A017',
            }
        ]
    };

    // 6. Line Chart (Timeline)
    const timelineData = {
        labels: stats.timeline.map(t => t.date),
        datasets: [
            {
                label: 'Post Tasks',
                data: stats.timeline.map(t => t.posts),
                borderColor: '#10B981',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                tension: 0.4,
                fill: true,
            },
            {
                label: 'Prepare Tasks',
                data: stats.timeline.map(t => t.prepares),
                borderColor: '#8B5CF6',
                backgroundColor: 'rgba(139, 92, 246, 0.1)',
                tension: 0.4,
                fill: true,
            },
            {
                label: 'Production Tasks',
                data: stats.timeline.map(t => t.productions),
                borderColor: '#3B82F6',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                tension: 0.4,
                fill: true,
            },
            {
                label: 'CGI Tasks',
                data: stats.timeline.map(t => t.cgis),
                borderColor: '#F97316',
                backgroundColor: 'rgba(249, 115, 22, 0.1)',
                tension: 0.4,
                fill: true,
            }
        ]
    };

    // Common options for axes and grid
    const commonOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { position: 'top' as const, labels: { color: '#D1D5DB' } },
        },
        scales: {
            x: { grid: { color: 'rgba(255, 255, 255, 0.05)' }, ticks: { color: '#9CA3AF' } },
            y: { grid: { color: 'rgba(255, 255, 255, 0.05)' }, ticks: { color: '#9CA3AF', precision: 0 } }
        }
    };

    // Options specific to circular charts
    const circularOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { position: 'bottom' as const, labels: { color: '#D1D5DB' } },
        }
    };

    const radarOptions = {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
            r: {
                angleLines: { color: 'rgba(255, 255, 255, 0.1)' },
                grid: { color: 'rgba(255, 255, 255, 0.1)' },
                pointLabels: { color: '#D1D5DB', font: { size: 12 } },
                ticks: { backdropColor: 'transparent', display: false }
            }
        },
        plugins: { legend: { position: 'top' as const, labels: { color: '#D1D5DB' } } }
    };

    return (
        <AuthenticatedLayout title="Reports & Analytics">
            <Head title="Reports & Analytics" />
            <nav className="report-section-nav" aria-label="Report sections"><Link className="btn btn-primary" href="/clients-calendar/reports">Calendar & Tasks</Link><Link className="btn btn-secondary" href="/clients-calendar/reports/production-team">Production Team</Link></nav>

            {/* Header & Filters */}
            <div className="card reports-hero">
                <div className="reports-hero-copy">
                    <h1 className="reports-hero-title">Reports <span style={{ color: 'var(--gold-500)' }}>& Analytics</span></h1>
                    <p className="reports-hero-subtitle">
                        Showing data from {(() => {
                            const [y, m, d] = startDate.split('-').map(Number);
                            return new Date(y, m - 1, d).toLocaleDateString();
                        })()} to {(() => {
                            const [y, m, d] = endDate.split('-').map(Number);
                            return new Date(y, m - 1, d).toLocaleDateString();
                        })()}
                    </p>
                </div>

                <div className="reports-toolbar">
                    <button className="btn btn-ghost btn-sm" onClick={() => handleMonthChange(-1)}>◀ Prev Month</button>

                    <form onSubmit={handleFilter} className="reports-filter-form">
                        <input type="date" aria-label="Report start date" className="form-input reports-filter-input" value={filterStart} onChange={e => setFilterStart(e.target.value)} required />
                        <span className="reports-filter-separator">to</span>
                        <input type="date" aria-label="Report end date" className="form-input reports-filter-input" value={filterEnd} onChange={e => setFilterEnd(e.target.value)} required />
                        <button type="submit" className="btn btn-primary btn-sm">Filter</button>
                    </form>

                    <button className="btn btn-ghost btn-sm" onClick={() => handleMonthChange(1)}>Next Month ▶</button>
                </div>
            </div>

            {/* Stat Cards */}
            <div className="reports-stat-grid">
                <div className="card reports-stat-card" style={{ background: 'linear-gradient(135deg, rgba(212,160,23,0.1), transparent)' }}>
                    <div className="reports-stat-label">Total Tasks Scheduled</div>
                    <div className="reports-stat-value" style={{ color: 'var(--gold-500)' }}>{totalTasks}</div>
                </div>
                <div className="card reports-stat-card" style={{ background: 'linear-gradient(135deg, rgba(16,185,129,0.1), transparent)' }}>
                    <div className="reports-stat-label">Completed Tasks</div>
                    <div className="reports-stat-value" style={{ color: '#10B981' }}>{completedTasks}</div>
                </div>
                <div className="card reports-stat-card">
                    <div className="reports-stat-label">Completion Rate</div>
                    <div className="reports-stat-value" style={{ color: 'var(--color-text-primary)' }}>
                        {totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0}%
                    </div>
                </div>
            </div>

            {/* Charts Grid */}
            <div className="reports-chart-grid">

                {/* 1. Bar Chart */}
                <div className="card reports-chart-card">
                    <h3 className="reports-chart-title">Tasks per Employee</h3>
                    <div className="reports-chart-canvas">
                        <Bar options={commonOptions} data={employeeData} />
                    </div>
                </div>

                {/* 6. Line Chart */}
                <div className="card reports-chart-card">
                    <h3 className="reports-chart-title">Daily Timeline</h3>
                    <div className="reports-chart-canvas">
                        <Line options={commonOptions} data={timelineData} />
                    </div>
                </div>

                {/* 4. Doughnut Chart */}
                <div className="card reports-chart-card">
                    <h3 className="reports-chart-title">Task Distribution by Phase</h3>
                    <div className="reports-chart-canvas">
                        <Doughnut options={circularOptions} data={phaseData} />
                    </div>
                </div>

                {/* 3. Polar Area Chart */}
                <div className="card reports-chart-card">
                    <h3 className="reports-chart-title">Top Work Types</h3>
                    <div className="reports-chart-canvas">
                        <PolarArea options={{ ...circularOptions, scales: radarOptions.scales }} data={workTypeData} />
                    </div>
                </div>

                {/* 2. Pie Chart */}
                <div className="card reports-chart-card">
                    <h3 className="reports-chart-title">Tasks per Client</h3>
                    <div className="reports-chart-canvas">
                        <Pie options={circularOptions} data={clientData} />
                    </div>
                </div>

                {/* 5. Radar Chart */}
                <div className="card reports-chart-card">
                    <h3 className="reports-chart-title">Completion vs Pending Ratio</h3>
                    <div className="reports-chart-canvas">
                        <Radar options={radarOptions} data={completionData} />
                    </div>
                </div>

            </div>
        </AuthenticatedLayout>
    );
}
