import { useWorkspaceDialog } from "../../../../../../src/lib/useWorkspaceDialog";
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, usePage, router, useForm } from '@inertiajs/react';
import { PageProps, Role, Permission } from '@/types';
import { useRef, useState, FormEvent } from 'react';
import ConfirmModal from '@/Components/ConfirmModal';

interface RolesProps extends PageProps {
    roles: Role[];
    permissions: Record<string, Permission[]>;
}

export default function RolesIndex() {
    const { roles, permissions } = usePage<RolesProps>().props;
    const [showModal, setShowModal] = useState(false);
    const editorPanel = useRef<HTMLDivElement>(null);
    useWorkspaceDialog(editorPanel, showModal, () => setShowModal(false));
    const [editRole, setEditRole] = useState<Role | null>(null);
    const [expandedRole, setExpandedRole] = useState<number | null>(null);
    const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

    const form = useForm({
        name: '',
        slug: '',
        description: '',
        permissions: [] as number[],
    });

    const openCreate = () => {
        form.reset();
        setEditRole(null);
        setShowModal(true);
    };

    const openEdit = (role: Role) => {
        setEditRole(role);
        form.setData({
            name: role.name,
            slug: role.slug,
            description: role.description || '',
            permissions: role.permissions?.map(p => p.id) || [],
        });
        setShowModal(true);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (editRole) {
            router.put(`/clients-calendar/roles/${editRole.id}`, form.data, {
                preserveScroll: true,
                onSuccess: () => { setShowModal(false); form.reset(); },
            });
        } else {
            form.post('/clients-calendar/roles', {
                preserveScroll: true,
                onSuccess: () => { setShowModal(false); form.reset(); },
            });
        }
    };

    const handleDelete = (id: number) => {
        setConfirmDelete(id);
    };

    const executeDelete = () => {
        if (confirmDelete) {
            router.delete(`/clients-calendar/roles/${confirmDelete}`, {
                preserveScroll: true,
                onSuccess: () => setConfirmDelete(null)
            });
        }
    };

    const togglePermission = (permId: number) => {
        const current = form.data.permissions;
        form.setData('permissions', current.includes(permId)
            ? current.filter(id => id !== permId)
            : [...current, permId]
        );
    };

    const generateSlug = (name: string) => {
        return name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    };

    return (
        <AuthenticatedLayout title="Roles & Permissions" data-ui-title="copy-746bf8df8563">
            <Head title="Roles" data-ui-title="copy-99dfe5164225" />

            <div className="management-page-header">
                <div><span className="admin-page-eyebrow" data-ui-copy="copy-9c5e9217a4f3">WORKSPACE / ACCESS</span><h1 className="admin-page-title" data-ui-copy="copy-06ce781fed30">Roles</h1><p className="management-page-meta">{roles.length}<span data-ui-copy="copy-edf77b4111ee">roles</span></p></div>
                <div className="management-page-actions">
                    <button className="btn btn-primary" onClick={openCreate} data-ui-copy="copy-c3b1deb08c12">+ New Role</button>
                </div>
            </div>

            {/* Role Cards */}
            <div className="roles-list">
                {roles.filter(role => role.slug !== 'employee').map(role => (
                    <div key={role.id} className="card role-card">
                        <div className="role-card-header">
                            <div className="role-card-copy">
                                <div className="role-card-title-row">
                                    <span className="role-card-icon" aria-hidden="true"><Icon name={role.slug === 'super-admin' ? 'lock' : 'user'} /></span>
                                    <span className="role-card-title">{role.name}</span>
                                    <span className="badge" style={{
                                        background: role.slug === 'super-admin' ? 'var(--color-primary-glow)' : 'var(--color-bg-input)',
                                        color: role.slug === 'super-admin' ? 'var(--color-primary-light)' : 'var(--color-text-muted)',
                                        border: `1px solid ${role.slug === 'super-admin' ? 'var(--color-primary)40' : 'var(--color-border)'}`,
                                    }}>{role.slug}</span>
                                </div>
                                {role.description && (
                                    <p className="role-card-description">{role.description}</p>
                                )}
                            </div>
                            <div className="role-card-actions">
                                <button className="btn btn-ghost btn-sm role-card-perms-toggle" aria-label={`${role.permissions?.length || 0} permissions`} aria-expanded={expandedRole === role.id}
                                    onClick={() => setExpandedRole(expandedRole === role.id ? null : role.id)}>
                                    {role.permissions?.length || 0} <span data-ui-copy="copy-81343fad5b5c">perms</span>
                                </button>
                                {!['super-admin'].includes(role.slug) && (
                                    <>
                                        <button className="btn btn-ghost btn-sm" aria-label={`Edit ${role.name}`} onClick={() => openEdit(role)}><Icon name="edit" /></button>
                                        {!['employee', 'production-team'].includes(role.slug) && (
                                            <button className="btn btn-ghost btn-sm" aria-label={`Delete ${role.name}`} onClick={() => handleDelete(role.id)} style={{ color: 'var(--color-danger)' }}><Icon name="trash" /></button>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>

                        {expandedRole === role.id && (
                            <div className="role-card-permissions">
                                {role.permissions?.map(perm => (
                                    <span key={perm.id} className="badge badge-success" style={{ fontSize: '11px' }}>
                                        {perm.name}
                                    </span>
                                ))}
                                {(!role.permissions || role.permissions.length === 0) && (
                                    <span style={{ color: 'var(--color-text-muted)', fontSize: '13px' }} data-ui-copy="copy-fbb934b07047">No permissions assigned</span>
                                )}
                            </div>
                        )}
                    </div>
                ))}
            </div>

            {/* Create/Edit Modal */}
            {showModal && (
                <div className="modal-backdrop workspace-centered-overlay" onClick={() => setShowModal(false)}>
                    <div ref={editorPanel} className="modal workspace-role-modal workspace-centered-panel glass-surface composer-glass" role="dialog" aria-modal="true" aria-labelledby="role-editor-title" onClick={e => e.stopPropagation()}>
                        <header className="workspace-editor-heading"><h3 id="role-editor-title" className="modal-title"><Icon name={editRole ? 'edit' : 'plus'} /> {editRole ? <span data-ui-copy="copy-920c08f89a30">{"Edit Role"}</span> : <span data-ui-copy="copy-0cbff597b24c">{"New Role"}</span>}</h3><button type="button" className="glass-button glass-surface workspace-editor-close" aria-label="Close role editor" onClick={() => setShowModal(false)}>×</button></header>
                        <form onSubmit={handleSubmit}>
                            <div className="roles-modal-grid">
                                <div className="form-group">
                                    <label className="form-label" data-ui-copy="copy-f3cc7c53e01f">Role Name</label>
                                    <input className="form-input" value={form.data.name}
                                        onChange={e => {
                                            form.setData('name', e.target.value);
                                            if (!editRole) form.setData('slug', generateSlug(e.target.value));
                                        }} required />
                                </div>
                                <div className="form-group">
                                    <label className="form-label" data-ui-copy="copy-551bd98fd549">Slug</label>
                                    <input className="form-input" value={form.data.slug}
                                        onChange={e => form.setData('slug', e.target.value)}
                                        required disabled={!!editRole}
                                        style={{ opacity: editRole ? 0.6 : 1 }} />
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label" data-ui-copy="copy-4edb7ca803ef">Description</label>
                                <textarea className="form-textarea" value={form.data.description}
                                    onChange={e => form.setData('description', e.target.value)} />
                            </div>
                            <div className="form-group">
                                <label className="form-label" data-ui-copy="copy-894c3a24487d">Permissions</label>
                                {Object.entries(permissions).map(([group, perms]) => (
                                    <div key={group} className="roles-permission-group">
                                        <div className="roles-permission-group-title">
                                            {group}
                                        </div>
                                        <div className="roles-permission-list">
                                            {perms.map((perm: Permission) => (
                                                <button type="button" key={perm.id}
                                                    onClick={() => togglePermission(perm.id)}
                                                    className={`btn btn-sm roles-permission-button ${form.data.permissions.includes(perm.id) ? 'btn-success' : 'btn-ghost'}`}
                                                >
                                                    {form.data.permissions.includes(perm.id) && <Icon name="check" />} {perm.name}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)} data-ui-copy="copy-d5c91024bf83">Cancel</button>
                                <button type="submit" className="btn workspace-editor-primary glass-button glass-surface" disabled={form.processing}>
                                    {form.processing ? <span data-ui-copy="copy-1c51a319485a">{"Saving..."}</span> : editRole ? <span data-ui-copy="copy-7a8ac2f6e76c">{"Update"}</span> : <span data-ui-copy="copy-9664b0839e57">{"Create"}</span>}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmModal
                isOpen={confirmDelete !== null}
                title="Delete Role"
                message="Are you sure you want to delete this role? This might affect users currently assigned to it."
                type="danger"
                onConfirm={executeDelete}
                onCancel={() => setConfirmDelete(null)} data-ui-title="copy-89e225130865"
            />
        </AuthenticatedLayout>
    );
}
import Icon from '@/Components/Icon';
