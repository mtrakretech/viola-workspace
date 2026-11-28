import { useEffect } from 'react';

const toolbar = '.calendar-redesign-header .calendar-compact-toolbar';
const selector = [
    toolbar,
    '.calendar-sidebar-list.active > button',
    '.calendar-client-details > h2',
    '.calendar-client-details > .calendar-client-profile',
    '.calendar-client-details .calendar-summary-list > div',
].join(', ');

export function usePanelArrival() {
    useEffect(() => {
        const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
        const page = document.querySelector('.calendar-redesign-page');
        if (!page || !('IntersectionObserver' in window)) return;

        const frame = window.frameElement as HTMLElement | null;
        const inView = new Set<HTMLElement>();
        const observed = new Set<HTMLElement>();
        const animations = new Set<Animation>();
        let seen = new WeakSet<HTMLElement>();

        const play = () => {
            if (reducedMotion.matches || document.documentElement.dataset.workspaceActive === 'false' || frame?.style.opacity === '0') {
                animations.forEach(animation => animation.cancel());
                seen = new WeakSet();
                return;
            }

            const start = document.timeline.currentTime;
            const positions = new Map<Element | null, number>();
            for (const item of inView) {
                if (seen.has(item) || !item.matches(selector)) continue;
                seen.add(item);
                const header = item.matches(toolbar);
                const panel = item.closest('.calendar-client-panel, .calendar-client-details');
                const position = positions.get(panel) ?? 0;
                positions.set(panel, position + 1);
                const animation = item.animate([
                    { opacity: 0, transform: header ? 'translateY(4px)' : 'translateY(12px) scale(.97)' },
                    { opacity: 1, transform: 'none' },
                ], {
                    id: header ? undefined : '444',
                    duration: header ? 180 : 320,
                    delay: header ? 0 : position * 65,
                    easing: 'cubic-bezier(.16, 1, .3, 1)',
                    fill: 'backwards',
                });
                if (start !== null) animation.startTime = start;
                animations.add(animation);
                animation.finished.then(() => animations.delete(animation), () => animations.delete(animation));
            }
        };

        const intersection = new IntersectionObserver(entries => {
            for (const entry of entries) {
                const element = entry.target as HTMLElement;
                if (entry.isIntersecting && observed.has(element)) inView.add(element);
                else inView.delete(element);
            }
            play();
        }, { threshold: .08 });
        const updateItems = () => {
            const items = new Set(page.querySelectorAll<HTMLElement>(selector));
            for (const item of observed) {
                if (items.has(item)) continue;
                intersection.unobserve(item);
                observed.delete(item);
                inView.delete(item);
            }
            for (const item of items) {
                if (observed.has(item)) continue;
                observed.add(item);
                intersection.observe(item);
            }
        };
        const itemsObserver = new MutationObserver(updateItems);
        const workspaceObserver = new MutationObserver(play);
        updateItems();
        itemsObserver.observe(page, { childList: true, subtree: true, attributeFilter: ['class'] });
        workspaceObserver.observe(document.documentElement, { attributeFilter: ['data-workspace-active'] });
        if (frame) workspaceObserver.observe(frame, { attributeFilter: ['style'] });
        reducedMotion.addEventListener('change', play);

        return () => {
            intersection.disconnect();
            itemsObserver.disconnect();
            workspaceObserver.disconnect();
            reducedMotion.removeEventListener('change', play);
            animations.forEach(animation => animation.cancel());
        };
    }, []);
}
