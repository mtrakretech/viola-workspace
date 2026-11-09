import GuestLayout from '@/Layouts/GuestLayout';
import { Head, useForm } from '@inertiajs/react';
import { FormEventHandler } from 'react';

export default function ConfirmPassword() {
    const { data, setData, post, processing, errors, reset } = useForm({ password: '' });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(route('password.confirm'), { onFinish: () => reset('password') });
    };

    return (
        <GuestLayout>
            <Head title="Confirm Password" data-ui-title="copy-f79b9fea9e6a" />
            <p style={{ fontSize: '14px', color: 'var(--color-text-secondary)', marginBottom: '20px' }} data-ui-copy="copy-301466bb5a7a">
                Please confirm your password before continuing.
            </p>
            <form onSubmit={submit}>
                <div className="form-group">
                    <label className="form-label" htmlFor="password" data-ui-copy="copy-394699000354">Password</label>
                    <input id="password" type="password" className="form-input" value={data.password}
                        autoFocus onChange={(e) => setData('password', e.target.value)} required />
                    {errors.password && <div className="form-error">{errors.password}</div>}
                </div>
                <button type="submit" className="btn btn-primary" disabled={processing}
                    style={{ width: '100%', padding: '12px', fontSize: '15px', fontWeight: 600 }}>
                    {processing ? <span data-ui-copy="copy-051357ba5745">{"Confirming..."}</span> : <span data-ui-copy="copy-61d3ed67ce97">{"Confirm"}</span>}
                </button>
            </form>
        </GuestLayout>
    );
}
