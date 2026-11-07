import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';

export default function Credits() {
    return (
        <AuthenticatedLayout title="Credits">
            <Head title="Credits" />
            <div className="card" style={{ maxWidth: 760 }}>
                <h1 className="card-title">Icon credits</h1>
                <p style={{ color: 'var(--color-text-muted)', marginBottom: 20 }}>
                    The following navigation icons are used under Flaticon&apos;s free license:
                </p>
                <ul style={{ display: 'grid', gap: 12, paddingLeft: 22 }}>
                    <li>
                        Cam Recorder icon by{' '}
                        <a href="https://www.flaticon.com/authors/royyan-wijaya" target="_blank" rel="noreferrer">Royyan Wijaya</a>{' '}
                        on <a href="https://www.flaticon.com/free-icon/cam-recorder_5346453" target="_blank" rel="noreferrer">Flaticon</a>.
                    </li>
                    <li>
                        Briefcase icon by{' '}
                        <a href="https://www.flaticon.com/authors/superndre" target="_blank" rel="noreferrer">Superndre</a>{' '}
                        on <a href="https://www.flaticon.com/free-icon/briefcase_3151423" target="_blank" rel="noreferrer">Flaticon</a>.
                    </li>
                </ul>
                <Link href="/" className="btn btn-secondary" style={{ marginTop: 24 }}>Back to dashboard</Link>
            </div>
        </AuthenticatedLayout>
    );
}
