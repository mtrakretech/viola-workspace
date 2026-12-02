/** Shared identity for calendar badges and work-type choices. */
export function workTypeAccent(name: string, fallback: string, slug = ''): string {
    const kind = (slug + ' ' + name).trim().toLowerCase();
    return /reel|video/.test(kind) ? '#ef4444' : /design/.test(kind) ? '#facc15' : fallback;
}
