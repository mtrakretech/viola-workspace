import useCalendarPickerAnchor from './useCalendarPickerAnchor';
import { Listbox } from '@headlessui/react';
import { Check, Users } from 'lucide-react';
export default function ReminderEmployees({ value, onChange, employees }: { value: string[]; onChange: (value: string[]) => void; employees: { id: number; name: string; avatar_url?: string }[] }) {
 const picker = useCalendarPickerAnchor();
    const selected = employees.filter(employee => value.includes(String(employee.id)));
    return <Listbox multiple value={value} onChange={onChange}><div className="calendar-person-picker calendar-employee-picker">
        <Listbox.Button ref={picker.ref} className="calendar-person-trigger" aria-label="Employees"><Users size={18} /><span>{selected.length ? selected.map(employee => employee.name).join(', ') : 'Select employees'}</span></Listbox.Button>
        <Listbox.Options anchor={picker.anchor} style={picker.style} portal className="calendar-person-options calendar-person-options-floating glass-surface composer-glass calendar-employee-options">
            {employees.map(employee => <Listbox.Option key={employee.id} value={String(employee.id)} className={({ active, selected }) => 'calendar-person-option' + (active ? ' is-focused' : '') + (selected ? ' is-selected' : '')}>
                {({ selected }) => <>{employee.avatar_url && <img src={employee.avatar_url} alt="" />}<span>{employee.name}</span>{selected && <Check size={18} aria-hidden="true" />}</>}
            </Listbox.Option>)}
        </Listbox.Options>
    </div></Listbox>;
}
