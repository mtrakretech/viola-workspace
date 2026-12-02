import type { Task, User } from '@/types';

/** Stable ordering: users see their role's work first, preserving order within each type. */
export function orderTasksForRole(tasks: Task[], user: Pick<User, 'roles'>): Task[] {
    const roles = user.roles?.map(role => role.slug) ?? [];
    const production = roles.includes('production-team');
    const designer = roles.some(role => ['designer', 'design-team', 'graphic-designer'].includes(role));
    if (!production && !designer) return tasks;
    const priority = (task: Task) => {
        const kind = (task.work_type?.slug || task.work_type?.name || '').toLowerCase();
        const video = /reel|video/.test(kind);
        const design = /design/.test(kind);
        return (production && video) || (designer && design) ? 0 : 1;
    };
    return [...tasks].sort((a, b) => priority(a) - priority(b));
}
