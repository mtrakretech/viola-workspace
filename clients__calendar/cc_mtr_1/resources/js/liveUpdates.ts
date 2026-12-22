import { router } from '@inertiajs/react';

// What each page shows. Pages left out (forms) keep their own state.
const PAGES: [string, string[]][] = [
    ['Calendar/', ['tasks', 'clients', 'people']], ['Tasks/', ['tasks', 'clients', 'people']], ['Clients/', ['clients', 'tasks']],
    ['ProductionTeam/', ['production', 'clients']], ['Reports/', ['tasks', 'production', 'clients']],
    ['Users/', ['people']], ['Roles/', ['people']], ['Spaces/Index', ['spaces']], ['Spaces/Show', ['space-content', 'tasks']],
];
const HOME: Record<string, string[]> = {
    stories: ['stories'], tasks: ['stats', 'todayTasks', 'yesterdayTasks', 'tomorrowTasks', 'calendarReminders', 'reminderDates', 'dashboardDate'],
};

/** A page with work the checks below cannot see (a drag, a save on its way) says so here. */
export const liveHold: { current: (() => boolean) | null } = { current: null };

/** Reloads only the data on screen, never while someone is typing or has a window open. */
export function startLiveUpdates(first: string) {
    let page = first;
    let retry = 0;
    const waiting = new Set<string>();
    let pressed = false;
    window.addEventListener('pointerdown', () => { pressed = true; }, true);
    for (const end of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(end, () => { pressed = false; }, true);
    const occupied = () => {
        if (pressed || liveHold.current?.()) return true;
        const field = document.activeElement;
        if (field instanceof HTMLElement && (field.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(field.tagName))) return true;
        return [...document.querySelectorAll('[role="dialog"], dialog[open], [aria-modal="true"]')].some(item => item.getClientRects().length > 0);
    };
    const flush = () => {
        window.clearTimeout(retry);
        if (!waiting.size || document.hidden || document.documentElement.dataset.workspaceActive === 'false') return;
        if (occupied()) { retry = window.setTimeout(flush, 2000); return; }
        const areas = [...waiting]; waiting.clear();
        if (page === 'Dashboard') { router.reload({ only: areas.flatMap(area => HOME[area] ?? []) }); return; }
        if (page === 'Spaces/Show') { router.reload({ only: [...(areas.includes('space-content') ? ['nodes', 'connections', 'library'] : []), ...(areas.includes('tasks') ? ['tasks'] : [])] }); return; }
        router.reload({ except: ['flash', 'appSettings'] });
    };
    router.on('navigate', event => { if (event.detail.page.component !== page) { page = event.detail.page.component; waiting.clear(); } });
    window.addEventListener('message', event => {
        if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.type !== 'viola:live') return;
        const shown = page === 'Dashboard' ? Object.keys(HOME) : PAGES.find(([name]) => page.startsWith(name))?.[1] ?? [];
        for (const area of event.data.areas as string[]) if (shown.includes(area)) waiting.add(area);
        flush();
    });
    // Home already refreshes itself on return.
    window.addEventListener('workspace:resume', () => { if (page === 'Dashboard') waiting.clear(); else flush(); });
    document.addEventListener('visibilitychange', flush);
}
