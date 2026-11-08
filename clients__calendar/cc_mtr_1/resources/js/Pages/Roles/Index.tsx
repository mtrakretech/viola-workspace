import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, usePage, router, useForm } from '@inertiajs/react';
import { PageProps, Role, Permission } from '@/types';
import { useState, FormEvent } from 'react';
import ConfirmModal from '@/Components/ConfirmModal';

interface RolesProps extends PageProps {
    roles: Role[];
    permissions: Record<string, Permission[]>;
}

export default function RolesIndex() {
    const { roles, permissions } = usePage<RolesProps>().props;
    const [showModal, setShowModal] = useState(false);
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
        <AuthenticatedLayout title="Roles & Permissions">
            <Head title="Roles" />

            <div className="management-page-header">
                <div><span className="admin-page-eyebrow">WORKSPACE / ACCESS</span><h1 className="admin-page-title">Roles</h1><p className="management-page-meta">{roles.length} roles</p></div>
                <div className="management-page-actions">
                    <button className="btn btn-primary" onClick={openCreate}>+ New Role</button>
                </div>
            </div>

            {/* Role Cards */}
            <div className="roles-list">
                {roles.map(role => (
                    <div key={role.id} className="card role-card">
                        <div className="role-card-header">
                            <div className="role-card-copy">
                                <div className="role-card-title-row">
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
                                <button className="btn btn-ghost btn-sm"
                                    onClick={() => setExpandedRole(expandedRole === role.id ? null : role.id)}>
                                    {role.permissions?.length || 0} perms {expandedRole === role.id ? '▲' : '▼'}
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
                                    <span style={{ color: 'var(--color-text-muted)', fontSize: '13px' }}>No permissions assigned</span>
                                )}
                            </div>
                        )}
                    </div>
                ))}
            </div>

            {/* Create/Edit Modal */}
            {showModal && (
                <div className="modal-backdrop" onClick={() => setShowModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '640px' }}>
                        <h3 className="modal-title"><Icon name={editRole ? 'edit' : 'plus'} /> {editRole ? 'Edit Role' : 'New Role'}</h3>
                        <form onSubmit={handleSubmit}>
                            <div className="roles-modal-grid">
                                <div className="form-group">
                                    <label className="form-label">Role Name</label>
                                    <input className="form-input" value={form.data.name}
                                        onChange={e => {
                                            form.setData('name', e.target.value);
                                            if (!editRole) form.setData('slug', generateSlug(e.target.value));
                                        }} required />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Slug</label>
                                    <input className="form-input" value={form.data.slug}
                                        onChange={e => form.setData('slug', e.target.value)}
                                        required disabled={!!editRole}
                                        style={{ opacity: editRole ? 0.6 : 1 }} />
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Description</label>
                                <textarea className="form-textarea" value={form.data.description}
                                    onChange={e => form.setData('description', e.target.value)} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Permissions</label>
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
                                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={form.processing}>
                                    {form.processing ? 'Saving...' : editRole ? 'Update' : 'Create'}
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
                onCancel={() => setConfirmDelete(null)}
            />
        </AuthenticatedLayout>
    );
}
import Icon from '@/Components/Icon';
