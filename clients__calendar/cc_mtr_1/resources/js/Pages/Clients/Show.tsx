import axios from 'axios';
import ClientLogoSet from '@/Components/ClientLogoSet';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { getTaskMode, getTaskModeLabel, getTaskModeStatus } from '@/lib/taskMode';
import { Client, PageProps, Task } from '@/types';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import ClientPrimaryLogo from '@/Components/ClientPrimaryLogo';
import React, { useState } from 'react';

interface ClientShowProps extends PageProps {
    client: Client;
    assets: ClientAsset[];
    tasks: Task[];
    stats: {
        total_tasks: number;
        pending_prepare: number;
        pending_post: number;
        pending_production: number;
        completed: number;
    };
}

export default function ClientShow({ client, assets, tasks, stats, auth }: ClientShowProps) {
    const [expandedTaskId, setExpandedTaskId] = useState<number | null>(null);

    const requestedSection = new URL(usePage().url, window.location.origin).searchParams.get('section');
    const initialSection = CLIENT_SECTIONS.find(({ name }) => name === requestedSection)?.name ?? null;
    if (window.self !== window.top || initialSection) {
        return <ClientFolder key={`${client.id}:${initialSection}`} initialSection={initialSection} authCanDownload={auth.isSuperAdmin || auth.permissions.includes('workspace-assets-download')} client={client} assets={assets} canEdit={auth.isSuperAdmin} canUpload={auth.isSuperAdmin || auth.permissions.includes('workspace-assets-upload')} />;
    }

    return (
        <AuthenticatedLayout title={`${client.name} Dashboard`}>
            <Head title={`${client.name} Dashboard`} />

            <div className="client-show-hero">
                <button className="btn btn-ghost btn-icon client-show-back-button" onClick={() => window.history.back()} title="Go Back" data-ui-copy="copy-60e47084d356" data-ui-title="copy-1c7fed898876">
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
                <StatCard label="Pending Prepare" value={stats.pending_prepare} color="#a9a9a9" />
                <StatCard label="Pending Production" value={stats.pending_production} color="#989898" />
                <StatCard label="Pending Post" value={stats.pending_post} color="#10B981" />
                <StatCard label="Fully Completed" value={stats.completed} color="var(--color-text-gold)" />
            </div>

            <div className="card">
                <div className="card-header" style={{ marginBottom: '20px' }}>
                    <h2 className="card-title" data-ui-copy="copy-c30f0d5a38d7">Detailed Work Review</h2>
                </div>

                {tasks.length > 0 ? (
                    <>
                    <div className="table-container management-table-desktop">
                        <table>
                            <thead>
                                <tr>
                                    <th data-ui-copy="copy-2dee02ead247">Work Type</th>
                                    <th data-ui-copy="copy-c9379e8d2563">Assigned To</th>
                                    <th data-ui-copy="copy-f19584e95968">Prepare Date</th>
                                    <th data-ui-copy="copy-62883b8606f7">Production Date</th>
                                    <th data-ui-copy="copy-b5b4938468e4">Post Date</th>
                                    <th data-ui-copy="copy-a855c047f564">Mode Status</th>
                                    <th data-ui-copy="copy-b9e7e2547547">Actions</th>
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
                                                        {expandedTaskId === task.id ? <span data-ui-copy="copy-7b4c7f495a86">{"Hide Notes"}</span> : <span data-ui-copy="copy-72d45105c6f6">{"Notes"}</span>}
                                                    </button>
                                                </td>
                                            </tr>

                                            {expandedTaskId === task.id && (
                                                <tr>
                                                    <td colSpan={8} style={{ padding: 0 }}>
                                                        <div style={{ padding: '16px 24px', background: 'rgba(0,0,0,0.15)', borderBottom: '1px solid var(--color-border)' }}>
                                                            <h4 style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }} data-ui-copy="copy-bde25d4a01c4">Task Notes</h4>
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
                                                                {task.notes || <span data-ui-copy="copy-ba33342d7b2f">{"No notes were provided for this task."}</span>}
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
                                            {expandedTaskId === task.id ? <span data-ui-copy="copy-7b4c7f495a86">{"Hide Notes"}</span> : <span data-ui-copy="copy-72d45105c6f6">{"Notes"}</span>}
                                        </button>
                                    </div>

                                    <div className="client-task-mobile-grid">
                                        <div className="client-task-mobile-field">
                                            <span className="management-mobile-card-label" data-ui-copy="copy-c9379e8d2563">Assigned To</span>
                                            <span>{task.user?.name || '—'}</span>
                                        </div>
                                        <div className="client-task-mobile-field">
                                            <span className="management-mobile-card-label" data-ui-copy="copy-36f48b1174ae">Prepare</span>
                                            {renderDateStatus(task.prepare_date, task.prepare_status, 'Prepared')}
                                        </div>
                                        <div className="client-task-mobile-field">
                                            <span className="management-mobile-card-label" data-ui-copy="copy-4826393b6e74">Production</span>
                                            {renderDateStatus(task.production_date, task.production_status, 'Produced')}
                                        </div>
                                        <div className="client-task-mobile-field">
                                            <span className="management-mobile-card-label" data-ui-copy="copy-407fc573ba77">Post</span>
                                            {renderDateStatus(task.scheduled_date, task.status, 'Posted')}
                                        </div>
                                    </div>

                                    {expandedTaskId === task.id && (
                                        <div className="client-task-mobile-notes">
                                            <h4 className="client-task-mobile-notes-title" data-ui-copy="copy-bde25d4a01c4">Task Notes</h4>
                                            <div className="client-task-mobile-notes-body">
                                                {task.notes || <span data-ui-copy="copy-ba33342d7b2f">{"No notes were provided for this task."}</span>}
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
                        <div className="empty-state-title" data-ui-copy="copy-73d0fc806d4a">No Work History Yet</div>
                        <div className="empty-state-text" data-ui-copy="copy-25af043f2482">No tasks have been assigned to this client yet.</div>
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
        return <span style={{ color: 'var(--color-text-muted)' }} data-ui-copy="copy-0988b8eb78d4">—</span>;
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <span>{new Date(date).toLocaleDateString()}</span>
            <span className={'badge task-status-badge ' + (status === 'completed' ? 'task-status-done' : 'task-status-pending')}>
                <Icon name={status === 'completed' ? 'check' : 'clock'} /> {status === 'completed' ? doneLabel : <span data-ui-copy="copy-51e1072ae6bb">{"Pending"}</span>}
            </span>
        </div>
    );
}
import Icon, { type IconName } from '@/Components/Icon';


type ClientSection = 'Brief' | 'Logos' | 'Fonts' | 'Brand Assets' | 'Video Outro';
type ClientAsset = { id: number; category: ClientSection; name: string };
const CLIENT_SECTIONS: { name: ClientSection; description: string; icon: IconName; color: string }[] = [
    { name: 'Brief', description: 'Strategy & Directives', icon: 'clipboard', color: '#e4ce92' },
    { name: 'Logos', description: 'Vectors & Marks', icon: 'image', color: '#f2a6be' },
    { name: 'Fonts', description: 'Typography & Glyphs', icon: 'text', color: '#a8c4fb' },
    { name: 'Brand Assets', description: 'Colors & Guidelines', icon: 'layers', color: '#90dabb' },
    { name: 'Video Outro', description: 'Video end cards', icon: 'film', color: '#c8b4fd' },
];

function ClientFolder({ initialSection, authCanDownload, client, assets, canEdit, canUpload }: { initialSection: ClientSection | null; authCanDownload: boolean; client: Client; assets: ClientAsset[]; canEdit: boolean; canUpload: boolean }) {
    const [showPrintSettings, setShowPrintSettings] = useState(false);
    const form = useForm({ print_primary_color: client.print_primary_color || '#0F3F35', print_accent_color: client.print_accent_color || '#FFD22E', print_reel_color: client.print_reel_color || '#FF3366', print_text_color: client.print_text_color || '#FFFFFF', main_logo: null as File | null, _method: 'put' });
    const [preview, setPreview] = useState<string | null>(null);
    const closeSettings = () => { setShowPrintSettings(false); form.clearErrors(); if (preview) URL.revokeObjectURL(preview); setPreview(null); };
    const openSettings = () => { form.setData({ print_primary_color: client.print_primary_color || '#0F3F35', print_accent_color: client.print_accent_color || '#FFD22E', print_reel_color: client.print_reel_color || '#FF3366', print_text_color: client.print_text_color || '#FFFFFF', main_logo: null, _method: 'put' }); setShowPrintSettings(true); };
    const section = initialSection;
    const setSection = (next: ClientSection | null) => {
        router.get(`/clients-calendar/clients/${client.id}`, next ? { section: next } : {});
    };
    const [uploadProgress, setUploadProgress] = useState<number | null>(null);
    const [uploadError, setUploadError] = useState('');
    const uploadOriginal = async (form: HTMLFormElement | File, category: ClientSection) => {
        const file = form instanceof File ? form : new FormData(form).get('file');
        if (uploadProgress !== null) return;
        if (!(file instanceof File) || !file.size) { setUploadError('Choose a file that is not empty.'); return; }
        setUploadError('');
        setUploadProgress(0);
        try {
            const random = crypto.getRandomValues(new Uint8Array(16));
            random[6] = (random[6] & 15) | 64;
            random[8] = (random[8] & 63) | 128;
            const hex = Array.from(random, byte => byte.toString(16).padStart(2, '0')).join('');
            const transfer = hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
            const chunkSize = 1024 * 1024;
            const { data: session } = await axios.get('/clients-calendar/workspace/csrf', { headers: { Accept: 'application/json' } });
            if (!session.token) throw new Error('Session expired. Reload this page.');
            const csrf = session.token;
            for (let offset = 0; offset < file.size; offset += chunkSize) {
                const part = new FormData();
                Object.entries({ transfer, category, name: file.name, size: file.size, offset }).forEach(([key, value]) => part.append(key, String(value)));
                part.append('file', file.slice(offset, offset + chunkSize), 'chunk.bin');
                const { data } = await axios.post(`/clients-calendar/clients/${client.id}/assets`, part, { headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf }, withXSRFToken: false });
                if (data.received !== Math.min(file.size, offset + chunkSize)) throw new Error('The server did not confirm the upload.');
                setUploadProgress(Math.floor(data.received / file.size * 100));
            }
            if (form instanceof HTMLFormElement) form.reset();
            router.reload({ only: ['assets'] });
        } catch (error) {
            setUploadError(axios.isAxiosError(error) ? error.response?.data?.message || 'Upload interrupted. Please try again.' : 'Upload could not be completed.');
        } finally {
            setUploadProgress(null);
        }
    };

    const sectionAssets = assets.filter(asset => asset.category === section);
    const canDownload = authCanDownload;
    const fileLink = (url: string, name: string) => canDownload ? (
        <a className="client-download-card" href={url} download aria-label={`Download ${name}`}
            onContextMenu={event => { event.preventDefault(); event.currentTarget.click(); }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>
            <span>{name}</span>
        </a>
    ) : <span>{name}</span>;

    return <AuthenticatedLayout title={client.name}>
        <Head title={client.name} />
        <div className="client-folder-view">
            <div className="client-folder-breadcrumb">
                <Link href="/clients-calendar/clients" aria-label="Back to client folders" data-ui-aria-label="copy-e77cce15b727">←</Link>
                <Link href="/clients-calendar/clients">Clients</Link><span data-ui-copy="copy-34fe6b0fe94c">›</span>
                {section ? <><button type="button" onClick={() => setSection(null)}>{client.name}</button><span data-ui-copy="copy-34fe6b0fe94c">›</span><strong>{section}</strong></> : <strong>{client.name}</strong>}
            </div>
            {section ? <section className="client-folder-section" onPaste={event => {
                if (!canUpload || uploadProgress !== null) return;
                if ((event.target as HTMLElement).closest('input:not([type=file]),textarea,[contenteditable=true]')) return;
                const file = event.clipboardData.files[0];
                if (file) { event.preventDefault(); void uploadOriginal(file, section); }
            }}>
                <button type="button" className="client-folder-back" onClick={() => setSection(null)} data-ui-copy="copy-258bb65a90f0">← Back to folders</button>
                <header className="client-assets-heading"><div><h1>{section}</h1><p>Original files · {sectionAssets.length} files</p></div><Icon name="layers" size={28} /></header>
                {section === 'Logos' && client.main_logo_url ? <div className="client-folder-content"><img className="client-folder-saved-logo" src={client.main_logo_url} alt={`${client.name} logo`} />{fileLink(`/clients-calendar/clients/${client.id}/assets/original-logo`, `${client.name} main logo`)}</div>
                    : section === 'Brief' && client.description ? <div className="client-folder-content"><p className="client-folder-description">{client.description}</p></div>
                    : !assets.some(asset => asset.category === section) && <div className="client-folder-empty">No files added yet.</div>}
                <ul className="client-file-grid">{sectionAssets.map(asset => {
                    const url = `/clients-calendar/clients/${client.id}/assets/${asset.id}`;
                    const image = /\.(png|jpe?g|gif|webp)$/i.test(asset.name);
                    return <li className="client-folder-content" key={asset.id}>{image && canDownload ? <img className="client-file-preview" src={`${url}/preview`} alt={asset.name} loading="lazy" /> : <div className="client-file-placeholder" aria-hidden="true"><Icon name="clipboard" size={32} /><span>{asset.name.split('.').pop()?.toUpperCase()}</span></div>}{fileLink(url, asset.name)}
                        {canEdit && <button className="btn btn-ghost" type="button" onClick={() => { if (window.confirm(`Delete ${asset.name}?`)) router.delete(url, { preserveScroll: true }); }}>Delete</button>}</li>;
                })}</ul>
                {canUpload && <form key={section} className="client-folder-content client-upload-panel" onSubmit={event => event.preventDefault()}>
                    <input type="file" name="file" aria-label={`Upload to ${section}`} disabled={uploadProgress !== null} onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (file) void uploadOriginal(file, section); }} />
                    {uploadProgress !== null && <progress aria-label="Upload progress" max={100} value={uploadProgress} />}
                    {uploadError && <p role="alert">{uploadError}</p>}
                </form>}
            </section> : <>
                <div className="client-folder-overview">
                    <ClientPrimaryLogo client={client} className="client-folder-overview-logo" />
                    <div><h1>{client.name}</h1><p>{client.is_active ? <span data-ui-copy="copy-8a8ff03698b8">{"Active client"}</span> : <span data-ui-copy="copy-17ec1e48b8a2">{"Inactive client"}</span>}</p></div>{canEdit && <button type="button" className="client-print-settings-open" onClick={openSettings} aria-label="Print settings" title="Print settings"><Icon name="printer" size={20} /></button>}
                </div>
                <div className="client-subfolder-grid">
                    {CLIENT_SECTIONS.map(item => <div className="client-subfolder-item" key={item.name}><button type="button" className="client-subfolder" aria-label={item.name} title={item.name} onClick={() => setSection(item.name)}>
                        <svg className="client-folder-shape" viewBox="0 0 320 224" aria-hidden="true" preserveAspectRatio="xMidYMid meet"><path d="M 18 54 C 18 42 27 32 40 32 L 108 32 C 117 32 123 36 129 43 L 140 55 C 144 60 149 62 156 62 L 280 62 C 293 62 302 71 302 84 L 302 188 C 302 201 293 210 280 210 L 40 210 C 27 210 18 201 18 188 Z" /></svg><span className="client-subfolder-icon" style={{ color: item.color }}><Icon name={item.icon} size={20} /></span>

                    </button><span className="client-subfolder-name">{item.name}</span></div>)}
                </div>
            </>}
        </div>
        {showPrintSettings && <div className="modal-backdrop" onClick={closeSettings}><div className="modal client-profile-print-modal" role="dialog" aria-modal="true" aria-labelledby="client-print-title" onClick={event => event.stopPropagation()}>
            <header className="client-print-modal-heading"><span><Icon name="printer" size={20} /></span><div><h2 id="client-print-title" data-ui-copy="copy-7bc60f8b96eb">Print settings</h2><p>Portrait calendar</p></div><button type="button" className="client-editor-close" aria-label="Close print settings" onClick={closeSettings}><Icon name="close" size={17} /></button></header>
            <form onSubmit={event => { event.preventDefault(); form.post(`/clients-calendar/clients/${client.id}`, { forceFormData: true, preserveScroll: true, onSuccess: closeSettings }); }}>
                <div className="client-print-profile-logo">{(preview || client.main_logo_url) && <img src={preview || client.main_logo_url || ''} alt="Client logo preview" />}<div><strong data-ui-copy="copy-792a0b48e826">Main client logo</strong><small data-ui-copy="copy-7463e54b4ae4">Used in the portrait print header.</small><input type="file" aria-label="Main client logo" accept="image/jpeg,image/png,image/gif,image/svg+xml,image/webp" onChange={event => { const file = event.target.files?.[0] || null; if (preview) URL.revokeObjectURL(preview); setPreview(file ? URL.createObjectURL(file) : null); form.setData('main_logo', file); }} data-ui-aria-label="copy-69e8d5a8e2b1" /></div></div>
                <div className="client-print-color-grid">{([{ key: 'print_primary_color', label: 'Main dark color' }, { key: 'print_accent_color', label: 'Month and post color' }, { key: 'print_reel_color', label: 'Reel marker color' }, { key: 'print_text_color', label: 'Text color' }] as const).map(({ key, label }) => <label className="client-print-color-field" key={key}><span className="client-print-color-label">{label}</span><span className="client-print-color-control"><input type="color" aria-label={`${label} picker`} value={/^#[0-9a-f]{6}$/i.test(form.data[key]) ? form.data[key] : '#000000'} onChange={event => form.setData(key, event.target.value.toUpperCase())} /><input className="form-input" aria-label={label} value={form.data[key]} maxLength={7} pattern="#[0-9A-Fa-f]{6}" required onChange={event => form.setData(key, event.target.value.toUpperCase())} /></span>{form.errors[key] && <span className="form-error">{form.errors[key]}</span>}</label>)}</div>
                {Object.values(form.errors).length > 0 && <div className="form-error" role="alert">{Object.values(form.errors).map((error, index) => <p key={index}>{error}</p>)}</div>}
                <div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={closeSettings} disabled={form.processing} data-ui-copy="copy-bbd6cebeb81e">Cancel</button><button className="btn btn-primary" type="submit" disabled={form.processing}>{form.processing ? <span data-ui-copy="copy-e705f2eb28f1">{"Saving..."}</span> : <span data-ui-copy="copy-a8b5ff2d3ccf">{"Save changes"}</span>}</button></div>
            </form>
        </div></div>}
    </AuthenticatedLayout>;
}
