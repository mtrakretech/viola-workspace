import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';

export default function Credits() {
    return (
        <AuthenticatedLayout title="Credits" data-ui-title="copy-7f8b58f62fd3">
            <Head title="Credits" data-ui-title="copy-7f8b58f62fd3" />
            <div className="card" style={{ maxWidth: 760 }}>
                <h1 className="card-title" data-ui-copy="copy-7acb18e94638">Icon credits</h1>
                <p style={{ color: 'var(--color-text-muted)', marginBottom: 20 }} data-ui-copy="copy-cbcdf57122eb">
                    The following navigation icons are used under Flaticon&apos;s free license:
                </p>
                <ul style={{ display: 'grid', gap: 12, paddingLeft: 22 }}>
                    <li>
                        Cam Recorder icon by{' '}
                        <a href="https://www.flaticon.com/authors/royyan-wijaya" target="_blank" rel="noreferrer" data-ui-copy="copy-565f527094a7">Royyan Wijaya</a>{' '}
                        on <a href="https://www.flaticon.com/free-icon/cam-recorder_5346453" target="_blank" rel="noreferrer" data-ui-copy="copy-4757c6d8db77">Flaticon</a>.
                    </li>
                    <li>
                        Briefcase icon by{' '}
                        <a href="https://www.flaticon.com/authors/superndre" target="_blank" rel="noreferrer" data-ui-copy="copy-813c4a06a308">Superndre</a>{' '}
                        on <a href="https://www.flaticon.com/free-icon/briefcase_3151423" target="_blank" rel="noreferrer" data-ui-copy="copy-4757c6d8db77">Flaticon</a>.
                    </li>
                </ul>
                <Link href="/" className="btn btn-secondary" style={{ marginTop: 24 }}>Back to dashboard</Link>
            </div>
        </AuthenticatedLayout>
    );
}
