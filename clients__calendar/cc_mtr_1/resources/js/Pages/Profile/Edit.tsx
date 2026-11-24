import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import Icon from '@/Components/Icon';
import { Head, useForm, usePage } from '@inertiajs/react';
import { PageProps } from '@/types';
import { FormEventHandler, useEffect, useRef, useState } from 'react';
import axios from 'axios';

export default function Edit({ status }: PageProps<{ status?: string }>) {
    const { auth } = usePage<PageProps>().props;

    return (
        <AuthenticatedLayout title="Profile" data-ui-title="copy-761ba17e7be0">
            <Head title="Profile" data-ui-title="copy-761ba17e7be0" />
            <div style={{ maxWidth: '700px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
                <UpdateProfileInformation status={status} />
                <UpdateAvatarForm />
                <UpdatePasswordForm />
            </div>
        </AuthenticatedLayout>
    );
}

function UpdateAvatarForm() {
    const user = usePage<PageProps>().props.auth.user;
    const input = useRef<HTMLInputElement>(null);
    const { data, setData, post, errors, processing, recentlySuccessful } = useForm<{ avatar: File | null }>({ avatar: null });
    const [preview, setPreview] = useState('');
    useEffect(() => {
        if (!data.avatar) { setPreview(''); return; }
        const url = URL.createObjectURL(data.avatar);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [data.avatar]);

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
            <h3 className="card-title" style={{ marginBottom: '4px' }}><Icon name="user" /><span data-ui-copy="copy-6de56a2466ad">Profile Picture</span></h3>
            <p style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginBottom: '20px' }} data-ui-copy="copy-0a240c67b51f">
                Upload a JPG, PNG, or WebP image (up to 2 MB). It will appear in your dashboard and account menu.
            </p>
            <form onSubmit={submit}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '18px' }}>
                    <div className="sidebar-user-avatar profile-avatar-preview">
                        {preview ? <img src={preview} alt="Selected profile picture" /> : user.avatar_url ? <img src={user.avatar_url} alt={`${user.name} profile`} /> : user.name.split(' ').map(part => part[0]).join('').toUpperCase().slice(0, 2)}
                    </div>
                    <div>
                        <label className="form-label" htmlFor="avatar" data-ui-copy="copy-a4d513ed5c64">Choose a profile picture</label>
                        <input ref={input} id="avatar" type="file" accept="image/jpeg,image/png,image/webp" className="form-input" onChange={event => setData('avatar', event.target.files?.[0] ?? null)} />
                        {errors.avatar && <div className="form-error">{errors.avatar}</div>}
                    </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <button type="submit" className="btn btn-primary" disabled={processing || !data.avatar}>{processing ? <span data-ui-copy="copy-5fe21741dcb5">{"Uploading..."}</span> : <span data-ui-copy="copy-1193eadd9059">{"Save picture"}</span>}</button>
                    {recentlySuccessful && <span style={{ fontSize: '13px', color: 'var(--color-success)' }}><Icon name="check" /><span data-ui-copy="copy-bfabab55db3c">Saved</span></span>}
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
        email_code: '',
    });
    const [sendingCode, setSendingCode] = useState(false);
    const [codeSent, setCodeSent] = useState(false);
    const [codeError, setCodeError] = useState('');
    const emailChanged = data.email.trim().toLowerCase() !== user.email.toLowerCase();
    const sendEmailCode = async () => {
        setSendingCode(true);
        setCodeError('');
        try {
            await axios.post('/clients-calendar/workspace/profile/email-code', { email: data.email });
            setCodeSent(true);
        } catch (error) {
            setCodeError(axios.isAxiosError(error) ? error.response?.data?.message || 'Unable to send the verification code.' : 'Unable to send the verification code.');
        } finally { setSendingCode(false); }
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        patch(route('profile.update'));
    };

    return (
        <div className="card">
            <h3 className="card-title" style={{ marginBottom: '4px' }}><Icon name="user" /><span data-ui-copy="copy-6fbe52baafe9">Profile Information</span></h3>
            <p style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginBottom: '20px' }} data-ui-copy="copy-062fd5c8a073">
                Update your account's name and email address.
            </p>
            <form onSubmit={submit}>
                <div className="form-group">
                    <label className="form-label" htmlFor="name" data-ui-copy="copy-8906fbd66438">Name</label>
                    <input id="name" className="form-input" value={data.name}
                        onChange={(e) => setData('name', e.target.value)} required autoFocus />
                    {errors.name && <div className="form-error">{errors.name}</div>}
                </div>
                <div className="form-group">
                    <label className="form-label" htmlFor="email" data-ui-copy="copy-2bf6f4b35310">Email</label>
                    <input id="email" type="email" className="form-input" value={data.email}
                        onChange={(e) => { setData('email', e.target.value); setData('email_code', ''); setCodeSent(false); }} required />
                    {errors.email && <div className="form-error">{errors.email}</div>}
                </div>
                {emailChanged && <div className="form-group">
                    <p className="form-label">Verify this change with a code sent to your current email address.</p>
                    <button type="button" className="btn btn-secondary" onClick={sendEmailCode} disabled={sendingCode || processing}>{sendingCode ? 'Sending…' : codeSent ? 'Resend code' : 'Send verification code'}</button>
                    {codeSent && <><label className="form-label" htmlFor="email-code">Verification code</label><input id="email-code" className="form-input" value={data.email_code} onChange={event => setData('email_code', event.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={6}/></>}
                    {errors.email_code && <div className="form-error">{errors.email_code}</div>}
                    {codeError && <p role="alert" className="form-error">{codeError}</p>}
                </div>}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <button type="submit" className="btn btn-primary" disabled={processing}>
                        {processing ? <span data-ui-copy="copy-804c0d5fce5f">{"Saving..."}</span> : <span data-ui-copy="copy-65a28b358e24">{"Save"}</span>}
                    </button>
                    {recentlySuccessful && (
                        <span style={{ fontSize: '13px', color: 'var(--color-success)' }}><Icon name="check" /><span data-ui-copy="copy-bfabab55db3c">Saved</span></span>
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
            <h3 className="card-title" style={{ marginBottom: '4px' }}><Icon name="lock" /><span data-ui-copy="copy-b3194ce84f82">Update Password</span></h3>
            <p style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginBottom: '20px' }} data-ui-copy="copy-369b62d0f5ed">
                Use a strong, unique password to keep your account secure.
            </p>
            <form onSubmit={submit}>
                <div className="form-group">
                    <label className="form-label" htmlFor="current_password" data-ui-copy="copy-133a9057f2db">Current Password</label>
                    <input id="current_password" type="password" className="form-input" ref={currentPasswordInput}
                        value={data.current_password} onChange={(e) => setData('current_password', e.target.value)} />
                    {errors.current_password && <div className="form-error">{errors.current_password}</div>}
                </div>
                <div className="form-group">
                    <label className="form-label" htmlFor="password" data-ui-copy="copy-fae099082fd2">New Password</label>
                    <input id="password" type="password" className="form-input" ref={passwordInput}
                        value={data.password} onChange={(e) => setData('password', e.target.value)} />
                    {errors.password && <div className="form-error">{errors.password}</div>}
                </div>
                <div className="form-group">
                    <label className="form-label" htmlFor="password_confirmation" data-ui-copy="copy-a2fed5a020f2">Confirm Password</label>
                    <input id="password_confirmation" type="password" className="form-input"
                        value={data.password_confirmation} onChange={(e) => setData('password_confirmation', e.target.value)} />
                    {errors.password_confirmation && <div className="form-error">{errors.password_confirmation}</div>}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <button type="submit" className="btn btn-primary" disabled={processing}>
                        {processing ? <span data-ui-copy="copy-804c0d5fce5f">{"Saving..."}</span> : <span data-ui-copy="copy-65a28b358e24">{"Save"}</span>}
                    </button>
                    {recentlySuccessful && (
                        <span style={{ fontSize: '13px', color: 'var(--color-success)' }}><Icon name="check" /><span data-ui-copy="copy-bfabab55db3c">Saved</span></span>
                    )}
                </div>
            </form>
        </div>
    );
}
