import WorkspaceMailSettings from '@/Components/WorkspaceMailSettings';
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
    assigned_client_ids: number[];
    telegram_usernames: string;
    avatar: File | null;
    attendance_employee_id: string;
}

export default function UsersIndex() {
    const { users, roles, clients, auth } = usePage<UsersProps>().props;
    const [attendanceEmployees, setAttendanceEmployees] = useState<{ employee_id: string; name: string }[]>([]);
    const [attendanceState, setAttendanceState] = useState<'loading' | 'ready' | 'error'>('loading');
    const pendingUsers = users.filter(user => (user as User & { signup_pending?: boolean }).signup_pending && !user.is_active);
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('all');
    const [memberGroup, setMemberGroup] = useState('team');
    const members = users.filter(user => !pendingUsers.includes(user));
    const clientMembers = members.filter(user => user.roles?.some(role => role.slug === 'client'));
    const groupedMembers = members.filter(user => memberGroup === 'clients' ? clientMembers.includes(user) : !clientMembers.includes(user));
    const visibleUsers = groupedMembers.filter(user => (category === 'all' || (category === 'active' ? user.is_active : !user.is_active)) && (user.name + ' ' + user.email).toLowerCase().includes(query.toLowerCase()));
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
        assigned_client_ids: [],
        telegram_usernames: '',
        avatar: null,
        attendance_employee_id: '',
    });

    const selectedAvatarUrl = useMemo(() => form.data.avatar ? URL.createObjectURL(form.data.avatar) : null, [form.data.avatar]);
    useEffect(() => () => { if (selectedAvatarUrl) URL.revokeObjectURL(selectedAvatarUrl); }, [selectedAvatarUrl]);

    useEffect(() => {
        if (!showModal || !auth.isSuperAdmin) return;
        const controller = new AbortController();
        setAttendanceState('loading');
        fetch('/clients-calendar/workspace/attendance/employees', { headers: { Accept: 'application/json' }, signal: controller.signal, cache: 'no-store' })
            .then(async response => { if (!response.ok) throw new Error(); return response.json(); })
            .then(data => { setAttendanceEmployees(data.employees); setAttendanceState('ready'); })
            .catch(() => { if (!controller.signal.aborted) setAttendanceState('error'); });
        return () => controller.abort();
    }, [showModal, auth.isSuperAdmin]);

    const isClientRoleSelected = clientRoleId !== null && form.data.roles.includes(clientRoleId);
    const isPendingApproval = !!editUser && pendingUsers.some(user => user.id === editUser.id);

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
            assigned_client_ids: user.workspace_client_assignments?.map(client => client.id) ?? [],
            telegram_usernames: (user.telegram_usernames || []).join(', '),
            avatar: null,
            attendance_employee_id: user.attendance_employee_id ?? '',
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
                onSuccess: () => { setConfirmDelete(null); setShowModal(false); setEditUser(null); }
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

            <h1 className="users-visually-hidden">Users</h1>
            {auth.isSuperAdmin && <section className="users-approval-section" aria-labelledby="approval-title"><div className="users-section-title"><div><h2 id="approval-title">Approval requests <span className="users-request-count">{pendingUsers.length}</span></h2><p>Verified accounts waiting for workspace access.</p></div></div>{pendingUsers.length ? <div className="users-approval-grid">{pendingUsers.map(user => <article key={user.id} className="users-approval-card"><span className="users-pending-dot" aria-hidden="true"/><div><h3>{user.name}</h3><p>{user.email}</p><small>Email verified · Pending approval</small></div><button type="button" className="btn users-delete-button" aria-label={"Delete " + user.name} onClick={() => handleDelete(user.id)}><Icon name="trash" /></button><button className="btn users-review-button" onClick={() => openEdit(user)}>Review</button></article>)}</div> : <p className="users-empty">All caught up. No accounts waiting for approval.</p>}</section>}
            <div className="users-directory-controls"><nav className="users-group-tabs" aria-label="User categories"><button type="button" aria-pressed={memberGroup === 'team'} onClick={() => setMemberGroup('team')}>Members <span>{members.length - clientMembers.length}</span></button><button type="button" aria-pressed={memberGroup === 'clients'} onClick={() => setMemberGroup('clients')}>Clients <span>{clientMembers.length}</span></button></nav>
            <section className="users-directory-toolbar" aria-label="User filters"><span className="users-total">{users.length} total users</span><input className="form-input" aria-label="Search users" placeholder="Search name or email" value={query} onChange={e => setQuery(e.target.value)}/><select className="form-select" aria-label="Account status" value={category} onChange={e => setCategory(e.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Disabled</option></select><button type="button" className="btn btn-primary" onClick={openCreate}>+ Add user</button></section></div>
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
                        {visibleUsers.map(user => (
                            <tr key={user.id}>
                                <td>
                                    <div className="management-user-cell">
                                        <div className="sidebar-user-avatar" style={{ width: 32, height: 32, fontSize: 12 }}>
                                            {user.avatar_url ? <img src={user.avatar_url} alt={`${user.name} profile`} /> : <img src="/clients-calendar/images/user-placeholder.svg" alt="" />}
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
                {visibleUsers.map(user => (
                    <div key={user.id} className="management-mobile-card">
                        <div className="management-mobile-card-head">
                            <div className="management-mobile-card-identity">
                                <div className="sidebar-user-avatar management-mobile-avatar">
                                    {user.avatar_url ? <img src={user.avatar_url} alt={`${user.name} profile`} /> : <img src="/clients-calendar/images/user-placeholder.svg" alt="" />}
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
                    <div className="modal workspace-user-modal" role="dialog" aria-modal="true" aria-label={editUser ? "Edit account" : "New account"} onClick={e => e.stopPropagation()}>
                        <h3 className="modal-title"><Icon name={editUser ? 'edit' : 'plus'} /> {editUser ? <span data-ui-copy="copy-7247e3094985">{"Edit User"}</span> : <span data-ui-copy="copy-ee30d73dc26d">{"New User"}</span>}</h3>
                        <form onSubmit={handleSubmit}>
                            {isPendingApproval && <p className="batch-task-help" role="note">For a staff account, choose a staff role instead of Client, select the matching attendance employee, then enable Account access. Confirm the identity before linking; names are not matched automatically.</p>}

                            <div className="form-group user-avatar-editor">
                                <div className="sidebar-user-avatar user-avatar-editor-preview">
                                    {selectedAvatarUrl || editUser?.avatar_url
                                        ? <img src={selectedAvatarUrl || editUser?.avatar_url || ''} alt="User profile preview" />
                                        : <img src="/clients-calendar/images/user-placeholder.svg" alt="" />}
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
                            {auth.isSuperAdmin && <div className="form-group">
                                <label className="form-label" htmlFor="attendance-employee">Attendance employee</label>
                                <select id="attendance-employee" className="form-select" value={form.data.attendance_employee_id} onChange={e => form.setData('attendance_employee_id', e.target.value)} disabled={attendanceState === 'loading'} aria-describedby="attendance-help">
                                    <option value="">Not linked</option>
                                    {form.data.attendance_employee_id && !attendanceEmployees.some(employee => employee.employee_id === form.data.attendance_employee_id) && <option value={form.data.attendance_employee_id}>Current link · {form.data.attendance_employee_id}</option>}
                                    {attendanceEmployees.map(employee => {
                                        const assigned = users.find(user => user.id !== editUser?.id && user.attendance_employee_id === employee.employee_id);
                                        return <option key={employee.employee_id} value={employee.employee_id} disabled={!!assigned}>{employee.name} · {employee.employee_id}{assigned ? ` (linked to ${assigned.name} #${assigned.id})` : ''}</option>;
                                    })}
                                </select>
                                <small id="attendance-help" className="batch-task-help">{attendanceState === 'loading' ? 'Loading attendance employees…' : attendanceState === 'error' ? 'Attendance service unavailable. Current link is preserved. Reopen this form to retry.' : 'Select the verified employee. To move a link to a new account, first unlink the previous account. Work Timer access depends on the account’s permissions.'}</small>
                                {isClientRoleSelected && form.data.attendance_employee_id && <p className="form-error">Client accounts cannot be linked to attendance. Choose a staff role or select Not linked.</p>}
                                {form.errors.attendance_employee_id && <div className="form-error">{form.errors.attendance_employee_id}</div>}
                            </div>}
                            <div className="form-group">
                                <label className="form-label">{editUser ? <span data-ui-copy="copy-a0c84d1655d0">{"New Password (leave blank to keep)"}</span> : <span data-ui-copy="copy-6f53507d8cc4">{"Password"}</span>}</label>
                                <input type="password" className="form-input" value={form.data.password}
                                    onChange={e => form.setData('password', e.target.value)}
                                    required={!editUser} minLength={6} />
                                {form.errors.password && <div className="form-error">{form.errors.password}</div>}
                            </div>
                            <div className="form-group">
                                <label className="form-label" data-ui-copy="copy-4f9e8fe8088e">Roles</label>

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

                            </div>
                            <label className="user-account-status"><span><strong>Account access</strong><small>{form.data.is_active ? 'Active · can sign in' : 'Disabled · access blocked'}</small></span><input type="checkbox" role="switch" aria-label="Account active" checked={form.data.is_active} onChange={e => form.setData('is_active', e.target.checked)}/></label>
                            {isClientRoleSelected && (
                                <div className="form-group">
                                    <label className="form-label" data-ui-copy="copy-ab5fcd167703">Linked Client</label>
                                    <select
                                        className="form-select"
                                        value={form.data.client_id}
                                        onChange={e => form.setData('client_id', e.target.value)}
                                        required={form.data.is_active && form.data.assigned_client_ids.length === 0}
                                    >
                                        <option value="" data-ui-copy="copy-76f3c3b210aa">Select active client</option>
                                        {clients.map(client => (
                                            <option key={client.id} value={client.id}>{client.name}</option>
                                        ))}
                                    </select>
                                    {form.errors.client_id && <div className="form-error">{form.errors.client_id}</div>}
                                </div>
                            )}
                            <fieldset className="form-group">
                                <legend className="form-label">{isClientRoleSelected ? 'Additional linked clients' : 'Assigned clients'}</legend>
                                <div className="grid max-h-40 gap-2 overflow-y-auto">
                                    {clients.map(client => <label key={client.id} className="flex items-center gap-2">
                                        <input type="checkbox" checked={form.data.assigned_client_ids.includes(client.id)} onChange={event => form.setData('assigned_client_ids', event.target.checked
                                            ? [...form.data.assigned_client_ids, client.id]
                                            : form.data.assigned_client_ids.filter(id => id !== client.id))} />
                                        {client.name}
                                    </label>)}
                                </div>
                                {Object.entries(form.errors).filter(([key]) => key.startsWith('assigned_client_ids')).map(([key, error]) => <p className="form-error" key={key}>{error}</p>)}
                            </fieldset>
                            <div className="modal-actions">{editUser && !editUser.roles?.some(role => role.slug === 'super-admin') && <button type="button" className="btn users-delete-button" onClick={() => { setShowModal(false); handleDelete(editUser.id); }}>Delete account</button>}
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
            {auth.isSuperAdmin && <WorkspaceMailSettings />}
        </AuthenticatedLayout>
    );
}
