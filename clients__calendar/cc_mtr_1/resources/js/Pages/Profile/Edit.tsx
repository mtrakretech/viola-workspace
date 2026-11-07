import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Icon from '@/Components/Icon';
import { Head, useForm, usePage } from '@inertiajs/react';
import { PageProps } from '@/types';
import { FormEventHandler, useRef } from 'react';

export default function Edit({ status }: PageProps<{ status?: string }>) {
    const { auth } = usePage<PageProps>().props;

    return (
        <AuthenticatedLayout title="Profile">
            <Head title="Profile" />
            <div style={{ maxWidth: '700px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
                {!auth.isClient && !auth.isProductionOnly && <UpdateProfileInformation status={status} />}
                <UpdateAvatarForm />
                {!auth.isClient && !auth.isProductionOnly && <UpdatePasswordForm />}
            </div>
        </AuthenticatedLayout>
    );
}

function UpdateAvatarForm() {
    const user = usePage<PageProps>().props.auth.user;
    const input = useRef<HTMLInputElement>(null);
    const { data, setData, post, errors, processing, recentlySuccessful } = useForm<{ avatar: File | null }>({ avatar: null });

    const submit: FormEventHandler = (event) => {
        event.preventDefault();
        post('/clients-calendar/profile/avatar', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setData('avatar', null);
                if (input.current) input.current.value = '';
            },
        });
    };

    return (
        <div className="card">
            <h3 className="card-title" style={{ marginBottom: '4px' }}><Icon name="user" /> Profile Picture</h3>
            <p style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginBottom: '20px' }}>
                Upload a JPG, PNG, or WebP image (up to 2 MB). It will appear in your dashboard and account menu.
            </p>
            <form onSubmit={submit}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '18px' }}>
                    <div className="sidebar-user-avatar profile-avatar-preview">
                        {data.avatar ? <img src={URL.createObjectURL(data.avatar)} alt="Selected profile picture" /> : user.avatar_url ? <img src={user.avatar_url} alt={`${user.name} profile`} /> : user.name.split(' ').map(part => part[0]).join('').toUpperCase().slice(0, 2)}
                    </div>
                    <div>
                        <label className="form-label" htmlFor="avatar">Choose a profile picture</label>
                        <input ref={input} id="avatar" type="file" accept="image/jpeg,image/png,image/webp" className="form-input" onChange={event => setData('avatar', event.target.files?.[0] ?? null)} />
                        {errors.avatar && <div className="form-error">{errors.avatar}</div>}
                    </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <button type="submit" className="btn btn-primary" disabled={processing || !data.avatar}>{processing ? 'Uploading...' : 'Save picture'}</button>
                    {recentlySuccessful && <span style={{ fontSize: '13px', color: 'var(--color-success)' }}><Icon name="check" /> Saved</span>}
                </div>
            </form>
        </div>
    );
}

function UpdateProfileInformation({ status }: { status?: string }) {
    const user = usePage<PageProps>().props.auth.user;
    const { data, setData, patch, errors, processing, recentlySuccessful } = useForm({
        name: user.name,
        email: user.email,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        patch(route('profile.update'));
    };

    return (
        <div className="card">
            <h3 className="card-title" style={{ marginBottom: '4px' }}><Icon name="user" /> Profile Information</h3>
            <p style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginBottom: '20px' }}>
                Update your account's name and email address.
            </p>
            <form onSubmit={submit}>
                <div className="form-group">
                    <label className="form-label" htmlFor="name">Name</label>
                    <input id="name" className="form-input" value={data.name}
                        onChange={(e) => setData('name', e.target.value)} required autoFocus />
                    {errors.name && <div className="form-error">{errors.name}</div>}
                </div>
                <div className="form-group">
                    <label className="form-label" htmlFor="email">Email</label>
                    <input id="email" type="email" className="form-input" value={data.email}
                        onChange={(e) => setData('email', e.target.value)} required />
                    {errors.email && <div className="form-error">{errors.email}</div>}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <button type="submit" className="btn btn-primary" disabled={processing}>
                        {processing ? 'Saving...' : 'Save'}
                    </button>
                    {recentlySuccessful && (
                        <span style={{ fontSize: '13px', color: 'var(--color-success)' }}><Icon name="check" /> Saved</span>
                    )}
                </div>
            </form>
        </div>
    );
}

function UpdatePasswordForm() {
    const passwordInput = useRef<HTMLInputElement>(null);
    const currentPasswordInput = useRef<HTMLInputElement>(null);
    const { data, setData, errors, put, reset, processing, recentlySuccessful } = useForm({
        current_password: '', password: '', password_confirmation: '',
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        put(route('password.update'), {
            preserveScroll: true,
            onSuccess: () => reset(),
            onError: (errors) => {
                if (errors.password) { reset('password', 'password_confirmation'); passwordInput.current?.focus(); }
                if (errors.current_password) { reset('current_password'); currentPasswordInput.current?.focus(); }
            },
        });
    };

    return (
        <div className="card">
            <h3 className="card-title" style={{ marginBottom: '4px' }}><Icon name="lock" /> Update Password</h3>
            <p style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginBottom: '20px' }}>
                Use a strong, unique password to keep your account secure.
            </p>
            <form onSubmit={submit}>
                <div className="form-group">
                    <label className="form-label" htmlFor="current_password">Current Password</label>
                    <input id="current_password" type="password" className="form-input" ref={currentPasswordInput}
                        value={data.current_password} onChange={(e) => setData('current_password', e.target.value)} />
                    {errors.current_password && <div className="form-error">{errors.current_password}</div>}
                </div>
                <div className="form-group">
                    <label className="form-label" htmlFor="password">New Password</label>
                    <input id="password" type="password" className="form-input" ref={passwordInput}
                        value={data.password} onChange={(e) => setData('password', e.target.value)} />
                    {errors.password && <div className="form-error">{errors.password}</div>}
                </div>
                <div className="form-group">
                    <label className="form-label" htmlFor="password_confirmation">Confirm Password</label>
                    <input id="password_confirmation" type="password" className="form-input"
                        value={data.password_confirmation} onChange={(e) => setData('password_confirmation', e.target.value)} />
                    {errors.password_confirmation && <div className="form-error">{errors.password_confirmation}</div>}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <button type="submit" className="btn btn-primary" disabled={processing}>
                        {processing ? 'Saving...' : 'Save'}
                    </button>
                    {recentlySuccessful && (
                        <span style={{ fontSize: '13px', color: 'var(--color-success)' }}><Icon name="check" /> Saved</span>
                    )}
                </div>
            </form>
        </div>
    );
}
