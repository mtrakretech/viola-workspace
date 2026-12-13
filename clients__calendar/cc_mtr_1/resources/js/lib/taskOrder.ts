import type { Task, User, WorkType } from '@/types';

type Viewer = Pick<User, 'id' | 'roles'>;
type TaskAssignment = Pick<Task, 'id' | 'user_id' | 'assignees' | 'work_type'>;
type WorkTypeIdentity = Pick<WorkType, 'slug' | 'name'>;

function workTypeKey(workType?: WorkTypeIdentity | null): string {
    const slug = workType?.slug?.toLowerCase().replace(/^over-/, '') || '';
    const name = workType?.name?.toLowerCase() || '';
    if (slug === 'post' || /design/.test(slug + ' ' + name)) return 'post';
    if (/reel|video/.test(slug + ' ' + name)) return 'reel';
    return slug || name;
}

function roleWorkTypes(viewer: Viewer): Set<string> {
    const preferred = new Set<string>();
    for (const role of viewer.roles ?? []) {
        if (role.slug === 'production-team') preferred.add('reel');
        if (['designer', 'design-team', 'graphic-designer'].includes(role.slug)) preferred.add('post');
    }
    return preferred;
}

function isAssigned(task: TaskAssignment, viewer: Viewer): boolean {
    return task.user_id === viewer.id || (task.assignees?.some(person => person.id === viewer.id) ?? false);
}

/** Keep the existing order among tasks with equal priority. */
export function orderTasksForViewer<T extends TaskAssignment>(tasks: T[], viewer: Viewer): T[] {
    const preferred = roleWorkTypes(viewer);
    const priority = (task: T) => isAssigned(task, viewer) ? 0 : preferred.has(workTypeKey(task.work_type)) ? 1 : 2;
    return [...tasks].sort((a, b) => priority(a) - priority(b));
}

/** Rank the choices by the viewer's assignments in the displayed calendar month. */
export function orderWorkTypesForViewer<T extends WorkTypeIdentity>(types: T[], tasks: TaskAssignment[], viewer: Viewer): T[] {
    const preferred = roleWorkTypes(viewer);
    const counts = new Map<string, number>();
    const counted = new Set<number>();
    for (const task of tasks) {
        if (!isAssigned(task, viewer) || counted.has(task.id)) continue;
        counted.add(task.id);
        const type = workTypeKey(task.work_type);
        if (type) counts.set(type, (counts.get(type) ?? 0) + 1);
    }

    return [...types].sort((a, b) => {
        const aKey = workTypeKey(a);
        const bKey = workTypeKey(b);
        return (counts.get(bKey) ?? 0) - (counts.get(aKey) ?? 0)
            || Number(preferred.has(bKey)) - Number(preferred.has(aKey));
    });
}
