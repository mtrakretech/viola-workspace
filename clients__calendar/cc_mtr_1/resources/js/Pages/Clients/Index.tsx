import ClientLogoSet from '@/Components/ClientLogoSet';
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
        <AuthenticatedLayout title="Clients">
            <Head title="Clients" />

            <div className="management-page-header">
                <p className="management-page-meta">{clients.length} clients</p>
                {auth.isSuperAdmin && (
                    <div className="management-page-actions">
                        <button className="btn btn-primary" onClick={openCreate}>+ New Client</button>
                    </div>
                )}
            </div>

            <ClientFilters value={filters} onChange={setFilters} count={filteredClients.length} total={clients.length} month={new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'Asia/Baghdad' })} />
            {filteredClients.length === 0 && <div className="empty-state"><Icon name="building" size={36} /><h2 className="empty-state-title">No matching clients</h2><p className="empty-state-text">Try a different search or clear your filters.</p><button className="btn btn-secondary" onClick={() => setFilters({ ...emptyClientFilters })}>Clear filters</button></div>}
            {/* Client Cards Grid */}
            <div className="clients-grid">
                {filteredClients.map((client: Client) => (
                    <div key={client.id} className="card client-card">
                        <div
                            className="client-card-header"
                            onClick={() => router.get(`/clients-calendar/clients/${client.id}`)}
                        >
                            <div className="client-card-top">
                                <ClientLogoSet client={client} size="md" />
                                <span className={`badge client-card-status ${client.is_active ? 'badge-success' : 'badge-danger'} `}>
                                    {client.is_active ? 'Active' : 'Inactive'}
                                </span>
                            </div>
                            <div className="client-card-copy">
                                <div className="client-card-title">{client.name}</div>
                                <div className="client-card-meta">
                                    {client.tasks_count || 0} tasks
                                </div>
                            </div>
                        </div>
                        {client.description && (
                            <p className="client-card-description">
                                {client.description}
                            </p>
                        )}
                        <div className="client-monthly-targets" aria-label="Monthly planned quantities">
                            {[
                                { label: 'Reels', value: client.monthly_reels },
                                { label: 'Posts', value: client.monthly_posts },
                                { label: 'Stories', value: client.monthly_stories },
                            ].map(item => <div key={item.label}><span>{item.label}</span><strong>{item.value ?? 0}</strong></div>)}
                        </div>
                        {auth.isSuperAdmin && (
                            <div className="client-card-actions">
                                <button className="btn btn-ghost btn-sm" onClick={() => openEdit(client)}><Icon name="edit" /> Edit</button>
                                <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(client.id)} style={{ color: 'var(--color-danger)' }}><Icon name="trash" /> Delete</button>
                            </div>
                        )}
                    </div>
                ))}
            </div>

            {clients.length === 0 && (
                <div className="empty-state">
                    <div className="empty-state-icon"><Icon name="building" size={40} /></div>
                    <div className="empty-state-title">No clients yet</div>
                    <div className="empty-state-text">Add your first client to get started</div>
                </div>
            )}

            {/* Create/Edit Modal */}
            {showModal && (
                <div className="modal-backdrop" onClick={() => setShowModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <h3 className="modal-title"><Icon name={editClient ? 'edit' : 'plus'} /> {editClient ? 'Edit Client' : 'New Client'}</h3>
                        
                        <div className="modal-tabs">
                            <button 
                                className={`modal-tab-btn ${activeTab === 'general' ? 'active' : ''}`}
                                onClick={() => setActiveTab('general')}
                                type="button"
                            >
                                General
                            </button>
                            <button 
                                className={`modal-tab-btn ${activeTab === 'print' ? 'active' : ''}`}
                                onClick={() => setActiveTab('print')}
                                type="button"
                            >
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
                                        <label className="form-label">Client Name</label>
                                        <input className="form-input" value={form.data.name}
                                            onChange={e => form.setData('name', e.target.value)} required placeholder="Enter client name" />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Description</label>
                                        <textarea className="form-textarea" value={form.data.description}
                                            onChange={e => form.setData('description', e.target.value)} placeholder="Optional description..." />
                                    </div>
                                    <div className="form-group">
                                        <span className="form-label">Monthly planned quantities</span>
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
                                        <p className="batch-task-help">Planning targets only. Tasks are added separately.</p>
                                    </div>
                                    <div className="form-group">
                                        <label className="management-checkbox-row">
                                            <input type="checkbox" checked={form.data.is_active}
                                                onChange={e => form.setData('is_active', e.target.checked)} />
                                            <span className="form-label" style={{ marginBottom: 0 }}>Active Client</span>
                                        </label>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'print' && (
                                <div className="modal-tab-content">
                                    <div className="form-group">
                                        <label className="form-label">Portrait Print Template</label>
                                        <div className="client-print-template-card">
                                            <div className="client-phase-logo-row">
                                                {mainLogoPreview ? (
                                                    <img
                                                        src={mainLogoPreview}
                                                        alt="Main logo preview"
                                                        className="client-phase-logo-preview"
                                                    />
                                                ) : (
                                                    <div className="task-client-placeholder client-phase-logo-placeholder">
                                                        ML
                                                    </div>
                                                )}
                                                <div className="client-phase-logo-copy">
                                                    <div className="client-phase-logo-title">Main client logo</div>
                                                    <div className="client-phase-logo-help">
                                                        Used in the new A4 portrait client print header. Existing clients can leave it empty.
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
                                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                                    {isSubmitting ? 'Saving...' : editClient ? 'Save Changes' : 'Create Client'}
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
                onCancel={() => setConfirmDelete(null)}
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
