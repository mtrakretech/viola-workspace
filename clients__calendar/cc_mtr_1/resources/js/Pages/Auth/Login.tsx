import GuestLayout from '@/Layouts/GuestLayout';
import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler, useState } from 'react';

export default function Login({
    status,
}: {
    status?: string;
}) {
    const [showPassword, setShowPassword] = useState(false);
    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
        remember: true as boolean,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <GuestLayout>
            <Head title="Sign In" data-ui-title="copy-1af68d781263" />

            {status && (
                <div style={{
                    padding: '16px 20px',
                    background: 'rgba(52, 211, 153, 0.1)',
                    color: "var(--ui-color-0f176030df,#34d399)",
                    fontSize: '14px',
                    marginBottom: '24px',
                    border: '1px solid rgba(52, 211, 153, 0.2)',
                    fontWeight: 500,
                }}>
                    {status}
                </div>
            )}

            <div className="auth-welcome"><span className="auth-eyebrow" data-ui-copy="copy-cbdaa538e3cc">YOUR AGENCY WORKSPACE</span><h1 data-ui-copy="copy-7ab8d82e8fdc">Welcome back.</h1></div>
            <form onSubmit={submit}>
                <div className="auth-form-group">
                    <label className="auth-label" htmlFor="email" data-ui-copy="copy-5162a39527cd">Email Address</label>
                    <div className="auth-input-wrapper">
                        <input
                            id="email"
                            name="username"
                            type="email"
                            className="auth-input"
                            value={data.email}
                            autoComplete="username"
                            autoFocus
                            required
                            onChange={(e) => setData('email', e.target.value)}
                            placeholder="Enter your email" data-ui-placeholder="copy-fa2eea847070"
                        />
                    </div>
                    {errors.email && <div className="form-error" style={{ marginTop: '8px' }}>{errors.email}</div>}
                </div>

                <div className="auth-form-group">
                    <label className="auth-label" htmlFor="password" data-ui-copy="copy-46850bda862d">Password</label>
                    <div className="auth-input-wrapper">
                        <input
                            id="password"
                            name="password"
                            type={showPassword ? 'text' : 'password'}
                            className="auth-input"
                            value={data.password}
                            autoComplete="current-password"
                            required
                            onChange={(e) => setData('password', e.target.value)}
                            placeholder="••••••••"
                            style={{ paddingRight: '46px' }} data-ui-placeholder="copy-dec6258fec4c"
                        />
                        <button
                            type="button"
                            className="auth-eye-btn"
                            onClick={() => setShowPassword(!showPassword)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            title={showPassword ? 'Hide password' : 'Show password'}
                        >
                            {showPassword ? (
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                    <line x1="1" y1="1" x2="23" y2="23"></line>
                                </svg>
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                    <circle cx="12" cy="12" r="3"></circle>
                                </svg>
                            )}
                        </button>
                    </div>
                    {errors.password && <div className="form-error" style={{ marginTop: '8px' }}>{errors.password}</div>}
                </div>

                <div className="auth-form-group">
                    <label className="auth-remember">
                        <input
                            type="checkbox"
                            className="auth-checkbox"
                            checked={data.remember}
                            onChange={(e) => setData('remember', e.target.checked)}
                        />
                        <span className="auth-remember-text" data-ui-copy="copy-195327e5c022">
                             Remember me
                        </span>
                    </label>
                </div>

                <button
                    type="submit"
                    className="auth-btn-submit"
                    disabled={processing}
                >
                    {processing ? <span data-ui-copy="copy-3ef8e3da5085">{"Signing In..."}</span> : <span data-ui-copy="copy-cc4acc72e5f9">{"Sign In"}</span>}
                </button>
            </form>
        </GuestLayout>
    );
}
