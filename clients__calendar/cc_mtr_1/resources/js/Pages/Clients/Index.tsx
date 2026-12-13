import { workspaceRequest } from '../../../../../../src/lib/workspace-request';
import { useWorkspaceDialog } from "../../../../../../src/lib/useWorkspaceDialog";
import FolderFloat from '@/Components/FolderFloat';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, usePage, router, useForm } from '@inertiajs/react';
import { PageProps, Client } from '@/types';
import { useRef, useEffect, useState, FormEvent, ChangeEvent, type CSSProperties } from 'react';
import SatisfyingDeleteModal from '../../../../../../src/components/common/SatisfyingDeleteModal';
import Icon from '@/Components/Icon';

interface ClientsProps extends PageProps {
    clients: Client[];
    folderAssets: Record<string, { id: number; category: string; name: string }[]>;
    canDownloadFolderAssets: boolean;
}

export default function ClientsIndex() {
    const { clients, auth, folderAssets, canDownloadFolderAssets } = usePage<ClientsProps>().props;
    const [updates,setUpdates]=useState<{clients:Record<string,number>;through:Record<string,number>}>({clients:{},through:{}});
    useEffect(()=>{let active=true;workspaceRequest('section-updates').then(data=>{if(active)setUpdates(data);}).catch(()=>{});return()=>{active=false;};},[]);
    const [showModal, setShowModal] = useState(false);
    const editorPanel = useRef<HTMLDivElement>(null);
    useWorkspaceDialog(editorPanel, showModal, () => setShowModal(false));
    const [openMenu, setOpenMenu] = useState<number | null>(null);
    const [openFolderId, setOpenFolderId] = useState<number | null>(null);
    useEffect(() => {
        if (openMenu === null) return;
        const outside = (event: PointerEvent) => {
            if (!(event.target as Element).closest('.workspace-client-menu')) setOpenMenu(null);
        };
        document.addEventListener('pointerdown', outside);
        return () => document.removeEventListener('pointerdown', outside);
    }, [openMenu]);
    const [editClient, setEditClient] = useState<Client | null>(null);
    const [activeTab, setActiveTab] = useState<'general' | 'print'>('general');
    const [mainLogoPreview, setMainLogoPreview] = useState<string | null>(null);
    useEffect(() => () => { if (mainLogoPreview?.startsWith('blob:')) URL.revokeObjectURL(mainLogoPreview); }, [mainLogoPreview]);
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

    const executeDelete = () => new Promise<void>((resolve, reject) => {
        if (confirmDelete === null) { reject(new Error('Select a client to delete.')); return; }
        let settled = false;
        let cancel: (() => void) | undefined;
        const timeout = window.setTimeout(() => { if (!settled) { settled = true; cancel?.(); reject(new Error('The server did not confirm deletion. Refresh to check the client before retrying.')); } }, 15000);
        router.delete(`/clients-calendar/clients/${confirmDelete}`, {
            preserveScroll: true,
            onCancelToken: token => { cancel = () => token.cancel(); },
            onSuccess: () => { if (!settled) { settled = true; window.clearTimeout(timeout); resolve(); } },
            onError: errors => { if (!settled) { settled = true; window.clearTimeout(timeout); reject(new Error(Object.values(errors)[0] || 'Could not delete the client.')); } },
            onCancel: () => { if (!settled) { settled = true; window.clearTimeout(timeout); reject(new Error('Deletion was cancelled.')); } },
            onFinish: () => { if (!settled) { settled = true; window.clearTimeout(timeout); reject(new Error('The server did not confirm deletion.')); } },
        });
    });

    return (
        <AuthenticatedLayout title="Clients" chrome={false} data-ui-title="copy-5f890bd87a4a">
            <Head title="Clients" data-ui-title="copy-5f890bd87a4a" />

            {!auth.isClient && <div className="management-page-header client-assets-toolbar">
                <p className="management-page-meta">{clients.length}{' '}<span data-ui-copy="copy-aa39adf8407b">clients</span></p>
                {auth.isSuperAdmin && (
                    <div className="management-page-actions">
                        <button className="btn btn-primary" onClick={openCreate} data-ui-copy="copy-14414e1d2346">+ New Client</button>
                    </div>
                )}
            </div>}

            {[true, false].map(active => {
                const group = clients.filter(client => client.is_active === active);
                if (!group.length) return null;
                const title = active ? 'Active clients' : 'Inactive clients';
                return <section key={title} className="workspace-client-group" data-inactive={!active} aria-label={title}>
                    {!auth.isClient && <h2><span>{title}</span><small>{group.length}</small></h2>}
                    <div className="workspace-client-folders">
                        {group.map(client => {
                            return <article key={client.id} className="workspace-client-folder" data-folder-open={openFolderId === client.id} onContextMenu={auth.isSuperAdmin ? event => {
                                event.preventDefault();
                                setOpenMenu(client.id);
                            } : undefined} onKeyDown={auth.isSuperAdmin ? event => {
                                if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
                                    event.preventDefault();
                                    setOpenMenu(client.id);
                                }
                            } : undefined} style={{ '--client-folder-color': active && /^#[0-9a-f]{6}$/i.test(client.print_primary_color || '') ? client.print_primary_color : '#303036' } as CSSProperties}>
                                {(updates.clients[String(client.id)]>0) && <span className="client-update-badge" aria-label={updates.clients[String(client.id)]+' unread updates'} style={{position:'absolute',top:8,right:8,zIndex:4,display:'grid',placeItems:'center',minWidth:20,height:20,boxSizing:'border-box',borderRadius:999,padding:'0 4px',background:'#dc2626',color:'#fff',fontSize:11,lineHeight:1,fontWeight:700,pointerEvents:'none'}}>{updates.clients[String(client.id)]>99?'99+':updates.clients[String(client.id)]}</span>}
                                <FolderFloat client={client} assets={folderAssets[String(client.id)] ?? []} canDownload={canDownloadFolderAssets} open={openFolderId === client.id} onOpenChange={open => setOpenFolderId(open ? client.id : null)} />
                                {auth.isSuperAdmin && openMenu === client.id && <div className="workspace-client-menu client-admin-context" data-open={openMenu === client.id} onKeyDown={event => {
                                    if (event.key !== 'Escape' || openMenu !== client.id) return;
                                    event.stopPropagation();
                                    setOpenMenu(null);
                                    event.currentTarget.closest('article')?.querySelector<HTMLButtonElement>('.folder-float__trigger')?.focus();
                                }}>
                                    {openMenu === client.id && <div>
                                        <Link autoFocus href={`/clients-calendar/clients/${client.id}`}>Manage files</Link>
                                        <button type="button" onClick={() => { setOpenMenu(null); openEdit(client); }}><Icon name="edit" size={15} />Edit client</button>
                                        <button type="button" onClick={() => { setOpenMenu(null); handleDelete(client.id); }}><Icon name="trash" size={15} />Delete client</button>
                                    </div>}
                                </div>}
                            </article>;
                        })}
                    </div>
                </section>;
            })}

            {clients.length === 0 && (
                <div className="empty-state">
                    <div className="empty-state-icon"><Icon name="building" size={40} /></div>
                    <div className="empty-state-title" data-ui-copy="copy-9113b5db7b91">No clients yet</div>
                    <div className="empty-state-text" data-ui-copy="copy-34adda00e74e">Add your first client to get started</div>
                </div>
            )}

            {/* Create/Edit Modal */}
            {showModal && (
                <div className="modal-backdrop workspace-centered-overlay" onClick={() => setShowModal(false)}>
                    <div ref={editorPanel} className="modal client-editor-modal workspace-centered-panel glass-surface" role="dialog" aria-modal="true" aria-labelledby="client-editor-title" onClick={e => e.stopPropagation()}>
                        <header className="client-editor-header"><div className="client-editor-heading"><span className="client-editor-icon"><Icon name={editClient ? 'edit' : 'plus'} /></span><div><span className="client-editor-eyebrow" data-ui-copy="copy-2b0636da1a49">CLIENT FOLDER</span><h3 className="modal-title" id="client-editor-title">{editClient ? <span data-ui-copy="copy-717e6e792830">{"Edit client"}</span> : <span data-ui-copy="copy-135d125fce47">{"New client"}</span>}</h3><p>{editClient ? <span data-ui-copy="copy-f2053bdb4a84">{"Update client details and print settings."}</span> : <span data-ui-copy="copy-8e500c83c684">{"Add a client to your workspace."}</span>}</p></div></div><button type="button" className="client-editor-close workspace-editor-close glass-surface glass-button" aria-label="Close" onClick={() => setShowModal(false)} data-ui-copy="copy-7858a7ecb033" data-ui-aria-label="copy-33e399f6a4c4">×</button></header>
                        
                        <div className="modal-tabs" aria-label="Client editor sections">
                            <button 
                                className={`modal-tab-btn ${activeTab === 'general' ? 'active' : ''}`}
                                aria-pressed={activeTab === 'general'} onClick={() => setActiveTab('general')}
                                type="button"
                             data-ui-copy="copy-33dfb4c06f34">
                                <Icon name="building" size={16} /> General
                            </button>
                            <button 
                                className={`modal-tab-btn ${activeTab === 'print' ? 'active' : ''}`}
                                aria-pressed={activeTab === 'print'} onClick={() => setActiveTab('print')}
                                type="button"
                             data-ui-copy="copy-04ea6c3e7f0f">
                                <Icon name="printer" size={16} /> Print settings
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
                                                { field: 'monthly_posts' as const, label: 'Designs' },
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
                                <button type="submit" className="btn workspace-editor-primary glass-surface glass-button" disabled={isSubmitting}>
                                    {isSubmitting ? <span data-ui-copy="copy-8334f91410a1">{"Saving..."}</span> : editClient ? <span data-ui-copy="copy-452e19cf0c9d">{"Save Changes"}</span> : <span data-ui-copy="copy-7e58d1984e4d">{"Create Client"}</span>}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <SatisfyingDeleteModal
                isOpen={confirmDelete !== null}
                title="Delete client?"
                itemName={clients.find(client => client.id === confirmDelete)?.name}
                description="Are you sure you want to delete this client? All associated tasks will also be removed."
                onClose={() => setConfirmDelete(null)}
                onConfirmDelete={executeDelete}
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
                    value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'}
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
