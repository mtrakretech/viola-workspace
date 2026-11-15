import Icon from '@/Components/Icon';
import { useEffect, useRef, useState } from 'react';

function label(value: string) {
    if (!value) return '';
    const [year, month, day] = value.split('-').map(Number);
    return `${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
}

export default function DatePopover({ value, onChange, disabled = false, beforeOpen }: { value: string; onChange: (value: string) => void; disabled?: boolean; beforeOpen?: () => boolean }) {
    const [open, setOpen] = useState(false);
    const [cursor, setCursor] = useState(() => value ? new Date(`${value}T12:00:00`) : new Date());
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const close = (event: MouseEvent) => { if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false); };
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, [open]);
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const days = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    const choose = (day: number) => { onChange(`${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`); setOpen(false); };
    return <div ref={ref} className="date-popover-wrap">
        <button type="button" className={`date-popover-trigger${value ? ' has-value' : ' is-empty'}`} onClick={() => { if (!open && beforeOpen && !beforeOpen()) return; if (!open) setCursor(value ? new Date(`${value}T12:00:00`) : new Date()); setOpen(!open); }} disabled={disabled} aria-label={value ? `Change date ${label(value)}` : 'Select date'} aria-expanded={open} aria-haspopup="dialog">
            <span>{value ? label(value) : <span data-ui-copy="copy-4db89ddda12a">{"Date"}</span>}</span><Icon name="calendar" size={17} />
        </button>
        {open && <div className="date-popover" role="dialog" aria-label="Date picker" data-ui-aria-label="copy-85200976f434" onClick={event => event.stopPropagation()}>
            <header><button type="button" onClick={() => setCursor(new Date(year, month - 1, 1))} aria-label="Previous month" data-ui-copy="copy-ca86addf13d9" data-ui-aria-label="copy-2d7f42bc7c59">‹</button><strong>{cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</strong><button type="button" onClick={() => setCursor(new Date(year, month + 1, 1))} aria-label="Next month" data-ui-copy="copy-4696d70e1c83" data-ui-aria-label="copy-c213e07c9b75">›</button></header>
            <div className="date-weekdays">{['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(day => <span key={day}>{day}</span>)}</div>
            <div className="date-grid">{Array.from({ length: firstDay }).map((_, i) => <span key={`blank-${i}`} />)}{Array.from({ length: days }, (_, i) => i + 1).map(day => {
                const current = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                return <button type="button" key={day} className={current === value ? 'selected' : current === `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}` ? 'today' : ''} onClick={() => choose(day)}>{day}</button>;
            })}</div>
            <div className="date-popover-actions"><button type="button" className="date-today-button" onClick={() => { onChange(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`); setCursor(new Date()); setOpen(false); }} data-ui-copy="copy-64ec7bd63d5b">Today</button>
            <button type="button" className="date-clear-button" disabled={!value} onClick={() => { onChange(''); setOpen(false); }} data-ui-copy="copy-286533f526a3">Clear date</button></div>
        </div>}
    </div>;
}
