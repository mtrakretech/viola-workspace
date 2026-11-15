import { useEffect } from 'react';

const selector = '.calendar-redesign-header .calendar-compact-toolbar, .calendar-sidebar-list.active > button, .calendar-client-details > h2, .calendar-client-details > .calendar-client-profile, .calendar-client-details .calendar-summary-list > div';

export function usePanelArrival() {
    useEffect(() => {
        if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        let stopped = false;
        const seen = new WeakSet<Element>();
        const pending = new WeakSet<Element>();
        const observer = new IntersectionObserver(entries => {
            let index = 0;
            for (const entry of entries) {
                if (!entry.isIntersecting || pending.has(entry.target)) continue;
                const element = entry.target as HTMLElement;
                pending.add(element);
                const delay = index++ * 65;
                const images = [...element.querySelectorAll('img')];
                Promise.all([document.fonts.ready, ...images.map(image => image.decode().catch(() => {}))]).then(() => {
                    pending.delete(element);
                    if (stopped || !element.isConnected) return;
                    const bounds = element.getBoundingClientRect();
                    const clip = element.closest('.calendar-client-panel')?.getBoundingClientRect();
                    if (bounds.bottom <= Math.max(0, clip?.top ?? 0) || bounds.top >= Math.min(innerHeight, clip?.bottom ?? innerHeight) || !bounds.width) return;
                    seen.add(element);
                    observer.unobserve(element);
                    const header = element.matches('.calendar-compact-toolbar');
                    const firstSummary = element.matches('.calendar-summary-list > div:first-child');
                    const duration = header ? 180 : 320;
                    const frame = [{ opacity: 0, transform: header ? 'translateY(4px)' : 'translateY(12px) scale(.97)' }, { opacity: 1, transform: 'none' }];
                    element.animate(frame, { duration, delay: header ? 0 : delay, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' });
                    if (firstSummary) element.querySelectorAll('.calendar-summary-icon, .calendar-summary-label, dd').forEach((part, i) => part.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 180, delay: delay + 160 + i * 65, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' }));
                });
            }
        }, { threshold: .08 });
        const watch = () => document.querySelectorAll(selector).forEach(element => { if (!seen.has(element)) observer.observe(element); });
        watch();
        const mutations = new MutationObserver(watch);
        mutations.observe(document.querySelector('.calendar-redesign-page')!, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
        return () => { stopped = true; mutations.disconnect(); observer.disconnect(); };
    }, []);
}
