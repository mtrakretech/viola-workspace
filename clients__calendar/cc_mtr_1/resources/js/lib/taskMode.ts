import { Task } from '@/types';
import { type IconName } from '@/Components/Icon';

export type TaskMode = 'prepare' | 'post' | 'both' | 'production' | 'cgi';
export type TaskActionType = 'prepare' | 'post' | 'production' | 'cgi';
export type TaskStatus = 'pending' | 'completed';

export const TASK_MODE_OPTIONS: Array<{ mode: TaskMode; label: string; color: string; icon: IconName }> = [
    { mode: 'post', label: 'Posting Day', color: '#10B981', icon: 'send' },
    { mode: 'prepare', label: 'Preparing Day', color: '#8B5CF6', icon: 'ruler' },
    { mode: 'both', label: 'Both', color: '#F59E0B', icon: 'layers' },
    { mode: 'production', label: 'Production Day', color: '#3B82F6', icon: 'film' },
    { mode: 'cgi', label: 'CGI Day', color: '#F97316', icon: 'cube' },
];

function isTaskMode(value: unknown): value is TaskMode {
    return value === 'prepare' || value === 'post' || value === 'both' || value === 'production' || value === 'cgi';
}

function isTaskStatus(value: unknown): value is TaskStatus {
    return value === 'pending' || value === 'completed';
}

export function getTaskMode(task: Partial<Task>): TaskMode {
    if (isTaskMode(task.task_mode)) {
        return task.task_mode;
    }

    if (task.cgi_date) {
        return 'cgi';
    }

    if (task.production_date) {
        return 'production';
    }

    if (task.prepare_date && task.scheduled_date) {
        return 'both';
    }

    if (task.prepare_date) {
        return 'prepare';
    }

    return 'post';
}

export function isTaskEffectivelyCompleted(task: Partial<Task>): boolean {
    return getEffectiveTaskStatus(task) === 'completed';
}

export function getEffectiveTaskStatus(task: Partial<Task>): TaskStatus {
    if (isTaskStatus(task.effective_status)) {
        return task.effective_status;
    }

    switch (getTaskMode(task)) {
        case 'prepare':
            return task.prepare_status === 'completed' ? 'completed' : 'pending';
        case 'both':
            return task.prepare_status === 'completed' && task.status === 'completed'
                ? 'completed'
                : 'pending';
        case 'production':
            return task.production_status === 'completed' ? 'completed' : 'pending';
        case 'cgi':
            return task.cgi_status === 'completed' ? 'completed' : 'pending';
        default:
            return task.status === 'completed' ? 'completed' : 'pending';
    }
}

export function getTaskModeStatus(task: Partial<Task>, mode = getTaskMode(task)): TaskStatus {
    if (mode === getTaskMode(task)) {
        return getEffectiveTaskStatus(task);
    }

    if (mode === 'prepare') {
        return getTaskPhaseStatus(task, 'prepare');
    }

    if (mode === 'production') {
        return getTaskPhaseStatus(task, 'production');
    }

    if (mode === 'cgi') {
        return getTaskPhaseStatus(task, 'cgi');
    }

    if (mode === 'both') {
        return getTaskPhaseStatus(task, 'prepare') === 'completed' && getTaskPhaseStatus(task, 'post') === 'completed'
            ? 'completed'
            : 'pending';
    }

    return getTaskPhaseStatus(task, 'post');
}

export function getTaskPhaseStatus(task: Partial<Task>, phase: TaskActionType): TaskStatus {
    const statusFromServer = task.phase_statuses?.[phase];
    if (isTaskStatus(statusFromServer)) {
        return statusFromServer;
    }

    if (phase === 'prepare') {
        return task.prepare_status === 'completed' ? 'completed' : 'pending';
    }

    if (phase === 'production') {
        return task.production_status === 'completed' ? 'completed' : 'pending';
    }

    if (phase === 'cgi') {
        return task.cgi_status === 'completed' ? 'completed' : 'pending';
    }

    return task.status === 'completed' ? 'completed' : 'pending';
}

export function getTaskModeLabel(mode: TaskMode) {
    return TASK_MODE_OPTIONS.find(option => option.mode === mode)?.label || mode;
}

export function getTaskModeColor(mode: TaskMode | TaskActionType) {
    return TASK_MODE_OPTIONS.find(option => option.mode === mode)?.color || 'var(--color-primary)';
}

export function getTaskActionPastTense(actionType: TaskActionType) {
    if (actionType === 'prepare') {
        return 'Prepared';
    }

    if (actionType === 'production') {
        return 'Produced';
    }

    if (actionType === 'cgi') {
        return 'CGI Completed';
    }

    return 'Posted';
}

export function hasAnyCompletedTaskPhase(task: Partial<Task>) {
    return getTaskPhaseStatus(task, 'prepare') === 'completed'
        || getTaskPhaseStatus(task, 'post') === 'completed'
        || getTaskPhaseStatus(task, 'production') === 'completed'
        || getTaskPhaseStatus(task, 'cgi') === 'completed';
}

export function getDateInputValue(dateStr?: string | null) {
    if (!dateStr) {
        return '';
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return dateStr;
    }

    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) {
        return '';
    }

    const offset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - offset).toISOString().split('T')[0];
}
