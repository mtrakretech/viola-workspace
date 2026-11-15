export function observeArrival(root: HTMLElement, selector: string, viewport: HTMLElement | null = null) {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    if (preference.matches || !('IntersectionObserver' in window) || !HTMLElement.prototype.animate) return () => {};
    const seen = new Set<HTMLElement>();
    const animations = new Set<Animation>();
    const versions = new WeakMap<HTMLElement, number>();
    const visible = new Set<Element>();
    const running = new WeakMap<HTMLElement, Animation>();
    let active = true;
    const reveal = async (element: HTMLElement, delay: number) => {
        const version = (versions.get(element) || 0) + 1;
        versions.set(element, version);
        await Promise.all(Array.from(element.querySelectorAll('img'), image => image.decode().catch(() => {})));
        if (!active || versions.get(element) !== version) return;
        element.style.removeProperty('opacity');
        const soften = element.matches('.workspace-client-folder');
        const from = element.matches?.('.workspace-dashboard .task-card, .tasks-workspace-table tbody > tr, .task-mobile-list > article') ? '-12px 0' : '0 12px';
        const animation = element.animate([
            { opacity: 0, translate: from, scale: '.97', ...(soften && { filter: 'blur(3px)' }) },
            { opacity: 1, translate: '0 0', scale: '1', ...(soften && { filter: 'blur(0px)' }) },
        ], { duration: 320, delay, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
        animations.add(animation);
        running.set(element, animation);
        void animation.finished.catch(() => {}).then(() => animations.delete(animation));
    };
    const observer = new IntersectionObserver(entries => {
        let index = 0;
        for (const entry of entries) {
            const element = entry.target as HTMLElement;
            if (!entry.isIntersecting) {
                visible.delete(element);
                running.get(element)?.cancel();
                versions.set(element, (versions.get(element) || 0) + 1);
                element.style.opacity = '0';
                continue;
            }
            if (visible.has(element)) continue;
            visible.add(element);
            const delay = index++ * 65;
            void reveal(element, element.matches?.('.production-client-card, .production-needs-editing-item, .workspace-client-folder') ? delay : Math.min(delay, 390));
        }
    }, { threshold: 0, root: viewport });
    const watch = () => root.querySelectorAll<HTMLElement>(selector).forEach(element => {
        if (seen.has(element)) return;
        seen.add(element);
        element.style.opacity = '0';
        observer.observe(element);
    });
    const finish = () => {
        active = false;
        observer.disconnect();
        animations.forEach(animation => animation.cancel());
        seen.forEach(element => element.style.removeProperty('opacity'));
    };
    preference.addEventListener('change', finish);
    watch();
    const mutations = new MutationObserver(watch);
    mutations.observe(root, { childList: true, subtree: true });
    return () => { active = false; mutations.disconnect(); finish(); preference.removeEventListener('change', finish); };
}
