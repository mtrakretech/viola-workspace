import { ChevronDown } from 'lucide-react';
import { reminderPeriod, reminderPeriods } from '@/lib/reminderPeriods';
/** Store HH:mm for the API; show English digits with Kurdish day periods. */
export default function ReminderTimePicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
    const [hours, minutes = '00'] = value.split(':');
    const period = hours ? reminderPeriod(Number(hours)) : reminderPeriods[0];
    const update = (hour: number, minute: string) => onChange(`${String(hour).padStart(2, '0')}:${minute}`);
    return <div className="reminder-time-picker" dir="ltr">
        <span className="reminder-time-select"><select aria-label="Time period" value={period.id} onChange={e => update(reminderPeriods.find(p => p.id === e.target.value)!.hours[0], minutes)}>{reminderPeriods.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select><ChevronDown size={14} aria-hidden="true" /></span>
        <div className="reminder-time-digits" dir="ltr">
            <span className="reminder-time-select"><select required aria-label="Hour" value={hours ? String(Number(hours)) : ''} onChange={e => update(Number(e.target.value), minutes)}><option value="" disabled>--</option>{period.hours.map(hour => <option key={hour} value={hour}>{String(hour % 12 || 12).padStart(2, '0')}</option>)}</select><ChevronDown size={14} aria-hidden="true" /></span>
            <span aria-hidden="true">:</span>
            <span className="reminder-time-select"><select aria-label="Minute" value={minutes} onChange={e => update(hours ? Number(hours) : period.hours[0], e.target.value)}>{Array.from({ length: 60 }, (_, i) => <option key={i} value={String(i).padStart(2, '0')}>{String(i).padStart(2, '0')}</option>)}</select><ChevronDown size={14} aria-hidden="true" /></span>
        </div>
    </div>;
}
