import Icon from '@/Components/Icon';
import { Link } from '@inertiajs/react';

export default function ReportNavigation({ current }: { current: 'calendar' | 'production' }) {
    return <nav className="report-view-switch" aria-label="Report sections">
        <Link href="/clients-calendar/reports" aria-current={current === 'calendar' ? 'page' : undefined}><Icon name="calendar" size={17} /> Calendar &amp; Tasks</Link>
        <Link href="/clients-calendar/reports/production-team" aria-current={current === 'production' ? 'page' : undefined}><Icon name="film" size={17} /> Production Team</Link>
    </nav>;
}
