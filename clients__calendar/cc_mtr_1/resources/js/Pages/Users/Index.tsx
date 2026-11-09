import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, usePage, router, useForm } from '@inertiajs/react';
import { Client, PageProps, Role, User } from '@/types';
import { useEffect, useMemo, useState, FormEvent } from 'react';
import ConfirmModal from '@/Components/ConfirmModal';
import Icon from '@/Components/Icon';

interface UsersProps extends PageProps {
    users: User[];
    roles: Role[];
    clients: Pick<Client, 'id' | 'name'>[];
}

type UserFormData = {
    name: string;
    email: string;
    password: string;
    is_active: boolean;
    roles: number[];
    client_id: string;
    telegram_usernames: string;
    avatar: File | null;
}

export default function UsersIndex() {
    const { users, roles, clients } = usePage<UsersProps>().props;
    const [showModal, setShowModal] = useState(false);
    const [editUser, setEditUser] = useState<User | null>(null);
    const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
    const clientRoleId = roles.find(role => role.slug === 'client')?.id ?? null;
    const productionRoleId = roles.find(role => role.slug === 'production-team')?.id ?? null;

    const form = useForm<UserFormData>({
        name: '',
        email: '',
        password: '',
        is_active: true,
        roles: [],
        client_id: '',
        telegram_usernames: '',
        avatar: null,
    });

    const selectedAvatarUrl = useMemo(() => form.data.avatar ? URL.createObjectURL(form.data.avatar) : null, [form.data.avatar]);
    useEffect(() => () => { if (selectedAvatarUrl) URL.revokeObjectURL(selectedAvatarUrl); }, [selectedAvatarUrl]);

    const isClientRoleSelected = clientRoleId !== null && form.data.roles.includes(clientRoleId);

    const openCreate = () => {
        form.reset();
        form.clearErrors();
        setEditUser(null);
        setShowModal(true);
    };

    const openEdit = (user: User) => {
        setEditUser(user);
        form.setData({
            name: user.name,
            email: user.email,
            password: '',
            is_active: user.is_active,
            roles: user.roles?.map(r => r.id) || [],
            client_id: user.client_id ? String(user.client_id) : '',
            telegram_usernames: (user.telegram_usernames || []).join(', '),
            avatar: null,
        });
        form.clearErrors();
        setShowModal(true);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (editUser) {
            form.transform((data) => {
                const payload: Record<string, unknown> = {
                    ...data,
                    client_id: data.client_id || null,
                    telegram_usernames: data.telegram_usernames.split(/[\s,]+/).filter(Boolean).map(value => value.startsWith('@') ? value : `@${value}`),
                };

                if (!payload.password) {
                    delete payload.password;
                }

                return payload;
            });

            form.put(`/clients-calendar/users/${editUser.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    setShowModal(false);
                    form.reset();
                    form.clearErrors();
                },
            });

            return;
        } else {
            form.transform((data) => ({
                ...data,
                client_id: data.client_id || null,
                telegram_usernames: data.telegram_usernames.split(/[\s,]+/).filter(Boolean).map(value => value.startsWith('@') ? value : `@${value}`),
            }));

            form.post('/clients-calendar/users', {
                preserveScroll: true,
                onSuccess: () => {
                    setShowModal(false);
                    form.reset();
                    form.clearErrors();
                },
            });
        }
    };

    const handleDelete = (id: number) => {
        setConfirmDelete(id);
    };

    const executeDelete = () => {
        if (confirmDelete) {
            router.delete(`/clients-calendar/users/${confirmDelete}`, {
                preserveScroll: true,
                onSuccess: () => setConfirmDelete(null)
            });
        }
    };

    const toggleRole = (roleId: number) => {
        const current = form.data.roles;

        if (roleId === productionRoleId) {
            form.setData({ ...form.data, roles: current.includes(roleId) ? [] : [roleId], client_id: '' });
            return;
        }

        if (clientRoleId !== null && roleId === clientRoleId) {
            const nextRoles = current.includes(roleId)
                ? current.filter(id => id !== roleId)
                : [roleId];

            form.setData({
                ...form.data,
                roles: nextRoles,
                client_id: nextRoles.includes(roleId) ? form.data.client_id : '',
            });

            return;
        }

        const nextRoles = current.includes(roleId)
            ? current.filter(id => id !== roleId)
            : [...current.filter(id => id !== clientRoleId && id !== productionRoleId), roleId];

        const removedClientRole = clientRoleId !== null
            && current.includes(clientRoleId)
            && !nextRoles.includes(clientRoleId);

        form.setData({
            ...form.data,
            roles: nextRoles,
            client_id: removedClientRole ? '' : form.data.client_id,
        });
    };

    return (
        <AuthenticatedLayout title="Users" data-ui-title="copy-f401915964e4">
            <Head title="Users" data-ui-title="copy-f401915964e4" />

            <div className="management-page-header">
                <div><span className="admin-page-eyebrow" data-ui-copy="copy-7d2280628e51">WORKSPACE / ACCESS</span><h1 className="admin-page-title" data-ui-copy="copy-2231c70d54f2">Users</h1><p className="management-page-meta">{users.length}<span data-ui-copy="copy-8d6e7583d0be">users</span></p></div>
                <div className="management-page-actions">
                    <button className="btn btn-primary" onClick={openCreate} data-ui-copy="copy-29bdd37960c4">+ New User</button>
                </div>
            </div>

            <div className="table-container management-table-desktop">
                <table>
                    <thead>
                        <tr>
                            <th data-ui-copy="copy-1d26f61b91e7">Name</th>
                            <th data-ui-copy="copy-44467752bbb9">Email</th>
                            <th data-ui-copy="copy-ab5fcd167703">Linked Client</th>
                            <th data-ui-copy="copy-4f9e8fe8088e">Roles</th>
                            <th data-ui-copy="copy-c4de0a5d076c">Status</th>
                            <th data-ui-copy="copy-efdb989e5b53">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {users.map(user => (
                            <tr key={user.id}>
                                <td>
                                    <div className="management-user-cell">
                                        <div className="sidebar-user-avatar" style={{ width: 32, height: 32, fontSize: 12 }}>
                                            {user.avatar_url ? <img src={user.avatar_url} alt={`${user.name} profile`} /> : user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                                        </div>
                                        {user.name}
                                    </div>
                                </td>
                                <td>{user.email}</td>
                                <td>{user.client?.name || '—'}</td>
                                <td>
                                    <div className="management-inline-badges">
                                        {user.roles?.map(role => (
                                            <span key={role.id} className="badge" style={{
                                                background: role.slug === 'super-admin' ? 'var(--color-primary-glow)' : 'var(--color-bg-input)',
                                                color: role.slug === 'super-admin' ? 'var(--color-primary-light)' : 'var(--color-text-secondary)',
                                                border: `1px solid ${role.slug === 'super-admin' ? 'var(--color-primary)' : 'var(--color-border)'}`,
                                            }}>
                                                {role.name}
                                            </span>
                                        ))}
                                    </div>
                                </td>
                                <td>
                                    <span className={`badge ${user.is_active ? 'badge-success' : 'badge-danger'}`}>
                                        {user.is_active ? <span data-ui-copy="copy-69e1c6697943">{"Active"}</span> : <span data-ui-copy="copy-721754136485">{"Inactive"}</span>}
                                    </span>
                                </td>
                                <td>
                                    <div className="management-action-row">
                                        <button className="btn btn-ghost btn-sm" aria-label={`Edit ${user.name}`} onClick={() => openEdit(user)}><Icon name="edit" /></button>
                                        {!user.roles?.some(r => r.slug === 'super-admin') && (
                                            <button className="btn btn-ghost btn-sm" aria-label={`Delete ${user.name}`} onClick={() => handleDelete(user.id)} style={{ color: 'var(--color-danger)' }}><Icon name="trash" /></button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <div className="management-mobile-list">
                {users.map(user => (
                    <div key={user.id} className="management-mobile-card">
                        <div className="management-mobile-card-head">
                            <div className="management-mobile-card-identity">
                                <div className="sidebar-user-avatar management-mobile-avatar">
                                    {user.avatar_url ? <img src={user.avatar_url} alt={`${user.name} profile`} /> : user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                                </div>
                                <div className="management-mobile-card-copy">
                                    <div className="management-mobile-card-title">{user.name}</div>
                                    <div className="management-mobile-card-subtitle">{user.email}</div>
                                </div>
                            </div>
                            <span className={`badge ${user.is_active ? 'badge-success' : 'badge-danger'}`}>
                                {user.is_active ? <span data-ui-copy="copy-69e1c6697943">{"Active"}</span> : <span data-ui-copy="copy-721754136485">{"Inactive"}</span>}
                            </span>
                        </div>

                        <div className="management-mobile-card-section">
                            <div className="management-mobile-card-label" data-ui-copy="copy-ab5fcd167703">Linked Client</div>
                            <div className="management-mobile-card-subtitle">{user.client?.name || <span data-ui-copy="copy-6f9506d1e811">{"No linked client"}</span>}</div>
                        </div>

                        <div className="management-mobile-card-section">
                            <div className="management-mobile-card-label" data-ui-copy="copy-4f9e8fe8088e">Roles</div>
                            <div className="management-inline-badges">
                                {user.roles?.map(role => (
                                    <span key={role.id} className="badge" style={{
                                        background: role.slug === 'super-admin' ? 'var(--color-primary-glow)' : 'var(--color-bg-input)',
                                        color: role.slug === 'super-admin' ? 'var(--color-primary-light)' : 'var(--color-text-secondary)',
                                        border: `1px solid ${role.slug === 'super-admin' ? 'var(--color-primary)' : 'var(--color-border)'}`,
                                    }}>
                                        {role.name}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="management-action-row management-action-row-mobile">
                            <button className="btn btn-ghost btn-sm" onClick={() => openEdit(user)}><Icon name="edit" /><span data-ui-copy="copy-3ab5eb685040">Edit</span></button>
                            {!user.roles?.some(r => r.slug === 'super-admin') && (
                                <button
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => handleDelete(user.id)}
                                    style={{ color: 'var(--color-danger)' }}
                                >
                                    <Icon name="trash" /><span data-ui-copy="copy-397f502cd0a4">Delete
                                </span></button>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {/* Create/Edit Modal */}
            {showModal && (
                <div className="modal-backdrop" onClick={() => setShowModal(false)}>
                    <div className="modal workspace-user-modal" onClick={e => e.stopPropagation()}>
                        <h3 className="modal-title"><Icon name={editUser ? 'edit' : 'plus'} /> {editUser ? <span data-ui-copy="copy-7247e3094985">{"Edit User"}</span> : <span data-ui-copy="copy-ee30d73dc26d">{"New User"}</span>}</h3>
                        <form onSubmit={handleSubmit}>
                            <div className="form-group user-avatar-editor">
                                <div className="sidebar-user-avatar user-avatar-editor-preview">
                                    {selectedAvatarUrl || editUser?.avatar_url
                                        ? <img src={selectedAvatarUrl || editUser?.avatar_url || ''} alt="User profile preview" />
                                        : form.data.name.trim().split(/\s+/).map(part => part[0]).join('').toUpperCase().slice(0, 2) || 'U'}
                                </div>
                                <div className="user-avatar-editor-fields">
                                    <label className="form-label" htmlFor="user-avatar" data-ui-copy="copy-f1b46ac9906a">Profile picture</label>
                                    <input id="user-avatar" type="file" accept="image/jpeg,image/png,image/webp" className="form-input" onChange={event => form.setData('avatar', event.target.files?.[0] ?? null)} />
                                    <small className="batch-task-help" data-ui-copy="copy-69cd03f9a768">JPG, PNG, or WebP · max 2 MB</small>
                                    {form.errors.avatar && <div className="form-error">{form.errors.avatar}</div>}
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label" data-ui-copy="copy-1d26f61b91e7">Name</label>
                                <input className="form-input" value={form.data.name}
                                    onChange={e => form.setData('name', e.target.value)} required />
                                {form.errors.name && <div className="form-error">{form.errors.name}</div>}
                            </div>
                            <div className="form-group">
                                <label className="form-label" data-ui-copy="copy-44467752bbb9">Email</label>
                                <input type="email" className="form-input" value={form.data.email}
                                    onChange={e => form.setData('email', e.target.value)} required />
                                {form.errors.email && <div className="form-error">{form.errors.email}</div>}
                            </div>
                            <div className="form-group">
                                <label className="form-label" data-ui-copy="copy-594b90c74f8c">Telegram usernames (optional)</label>
                                <input className="form-input" value={form.data.telegram_usernames} onChange={e => form.setData('telegram_usernames', e.target.value)} placeholder="@ahmed_1, @another_user" data-ui-placeholder="copy-042762045b3e" />
                                <small className="batch-task-help" data-ui-copy="copy-96a4badc3b1c">Separate multiple public Telegram usernames with commas or spaces. They will be mentioned in the selected Production Team Telegram groups when this user changes a status.</small>
                                {form.errors.telegram_usernames && <div className="form-error">{form.errors.telegram_usernames}</div>}
                                {Object.entries(form.errors).filter(([key]) => key.startsWith('telegram_usernames.')).map(([key, error]) => <div className="form-error" key={key}>{error}</div>)}
                            </div>
                            <div className="form-group">
                                <label className="form-label">{editUser ? <span data-ui-copy="copy-a0c84d1655d0">{"New Password (leave blank to keep)"}</span> : <span data-ui-copy="copy-6f53507d8cc4">{"Password"}</span>}</label>
                                <input type="password" className="form-input" value={form.data.password}
                                    onChange={e => form.setData('password', e.target.value)}
                                    required={!editUser} minLength={6} />
                                {form.errors.password && <div className="form-error">{form.errors.password}</div>}
                            </div>
                            <div className="form-group">
                                <label className="form-label" data-ui-copy="copy-4f9e8fe8088e">Roles</label>
                                {productionRoleId !== null && <label className="production-access-toggle">
                                    <input type="checkbox" checked={form.data.roles.includes(productionRoleId)} onChange={() => toggleRole(productionRoleId)} />
                                    <div><strong><Icon name="film" /><span data-ui-copy="copy-68c8d84cc0e3">Production-only access</span></strong><span data-ui-copy="copy-0e2282e3db93">Built-in permission preset: view clients and fill production forms only. Selecting this replaces other roles.</span></div>
                                </label>}
                                <div className="management-role-picker">
                                    {roles.map(role => (
                                        <button type="button" key={role.id}
                                            className={`btn btn-sm ${form.data.roles.includes(role.id) ? 'btn-primary' : 'btn-secondary'}`}
                                            onClick={() => toggleRole(role.id)}
                                        >
                                            {role.name}
                                        </button>
                                    ))}
                                </div>
                                {form.errors.roles && <div className="form-error">{form.errors.roles}</div>}
                                {productionRoleId !== null && form.data.roles.includes(productionRoleId) && <p className="batch-task-help" data-ui-copy="copy-1f4f3411d88a">Production-only account: can fill production tracking forms, but cannot access other screens or change monthly row counts.</p>}
                            </div>
                            {isClientRoleSelected && (
                                <div className="form-group">
                                    <label className="form-label" data-ui-copy="copy-ab5fcd167703">Linked Client</label>
                                    <select
                                        className="form-select"
                                        value={form.data.client_id}
                                        onChange={e => form.setData('client_id', e.target.value)}
                                        required
                                    >
                                        <option value="" data-ui-copy="copy-76f3c3b210aa">Select active client</option>
                                        {clients.map(client => (
                                            <option key={client.id} value={client.id}>{client.name}</option>
                                        ))}
                                    </select>
                                    {form.errors.client_id && <div className="form-error">{form.errors.client_id}</div>}
                                </div>
                            )}
                            <div className="form-group">
                                <label className="management-checkbox-row">
                                    <input type="checkbox" checked={form.data.is_active}
                                        onChange={e => form.setData('is_active', e.target.checked)} />
                                    <span className="form-label" style={{ marginBottom: 0 }} data-ui-copy="copy-4005a10c8378">Active</span>
                                </label>
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)} data-ui-copy="copy-8d2fff6e9a13">Cancel</button>
                                <button type="submit" className="btn btn-primary" disabled={form.processing}>
                                    {form.processing ? <span data-ui-copy="copy-b06bdf3d351c">{"Saving..."}</span> : editUser ? <span data-ui-copy="copy-2c8ac619792e">{"Update"}</span> : <span data-ui-copy="copy-e18053e48b3e">{"Create"}</span>}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <ConfirmModal
                isOpen={confirmDelete !== null}
                title="Delete User"
                message="Are you sure you want to delete this user? This action cannot be undone."
                type="danger"
                onConfirm={executeDelete}
                onCancel={() => setConfirmDelete(null)} data-ui-title="copy-50ab62ed4bff"
            />
        </AuthenticatedLayout>
    );
}
