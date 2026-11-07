import { Link, router } from '@inertiajs/react';

export function monthLabel(month: string) {
    const [year, number] = month.split('-').map(Number);
    return new Date(year, number - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export default function MonthNavigation({ month, url }: { month: string; url: string }) {
    const shift = (direction: number) => {
        const [year, number] = month.split('-').map(Number);
        const date = new Date(year, number - 1 + direction, 1);
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    };
    return <nav className="production-month-nav" aria-label="Production month">
        <Link className="btn btn-secondary" aria-label="Previous production month" href={`${url}?month=${shift(-1)}`}>←</Link>
        <input aria-label="Production month" className="form-input" type="month" value={month} onChange={e => {
            if (e.target.value) router.get(url, { month: e.target.value });
        }} />
        <Link className="btn btn-secondary" aria-label="Next production month" href={`${url}?month=${shift(1)}`}>→</Link>
    </nav>;
}
