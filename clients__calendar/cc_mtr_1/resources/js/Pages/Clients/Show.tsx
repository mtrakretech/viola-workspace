import ClientLogoSet from '@/Components/ClientLogoSet';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { getTaskMode, getTaskModeLabel, getTaskModeStatus } from '@/lib/taskMode';
import { Client, PageProps, Task } from '@/types';
import { Head, Link, useForm } from '@inertiajs/react';
import ClientPrimaryLogo from '@/Components/ClientPrimaryLogo';
import React, { useState } from 'react';

interface ClientShowProps extends PageProps {
    client: Client;
    tasks: Task[];
    stats: {
        total_tasks: number;
        pending_prepare: number;
        pending_post: number;
        pending_production: number;
        completed: number;
    };
}

export default function ClientShow({ client, tasks, stats, auth }: ClientShowProps) {
    const [expandedTaskId, setExpandedTaskId] = useState<number | null>(null);

    if (window.self !== window.top) {
        return <ClientFolder client={client} canEdit={auth.isSuperAdmin} />;
    }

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


type ClientSection = 'Brief' | 'Logos' | 'Fonts' | 'Brand Assets';
const CLIENT_SECTIONS: { name: ClientSection; description: string; symbol: string; color: string }[] = [
    { name: 'Brief', description: 'Strategy & Directives', symbol: '▤', color: '#8b5cf6' },
    { name: 'Logos', description: 'Vectors & Marks', symbol: '◇', color: '#ec4899' },
    { name: 'Fonts', description: 'Typography & Glyphs', symbol: 'T', color: '#3b82f6' },
    { name: 'Brand Assets', description: 'Colors & Guidelines', symbol: '◈', color: '#f59e0b' },
];

function ClientFolder({ client, canEdit }: { client: Client; canEdit: boolean }) {
    const [showPrintSettings, setShowPrintSettings] = useState(false);
    const form = useForm({ print_primary_color: client.print_primary_color || '#0F3F35', print_accent_color: client.print_accent_color || '#FFD22E', print_reel_color: client.print_reel_color || '#FF3366', print_text_color: client.print_text_color || '#FFFFFF', main_logo: null as File | null, _method: 'put' });
    const [preview, setPreview] = useState<string | null>(null);
    const closeSettings = () => { setShowPrintSettings(false); form.clearErrors(); if (preview) URL.revokeObjectURL(preview); setPreview(null); };
    const openSettings = () => { form.setData({ print_primary_color: client.print_primary_color || '#0F3F35', print_accent_color: client.print_accent_color || '#FFD22E', print_reel_color: client.print_reel_color || '#FF3366', print_text_color: client.print_text_color || '#FFFFFF', main_logo: null, _method: 'put' }); setShowPrintSettings(true); };
    const [section, setSection] = useState<ClientSection | null>(null);
    const [search, setSearch] = useState('');
    const sections = CLIENT_SECTIONS.filter(item => `${item.name} ${item.description}`.toLowerCase().includes(search.toLowerCase()));

    return <AuthenticatedLayout title={client.name}>
        <Head title={client.name} />
        <div className="client-folder-view">
            <div className="client-folder-breadcrumb">
                <Link href="/clients-calendar/clients" aria-label="Back to client folders">←</Link>
                <Link href="/clients-calendar/clients">Clients</Link><span>›</span>
                {section ? <><button type="button" onClick={() => setSection(null)}>{client.name}</button><span>›</span><strong>{section}</strong></> : <strong>{client.name}</strong>}
            </div>
            {section ? <section className="client-folder-section">
                <button type="button" className="client-folder-back" onClick={() => setSection(null)}>← Back to folders</button>
                <h1>{section}</h1>
                {section === 'Logos' && client.main_logo_url ? <div className="client-folder-content"><img className="client-folder-saved-logo" src={client.main_logo_url} alt={`${client.name} logo`} /><p>Main logo</p></div>
                    : section === 'Brief' && client.description ? <div className="client-folder-content"><p className="client-folder-description">{client.description}</p></div>
                    : <div className="client-folder-empty">No {section.toLowerCase()} added yet.</div>}
            </section> : <>
                <div className="client-folder-overview">
                    <ClientPrimaryLogo client={client} className="client-folder-overview-logo" />
                    <div><h1>{client.name}</h1><p>{client.is_active ? 'Active client' : 'Inactive client'}</p></div>{canEdit && <button type="button" className="client-print-settings-open" onClick={openSettings}>Print settings</button>}
                </div>
                <div className="client-folder-heading"><div><h2>Client Assets &amp; Subfolders</h2><p>Organize this client’s brand information and assets.</p></div>
                    <label><span className="client-folder-search-label">Search folders</span><input type="search" placeholder="Search folders..." value={search} onChange={event => setSearch(event.target.value)} /></label>
                </div>
                <div className="client-subfolder-grid">
                    {sections.map(item => <button type="button" key={item.name} className="client-subfolder" onClick={() => setSection(item.name)}>
                        <svg viewBox="0 0 320 224" aria-hidden="true" preserveAspectRatio="none"><path d="M 18 54 C 18 42 27 32 40 32 L 108 32 C 117 32 123 36 129 43 L 140 55 C 144 60 149 62 156 62 L 280 62 C 293 62 302 71 302 84 L 302 188 C 302 201 293 210 280 210 L 40 210 C 27 210 18 201 18 188 Z" /></svg>
                        <span className="client-subfolder-icon" style={{ color: item.color }}>{item.symbol}</span>
                        <span className="client-subfolder-copy"><strong>{item.name}</strong><small>{item.description}</small></span>
                    </button>)}
                </div>
                {sections.length === 0 && <div className="client-folder-empty">No folders match your search.</div>}
            </>}
        </div>
        {showPrintSettings && <div className="modal-backdrop" onClick={closeSettings}><div className="modal client-profile-print-modal" role="dialog" aria-modal="true" aria-labelledby="client-print-title" onClick={event => event.stopPropagation()}>
            <h2 id="client-print-title">Print settings</h2><p>Customize this client’s portrait calendar.</p>
            <form onSubmit={event => { event.preventDefault(); form.post(`/clients-calendar/clients/${client.id}`, { forceFormData: true, preserveScroll: true, onSuccess: closeSettings }); }}>
                <div className="client-print-profile-logo">{(preview || client.main_logo_url) && <img src={preview || client.main_logo_url || ''} alt="Client logo preview" />}<div><strong>Main client logo</strong><small>Used in the portrait print header.</small><input type="file" aria-label="Main client logo" accept="image/jpeg,image/png,image/gif,image/svg+xml,image/webp" onChange={event => { const file = event.target.files?.[0] || null; if (preview) URL.revokeObjectURL(preview); setPreview(file ? URL.createObjectURL(file) : null); form.setData('main_logo', file); }} /></div></div>
                <div className="client-print-color-grid">{([{ key: 'print_primary_color', label: 'Main dark color' }, { key: 'print_accent_color', label: 'Month and post color' }, { key: 'print_reel_color', label: 'Reel marker color' }, { key: 'print_text_color', label: 'Text color' }] as const).map(({ key, label }) => <label className="client-print-color-field" key={key}><span className="client-print-color-label">{label}</span><span className="client-print-color-control"><input type="color" aria-label={`${label} picker`} value={/^#[0-9a-f]{6}$/i.test(form.data[key]) ? form.data[key] : '#000000'} onChange={event => form.setData(key, event.target.value.toUpperCase())} /><input className="form-input" aria-label={label} value={form.data[key]} maxLength={7} pattern="#[0-9A-Fa-f]{6}" required onChange={event => form.setData(key, event.target.value.toUpperCase())} /></span>{form.errors[key] && <span className="form-error">{form.errors[key]}</span>}</label>)}</div>
                {Object.values(form.errors).length > 0 && <div className="form-error" role="alert">{Object.values(form.errors).map((error, index) => <p key={index}>{error}</p>)}</div>}
                <div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={closeSettings} disabled={form.processing}>Cancel</button><button className="btn btn-primary" type="submit" disabled={form.processing}>{form.processing ? 'Saving...' : 'Save changes'}</button></div>
            </form>
        </div></div>}
    </AuthenticatedLayout>;
}
