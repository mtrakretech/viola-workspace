import TaskFormFields, {
    buildTaskFormData,
    TaskFormData,
} from '@/Components/TaskFormFields';
import { Client, Task, WorkType } from '@/types';
import { useForm } from '@inertiajs/react';
import { type FormEvent } from 'react';
import { CalendarSettings } from './calendarConfig';
import BatchTaskForm from './BatchTaskForm';

export default function TaskFormModal({
    clients,
    workTypes,
    users,
    task,
    defaultDate,
    settings,
    onClose,
}: {
    clients: Client[];
    workTypes: WorkType[];
    users: { id: number; name: string }[];
    task: Task | null;
    defaultDate: string;
    settings: CalendarSettings;
    onClose: () => void;
}) {
    const form = useForm<TaskFormData>(buildTaskFormData(task, defaultDate));

    if (!task) {
        return <BatchTaskForm clients={clients} workTypes={workTypes} users={users} defaultDate={defaultDate} settings={settings} onClose={onClose} />;
    }

    const submit = (event: FormEvent) => {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onClose(),
        };

        if (task) {
            form.put(`/clients-calendar/tasks/${task.id}`, options);
            return;
        }

        form.post('/clients-calendar/tasks', options);
    };

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div className="modal" onClick={event => event.stopPropagation()}>
                <h3 className="modal-title">{task ? 'Edit Task' : 'New Task'}</h3>

                <form onSubmit={submit}>
                    <TaskFormFields
                        form={form}
                        clients={clients}
                        workTypes={workTypes}
                        users={users}
                        labels={{
                            prepareDay: settings.calendar_prepare_day_text,
                            postDay: settings.calendar_post_day_text,
                            productionDay: settings.calendar_production_day_text,
                            cgiDay: settings.calendar_cgi_day_text,
                        }}
                        modeColors={{
                            post: settings.day_color_post,
                            prepare: settings.day_color_prepare,
                            both: settings.calendar_action_button_bg_color,
                            production: settings.day_color_production,
                            cgi: settings.day_color_cgi,
                        }}
                    />

                    <div className="modal-actions" style={{ marginTop: '24px' }}>
                        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
                        <button type="submit" className="btn btn-primary" disabled={form.processing}>
                            {form.processing ? 'Saving...' : task ? 'Update Task' : 'Create Task'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
