import ClientPrimaryLogo from '@/Components/ClientPrimaryLogo';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, usePage, router, useForm } from '@inertiajs/react';
import { PageProps, Client } from '@/types';
import { useState, FormEvent, ChangeEvent } from 'react';
import ConfirmModal from '@/Components/ConfirmModal';
import Icon from '@/Components/Icon';
import ClientFilters, { emptyClientFilters, filterClients } from './ClientFilters';

interface ClientsProps extends PageProps {
    clients: Client[];
    monthlyTargets: Record<string, { reels: number; posts: number; stories: number }>;
}

export default function ClientsIndex() {
    const { clients, auth, monthlyTargets } = usePage<ClientsProps>().props;
    const [filters, setFilters] = useState({ ...emptyClientFilters });
    const filteredClients = filterClients(clients, filters, monthlyTargets);
    const [showModal, setShowModal] = useState(false);
    const [editClient, setEditClient] = useState<Client | null>(null);
    const [activeTab, setActiveTab] = useState<'general' | 'print'>('general');
    const [mainLogoPreview, setMainLogoPreview] = useState<string | null>(null);
    const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const form = useForm<{
        name: string;
        monthly_reels: string;
        monthly_posts: string;
        monthly_stories: string;
        description: string;
        is_active: boolean;
        main_logo: File | null;
        print_primary_color: string;
        print_accent_color: string;
        print_reel_color: string;
        print_text_color: string;
        prepare_logo: File | null;
        post_logo: File | null;
        production_logo: File | null;
        cgi_logo: File | null;
    }>({
        name: '',
        monthly_reels: '0',
        monthly_posts: '0',
        monthly_stories: '0',
        description: '',
        is_active: true,
        main_logo: null,
        print_primary_color: '#0F3F35',
        print_accent_color: '#FFD22E',
        print_reel_color: '#FF3366',
        print_text_color: '#FFFFFF',
        prepare_logo: null,
        post_logo: null,
        production_logo: null,
        cgi_logo: null,
    });

    const openCreate = () => {
        form.clearErrors();
        form.reset();
        setEditClient(null);
        setMainLogoPreview(null);
        setActiveTab('general');
        setShowModal(true);
    };

    const openEdit = (client: Client) => {
        form.clearErrors();
        setEditClient(client);
        form.setData({
            name: client.name,
            monthly_reels: String(client.monthly_reels ?? 0),
            monthly_posts: String(client.monthly_posts ?? 0),
            monthly_stories: String(client.monthly_stories ?? 0),
            description: client.description || '',
            is_active: client.is_active,
            main_logo: null,
            print_primary_color: client.print_primary_color || '#0F3F35',
            print_accent_color: client.print_accent_color || '#FFD22E',
            print_reel_color: client.print_reel_color || '#FF3366',
            print_text_color: client.print_text_color || '#FFFFFF',
            prepare_logo: null,
            post_logo: null,
            production_logo: null,
            cgi_logo: null,
        });
        setMainLogoPreview(client.main_logo_url || null);
        setActiveTab('general');
        setShowModal(true);
    };

    const handleMainLogoChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) {
            return;
        }

        form.setData('main_logo', file);
        setMainLogoPreview(URL.createObjectURL(file));
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;
        const formData = new FormData();
        formData.append('name', form.data.name);
        for (const field of ['monthly_reels', 'monthly_posts', 'monthly_stories'] as const) {
            formData.append(field, form.data[field]);
        }
        formData.append('description', form.data.description);
        formData.append('is_active', form.data.is_active ? '1' : '0');
        formData.append('print_primary_color', form.data.print_primary_color);
        formData.append('print_accent_color', form.data.print_accent_color);
        formData.append('print_reel_color', form.data.print_reel_color);
        formData.append('print_text_color', form.data.print_text_color);

        if (form.data.main_logo) {
            formData.append('main_logo', form.data.main_logo);
        }
        if (form.data.prepare_logo) {
            formData.append('prepare_logo', form.data.prepare_logo);
        }
        if (form.data.post_logo) {
            formData.append('post_logo', form.data.post_logo);
        }
        if (form.data.production_logo) {
            formData.append('production_logo', form.data.production_logo);
        }
        if (form.data.cgi_logo) {
            formData.append('cgi_logo', form.data.cgi_logo);
        }

        if (editClient) {
            formData.append('_method', 'PUT');
            router.post(`/clients-calendar/clients/${editClient.id}`, formData, {
                preserveScroll: true,
                onSuccess: () => { setShowModal(false); form.reset(); },
                onError: errors => form.setError(errors),
                onStart: () => setIsSubmitting(true),
                onFinish: () => setIsSubmitting(false),
            });
        } else {
            router.post('/clients-calendar/clients', formData, {
                preserveScroll: true,
                onSuccess: () => { setShowModal(false); form.reset(); },
                onError: errors => form.setError(errors),
                onStart: () => setIsSubmitting(true),
                onFinish: () => setIsSubmitting(false),
            });
        }
    };

    const handleDelete = (id: number) => {
        setConfirmDelete(id);
    };

    const executeDelete = () => {
        if (confirmDelete) {
            router.delete(`/clients-calendar/clients/${confirmDelete}`, {
                preserveScroll: true,
                onSuccess: () => setConfirmDelete(null)
            });
        }
    };

    return (
        <AuthenticatedLayout title="Clients" data-ui-title="copy-5f890bd87a4a">
            <Head title="Clients" data-ui-title="copy-5f890bd87a4a" />

            <div className="management-page-header">
                <p className="management-page-meta">{clients.length}<span data-ui-copy="copy-aa39adf8407b">clients</span></p>
                {auth.isSuperAdmin && (
                    <div className="management-page-actions">
                        <button className="btn btn-primary" onClick={openCreate} data-ui-copy="copy-14414e1d2346">+ New Client</button>
                    </div>
                )}
            </div>

            <ClientFilters value={filters} onChange={setFilters} count={filteredClients.length} total={clients.length} month={new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'Asia/Baghdad' })} />
            {filteredClients.length === 0 && <div className="empty-state"><Icon name="building" size={36} /><h2 className="empty-state-title" data-ui-copy="copy-f24fb61fc11a">No matching clients</h2><p className="empty-state-text" data-ui-copy="copy-d63fd6700d21">Try a different search or clear your filters.</p><button className="btn btn-secondary" onClick={() => setFilters({ ...emptyClientFilters })} data-ui-copy="copy-9e9302ea72ce">Clear filters</button></div>}
            <div className="workspace-client-folders">
                {filteredClients.map((client: Client) => (
                    <article key={client.id} className="workspace-client-folder">
                        <button type="button" className="workspace-client-open" onClick={() => router.get(`/clients-calendar/clients/${client.id}`)} aria-label={`Open ${client.name}`}>
                            <svg viewBox="0 0 320 224" aria-hidden="true" preserveAspectRatio="none"><path d="M 20 58 C 20 47 30 37 42 37 L 112 37 L 136 58 L 278 58 C 290 58 300 67 300 78 L 300 199 C 300 211 290 220 278 220 L 42 220 C 30 220 20 211 20 199 Z" /></svg>
                            <ClientPrimaryLogo client={client} className="workspace-client-logo" />
                            <span className="workspace-client-copy">
                                <strong>{client.name}</strong>
                                <span>{client.monthly_posts ?? 0}<span data-ui-copy="copy-b8b5709385d2">Posts · </span>{client.monthly_reels ?? 0}<span data-ui-copy="copy-5336c9fcab80">Reels · </span>{client.monthly_stories ?? 0}<span data-ui-copy="copy-b815cce58548">Stories</span></span>
                                <small>{client.tasks_count ?? 0}<span data-ui-copy="copy-e16a723bdb90">tasks · </span>{client.is_active ? <span data-ui-copy="copy-7a47709de9ee">{"Active"}</span> : <span data-ui-copy="copy-9e2ba13d35d1">{"Inactive"}</span>}</small>
                            </span>
                        </button>
                        {auth.isSuperAdmin && <details className="workspace-client-menu"><summary aria-label={`Options for ${client.name}`} data-ui-copy="copy-94d37c12b055">⋮</summary><div><button type="button" onClick={() => openEdit(client)} data-ui-copy="copy-d3b21bce8c8b">Edit client</button><button type="button" onClick={() => handleDelete(client.id)} data-ui-copy="copy-719d4b71dfc0">Delete client</button></div></details>}
                    </article>
                ))}
            </div>

            {clients.length === 0 && (
                <div className="empty-state">
                    <div className="empty-state-icon"><Icon name="building" size={40} /></div>
                    <div className="empty-state-title" data-ui-copy="copy-9113b5db7b91">No clients yet</div>
                    <div className="empty-state-text" data-ui-copy="copy-34adda00e74e">Add your first client to get started</div>
                </div>
            )}

            {/* Create/Edit Modal */}
            {showModal && (
                <div className="modal-backdrop" onClick={() => setShowModal(false)}>
                    <div className="modal client-editor-modal" role="dialog" aria-modal="true" aria-labelledby="client-editor-title" onClick={e => e.stopPropagation()}>
                        <header className="client-editor-header"><div className="client-editor-heading"><span className="client-editor-icon"><Icon name={editClient ? 'edit' : 'plus'} /></span><div><span className="client-editor-eyebrow" data-ui-copy="copy-2b0636da1a49">CLIENT FOLDER</span><h3 className="modal-title" id="client-editor-title">{editClient ? <span data-ui-copy="copy-717e6e792830">{"Edit client"}</span> : <span data-ui-copy="copy-135d125fce47">{"New client"}</span>}</h3><p>{editClient ? <span data-ui-copy="copy-f2053bdb4a84">{"Update client details and print settings."}</span> : <span data-ui-copy="copy-8e500c83c684">{"Add a client to your workspace."}</span>}</p></div></div><button type="button" className="client-editor-close" aria-label="Close" onClick={() => setShowModal(false)} data-ui-copy="copy-7858a7ecb033" data-ui-aria-label="copy-33e399f6a4c4">×</button></header>
                        
                        <div className="modal-tabs">
                            <button 
                                className={`modal-tab-btn ${activeTab === 'general' ? 'active' : ''}`}
                                onClick={() => setActiveTab('general')}
                                type="button"
                             data-ui-copy="copy-33dfb4c06f34">
                                General
                            </button>
                            <button 
                                className={`modal-tab-btn ${activeTab === 'print' ? 'active' : ''}`}
                                onClick={() => setActiveTab('print')}
                                type="button"
                             data-ui-copy="copy-04ea6c3e7f0f">
                                Print Settings
                            </button>
                        </div>

                        <form onSubmit={handleSubmit}>
                            {Object.keys(form.errors).length > 0 && <div className="form-error" role="alert">
                                {Object.values(form.errors).map((error, index) => <p key={index}>{error}</p>)}
                            </div>}
                            {activeTab === 'general' && (
                                <div className="modal-tab-content">
                                    <div className="form-group">
                                        <label className="form-label" data-ui-copy="copy-da4fc1ef5ad3">Client Name</label>
                                        <input className="form-input" value={form.data.name}
                                            onChange={e => form.setData('name', e.target.value)} required placeholder="Enter client name" data-ui-placeholder="copy-6869a9e9f88e" />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label" data-ui-copy="copy-057357873138">Description</label>
                                        <textarea className="form-textarea" value={form.data.description}
                                            onChange={e => form.setData('description', e.target.value)} placeholder="Optional description..." data-ui-placeholder="copy-b53da7e9d2b8" />
                                    </div>
                                    <div className="form-group">
                                        <span className="form-label" data-ui-copy="copy-b6d4d6426bd1">Monthly planned quantities</span>
                                        <div className="client-target-inputs">
                                            {[
                                                { field: 'monthly_reels' as const, label: 'Reels' },
                                                { field: 'monthly_posts' as const, label: 'Posts' },
                                                { field: 'monthly_stories' as const, label: 'Stories' },
                                            ].map(({ field, label }) => <label key={field}>
                                                <span className="form-label">{label}</span>
                                                <input className="form-input" type="number" min={0} max={10000} step={1} required value={form.data[field]} onChange={event => form.setData(field, event.target.value)} />
                                                {form.errors[field] && <span className="form-error">{form.errors[field]}</span>}
                                            </label>)}
                                        </div>
                                        <p className="batch-task-help" data-ui-copy="copy-a7446a2a21f7">Planning targets only. Tasks are added separately.</p>
                                    </div>
                                    <div className="form-group">
                                        <label className="management-checkbox-row">
                                            <input type="checkbox" checked={form.data.is_active}
                                                onChange={e => form.setData('is_active', e.target.checked)} />
                                            <span className="form-label" style={{ marginBottom: 0 }} data-ui-copy="copy-e8182d749468">Active Client</span>
                                        </label>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'print' && (
                                <div className="modal-tab-content">
                                    <div className="form-group">
                                        <label className="form-label" data-ui-copy="copy-e7cd7421714f">Portrait Print Template</label>
                                        <div className="client-print-template-card">
                                            <div className="client-phase-logo-row">
                                                {mainLogoPreview ? (
                                                    <img
                                                        src={mainLogoPreview}
                                                        alt="Main logo preview"
                                                        className="client-phase-logo-preview"
                                                    />
                                                ) : (
                                                    <div className="task-client-placeholder client-phase-logo-placeholder" data-ui-copy="copy-3180c509206b">
                                                        ML
                                                    </div>
                                                )}
                                                <div className="client-phase-logo-copy">
                                                    <div className="client-phase-logo-title" data-ui-copy="copy-2a4e8cb71dee">Main client logo</div>
                                                    <div className="client-phase-logo-help" data-ui-copy="copy-e89ed4f93fae">
                                                        Used on the portrait calendar.
                                                    </div>
                                                </div>
                                            </div>
                                            <input
                                                type="file"
                                                accept="image/jpeg,image/png,image/jpg,image/gif,image/svg+xml,image/webp"
                                                onChange={handleMainLogoChange}
                                                style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}
                                            />
                                            {form.errors.main_logo && <div className="form-error">{form.errors.main_logo}</div>}

                                            <div className="client-print-color-grid">
                                                <ClientPrintColorInput
                                                    label="Main dark color"
                                                    value={form.data.print_primary_color}
                                                    onChange={value => form.setData('print_primary_color', value)}
                                                    error={form.errors.print_primary_color}
                                                />
                                                <ClientPrintColorInput
                                                    label="Month and post color"
                                                    value={form.data.print_accent_color}
                                                    onChange={value => form.setData('print_accent_color', value)}
                                                    error={form.errors.print_accent_color}
                                                />
                                                <ClientPrintColorInput
                                                    label="Reel marker color"
                                                    value={form.data.print_reel_color}
                                                    onChange={value => form.setData('print_reel_color', value)}
                                                    error={form.errors.print_reel_color}
                                                />
                                                <ClientPrintColorInput
                                                    label="Text color"
                                                    value={form.data.print_text_color}
                                                    onChange={value => form.setData('print_text_color', value)}
                                                    error={form.errors.print_text_color}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="modal-actions" style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid rgba(255, 255, 255, 0.05)' }}>
                                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)} data-ui-copy="copy-3b22633d56a2">Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                                    {isSubmitting ? <span data-ui-copy="copy-8334f91410a1">{"Saving..."}</span> : editClient ? <span data-ui-copy="copy-452e19cf0c9d">{"Save Changes"}</span> : <span data-ui-copy="copy-7e58d1984e4d">{"Create Client"}</span>}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmModal
                isOpen={confirmDelete !== null}
                title="Delete Client"
                message="Are you sure you want to delete this client? All associated tasks will also be removed."
                type="danger"
                onConfirm={executeDelete}
                onCancel={() => setConfirmDelete(null)} data-ui-title="copy-e3a5f44bf7c6"
            />
        </AuthenticatedLayout>
    );
}

function ClientPrintColorInput({
    label,
    value,
    onChange,
    error,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    error?: string;
}) {
    return (
        <label className="client-print-color-field">
            <span className="client-print-color-label">{label}</span>
            <span className="client-print-color-control">
                <input
                    type="color"
                    value={value}
                    onChange={event => onChange(event.target.value.toUpperCase())}
                    aria-label={label}
                />
                <input
                    className="form-input"
                    value={value}
                    onChange={event => onChange(event.target.value.toUpperCase())}
                    maxLength={7}
                    pattern="^#[0-9A-Fa-f]{6}$"
                />
            </span>
            {error && <span className="form-error">{error}</span>}
        </label>
    );
}
