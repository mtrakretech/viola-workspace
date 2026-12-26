import { useWorkspaceDialog } from "../../../../../../src/lib/useWorkspaceDialog";
import MetaAdsPageAssignments from '@/Components/MetaAdsPageAssignments';
import WorkspaceMailSettings from '@/Components/WorkspaceMailSettings';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, usePage, router, useForm } from '@inertiajs/react';
import { Client, PageProps, Role, User } from '@/types';
import { useRef, useEffect, useMemo, useState, FormEvent } from 'react';
import ConfirmModal from '@/Components/ConfirmModal';
import Icon from '@/Components/Icon';
import AvatarSelect from '@/Components/AvatarSelect';

interface UsersProps extends PageProps {
    users: User[];
    roles: Role[];
    clients: Pick<Client, 'id' | 'name' | 'main_logo_url'>[];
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
    const editorPanel = useRef<HTMLDivElement>(null);
    useWorkspaceDialog(editorPanel, showModal, () => setShowModal(false));
    const [editUser, setEditUser] = useState<User | null>(null);
    const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
    const clientRoleId = roles.find(role => role.slug === 'client')?.id ?? null;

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

                if (editUser || !payload.password) {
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
            : [...current.filter(id => id !== clientRoleId), roleId];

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

            <h1 className="users-visually-hidden" data-ui-copy="copy-2231c70d54f2">Users</h1>
            {auth.isSuperAdmin && <section className="users-approval-section" aria-labelledby="approval-title"><div className="users-section-title"><div><h2 id="approval-title">Approval requests <span className="users-request-count">{pendingUsers.length}</span></h2><p>Verified accounts waiting for workspace access.</p></div></div>{pendingUsers.length ? <div className="users-approval-grid">{pendingUsers.map(user => <article key={user.id} className="users-approval-card"><span className="users-pending-dot" aria-hidden="true"/><div><h3>{user.name}</h3><p>{user.email}</p><small>Email verified · Pending approval</small></div><button type="button" className="btn users-delete-button" aria-label={"Delete " + user.name} onClick={() => handleDelete(user.id)}><Icon name="trash" /></button><button className="btn users-review-button" onClick={() => openEdit(user)}>Review</button></article>)}</div> : <p className="users-empty">All caught up. No accounts waiting for approval.</p>}</section>}
            <div className="users-directory-controls"><nav className="users-group-tabs" aria-label="User categories"><button type="button" aria-pressed={memberGroup === 'team'} onClick={() => setMemberGroup('team')}>Members <span>{members.length - clientMembers.length}</span></button><button type="button" aria-pressed={memberGroup === 'clients'} onClick={() => setMemberGroup('clients')}>Clients <span>{clientMembers.length}</span></button></nav>
            <section className="users-directory-toolbar" aria-label="User filters"><span className="users-total">{users.length} total users</span><input className="form-input" aria-label="Search users" placeholder="Search name or email" value={query} onChange={e => setQuery(e.target.value)}/><select className="form-select" aria-label="Account status" value={category} onChange={e => setCategory(e.target.value)}><option value="all">All statuses</option><option value="active" data-ui-copy="copy-4005a10c8378">Active</option><option value="inactive">Disabled</option></select><button type="button" className="btn btn-primary" onClick={openCreate}>+ Add user</button></section></div>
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
                <div className="modal-backdrop user-editor-backdrop workspace-centered-overlay" onClick={() => setShowModal(false)}>
                    <div ref={editorPanel} className="modal workspace-user-modal workspace-centered-panel glass-surface composer-glass" role="dialog" aria-modal="true" aria-label={editUser ? "Edit account" : "New account"} onClick={e => e.stopPropagation()}>
                        <header className="user-editor-header"><div><h3 className="modal-title">{editUser ? "Edit account" : "New account"}</h3></div><div className="user-editor-actions">{editUser && !editUser.roles?.some(role => role.slug === 'super-admin') && <button type="button" className="btn users-delete-button" onClick={() => { setShowModal(false); handleDelete(editUser.id); }} aria-label="Delete account" title="Delete account"><Icon name="trash" /></button>}<button type="submit" form="user-editor-form" className="btn user-editor-save workspace-editor-primary glass-surface glass-button" disabled={form.processing}>{form.processing ? "Saving..." : editUser ? "Update" : "Create"}</button><button type="button" className="user-editor-close workspace-editor-close glass-surface glass-button" aria-label="Close account editor" onClick={() => setShowModal(false)}><Icon name="close" /></button></div></header>
                        <form id="user-editor-form" onSubmit={handleSubmit}>
                            {isPendingApproval && <p className="batch-task-help" role="note">For staff, choose a staff role, verify the employee link and enable account access.</p>}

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
                                <small id="attendance-help" className="batch-task-help">{attendanceState === 'loading' ? 'Loading attendance employees…' : attendanceState === 'error' ? 'Attendance service unavailable. Current link is preserved. Reopen this form to retry.' : 'Verify the employee before linking. Unlink their previous account first if needed.'}</small>
                                {isClientRoleSelected && form.data.attendance_employee_id && <p className="form-error">Client accounts cannot be linked to attendance. Choose a staff role or select Not linked.</p>}
                                {form.errors.attendance_employee_id && <div className="form-error">{form.errors.attendance_employee_id}</div>}
                            </div>}
                            {editUser && auth.isSuperAdmin && <MetaAdsPageAssignments key={editUser.id} userId={editUser.id} clients={clients} />}
                            {!editUser && <div className="form-group user-password-reset">
                                <label className="form-label" htmlFor="user-new-password">{editUser ? 'Reset password' : 'Password'}</label>
                                <input id="user-new-password" autoComplete="new-password" type="password" className="form-input" value={form.data.password}
                                    onChange={e => form.setData('password', e.target.value)}
                                    required={!editUser} minLength={6} />
                                {editUser && <small className="batch-task-help">Leave empty to keep the current password. Enter a new password to reset it when you click Update.</small>}
                                {form.errors.password && <div className="form-error">{form.errors.password}</div>}
                            </div>}
                            <div className="form-group">
                                <label className="form-label" data-ui-copy="copy-4f9e8fe8088e">Roles</label>

                                <div className="management-role-picker">
                                    {roles.filter(role => role.slug !== 'employee').map(role => (
                                        <button type="button" key={role.id}
                                            aria-pressed={form.data.roles.includes(role.id)} className={`btn btn-sm ${form.data.roles.includes(role.id) ? 'btn-primary' : 'btn-secondary'}`}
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
                                    <AvatarSelect logo label="Select active client" value={form.data.client_id} items={[{ id: 0, name: 'Select active client' }, ...clients.map(client => ({ id: client.id, name: client.name, image: client.main_logo_url }))]} onChange={value => form.setData('client_id', value === '0' ? '' : value)} />
                                    {form.errors.client_id && <div className="form-error">{form.errors.client_id}</div>}
                                </div>
                            )}


                        </form>
                    </div>
                </div>
            )}

            <ConfirmModal
                isOpen={confirmDelete !== null}
                title="Delete User"
                message="Their account, attendance, own reminders and messages are deleted. Their tasks stay in the calendar and move to a teammate on the task, its creator, or you; reports keep their name on finished work. This cannot be undone."
                type="danger"
                onConfirm={executeDelete}
                onCancel={() => setConfirmDelete(null)} data-ui-title="copy-50ab62ed4bff"
            />
            {auth.isSuperAdmin && <WorkspaceMailSettings />}
        </AuthenticatedLayout>
    );
}
