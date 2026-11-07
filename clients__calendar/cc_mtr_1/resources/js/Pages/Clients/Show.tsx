import ClientLogoSet from '@/Components/ClientLogoSet';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { getTaskMode, getTaskModeLabel, getTaskModeStatus } from '@/lib/taskMode';
import { Client, PageProps, Task } from '@/types';
import { Head } from '@inertiajs/react';
import React, { useState } from 'react';

interface ClientShowProps extends PageProps {
    client: Client;
    tasks: Task[];
    stats: {
        total_tasks: number;
        pending_prepare: number;
        pending_post: number;
        pending_production: number;
        pending_cgi: number;
        completed: number;
    };
}

export default function ClientShow({ client, tasks, stats }: ClientShowProps) {
    const [expandedTaskId, setExpandedTaskId] = useState<number | null>(null);

    return (
        <AuthenticatedLayout title={`${client.name} Dashboard`}>
            <Head title={`${client.name} Dashboard`} />

            <div className="client-show-hero">
                <button className="btn btn-ghost btn-icon client-show-back-button" onClick={() => window.history.back()} title="Go Back">
                    ←
                </button>

                <div className="client-show-hero-main">
                    <ClientLogoSet client={client} size="lg" />

                    <div className="client-show-hero-copy">
                        <h1 className="client-show-title">{client.name}</h1>
                        {client.description && <p className="client-show-description">{client.description}</p>}
                    </div>
                </div>
            </div>

            <div className="stats-grid" style={{ marginBottom: '40px' }}>
                <StatCard label="Total Assigned Tasks" value={stats.total_tasks} />
                <StatCard label="Pending Prepare" value={stats.pending_prepare} color="#8B5CF6" />
                <StatCard label="Pending Production" value={stats.pending_production} color="#3B82F6" />
                <StatCard label="Pending CGI" value={stats.pending_cgi} color="#F97316" />
                <StatCard label="Pending Post" value={stats.pending_post} color="#10B981" />
                <StatCard label="Fully Completed" value={stats.completed} color="var(--color-text-gold)" />
            </div>

            <div className="card">
                <div className="card-header" style={{ marginBottom: '20px' }}>
                    <h2 className="card-title">Detailed Work Review</h2>
                </div>

                {tasks.length > 0 ? (
                    <>
                    <div className="table-container management-table-desktop">
                        <table>
                            <thead>
                                <tr>
                                    <th>Work Type</th>
                                    <th>Assigned To</th>
                                    <th>Prepare Date</th>
                                    <th>Production Date</th>
                                    <th>CGI Date</th>
                                    <th>Post Date</th>
                                    <th>Mode Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {tasks.map(task => {
                                    const mode = getTaskMode(task);
                                    const status = getTaskModeStatus(task, mode);

                                    return (
                                        <React.Fragment key={task.id}>
                                            <tr style={{ background: expandedTaskId === task.id ? 'var(--color-bg-input)' : 'transparent' }}>
                                                <td>
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                        {task.work_type && (
                                                            <span className="badge" style={{
                                                                width: 'fit-content',
                                                                background: `${task.work_type.color}18`,
                                                                color: task.work_type.color,
                                                                border: `1px solid ${task.work_type.color}30`,
                                                            }}>
                                                                {task.work_type.name}
                                                            </span>
                                                        )}
                                                        <span className="badge">{getTaskModeLabel(mode)}</span>
                                                    </div>
                                                </td>
                                                <td>{task.user?.name || '—'}</td>
                                                <td>{renderDateStatus(task.prepare_date, task.prepare_status, 'Prepared')}</td>
                                                <td>{renderDateStatus(task.production_date, task.production_status, 'Produced')}</td>
                                                <td>{renderDateStatus(task.cgi_date, task.cgi_status, 'CGI Done')}</td>
                                                <td>{renderDateStatus(task.scheduled_date, task.status, 'Posted')}</td>
                                                <td>
                                                    <span className={`badge ${status === 'completed' ? 'badge-success' : 'badge-warning'}`}>
                                                        {status}
                                                    </span>
                                                </td>
                                                <td>
                                                    <button
                                                        className="btn btn-ghost btn-sm"
                                                        onClick={() => setExpandedTaskId(expandedTaskId === task.id ? null : task.id)}
                                                        style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                                                    >
                                                        {expandedTaskId === task.id ? 'Hide Notes' : 'Notes'}
                                                    </button>
                                                </td>
                                            </tr>

                                            {expandedTaskId === task.id && (
                                                <tr>
                                                    <td colSpan={8} style={{ padding: 0 }}>
                                                        <div style={{ padding: '16px 24px', background: 'rgba(0,0,0,0.15)', borderBottom: '1px solid var(--color-border)' }}>
                                                            <h4 style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Task Notes</h4>
                                                            <div style={{
                                                                fontSize: '14px',
                                                                color: task.notes ? 'var(--color-text-secondary)' : 'var(--color-text-muted)',
                                                                fontStyle: task.notes ? 'normal' : 'italic',
                                                                whiteSpace: 'pre-wrap',
                                                                background: 'var(--color-bg-card)',
                                                                padding: '16px',
                                                                borderRadius: '8px',
                                                                border: '1px solid var(--color-border-light)',
                                                            }}>
                                                                {task.notes || 'No notes were provided for this task.'}
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    <div className="management-mobile-list">
                        {tasks.map(task => {
                            const mode = getTaskMode(task);
                            const status = getTaskModeStatus(task, mode);

                            return (
                                <div key={task.id} className="management-mobile-card client-task-mobile-card">
                                    <div className="management-mobile-card-head">
                                        <div className="management-inline-badges">
                                            {task.work_type && (
                                                <span className="badge" style={{
                                                    background: `${task.work_type.color}18`,
                                                    color: task.work_type.color,
                                                    border: `1px solid ${task.work_type.color}30`,
                                                }}>
                                                    {task.work_type.name}
                                                </span>
                                            )}
                                            <span className="badge">{getTaskModeLabel(mode)}</span>
                                            <span className={`badge ${status === 'completed' ? 'badge-success' : 'badge-warning'}`}>
                                                {status}
                                            </span>
                                        </div>
                                        <button
                                            className="btn btn-ghost btn-sm"
                                            onClick={() => setExpandedTaskId(expandedTaskId === task.id ? null : task.id)}
                                        >
                                            {expandedTaskId === task.id ? 'Hide Notes' : 'Notes'}
                                        </button>
                                    </div>

                                    <div className="client-task-mobile-grid">
                                        <div className="client-task-mobile-field">
                                            <span className="management-mobile-card-label">Assigned To</span>
                                            <span>{task.user?.name || '—'}</span>
                                        </div>
                                        <div className="client-task-mobile-field">
                                            <span className="management-mobile-card-label">Prepare</span>
                                            {renderDateStatus(task.prepare_date, task.prepare_status, 'Prepared')}
                                        </div>
                                        <div className="client-task-mobile-field">
                                            <span className="management-mobile-card-label">Production</span>
                                            {renderDateStatus(task.production_date, task.production_status, 'Produced')}
                                        </div>
                                        <div className="client-task-mobile-field">
                                            <span className="management-mobile-card-label">CGI</span>
                                            {renderDateStatus(task.cgi_date, task.cgi_status, 'CGI Done')}
                                        </div>
                                        <div className="client-task-mobile-field">
                                            <span className="management-mobile-card-label">Post</span>
                                            {renderDateStatus(task.scheduled_date, task.status, 'Posted')}
                                        </div>
                                    </div>

                                    {expandedTaskId === task.id && (
                                        <div className="client-task-mobile-notes">
                                            <h4 className="client-task-mobile-notes-title">Task Notes</h4>
                                            <div className="client-task-mobile-notes-body">
                                                {task.notes || 'No notes were provided for this task.'}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                    </>
                ) : (
                    <div className="empty-state" style={{ padding: '64px 24px' }}>
                        <div className="empty-state-icon"><Icon name="clipboard" size={40} /></div>
                        <div className="empty-state-title">No Work History Yet</div>
                        <div className="empty-state-text">No tasks have been assigned to this client yet.</div>
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}

function StatCard({ label, value, color }: { label: string; value: number; color?: string }) {
    return (
        <div className="stat-card">
            <div>
                <div className="stat-value" style={color ? { color } : undefined}>{value}</div>
                <div className="stat-label">{label}</div>
            </div>
        </div>
    );
}

function renderDateStatus(date?: string | null, status?: 'pending' | 'completed', doneLabel?: string) {
    if (!date) {
        return <span style={{ color: 'var(--color-text-muted)' }}>—</span>;
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <span>{new Date(date).toLocaleDateString()}</span>
            <span style={{ fontSize: '11px', color: status === 'completed' ? 'var(--color-success)' : 'var(--color-warning)' }}>
                <Icon name={status === 'completed' ? 'check' : 'clock'} /> {status === 'completed' ? doneLabel : 'Pending'}
            </span>
        </div>
    );
}
import Icon from '@/Components/Icon';
