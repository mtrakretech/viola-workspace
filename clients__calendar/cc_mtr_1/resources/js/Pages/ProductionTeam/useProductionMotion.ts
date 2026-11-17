import { useEffect } from 'react';

// Calendar usePanelArrival timings, also used for changing production content.
export function useProductionMotion() {
    useEffect(() => {
        const preference = matchMedia('(prefers-reduced-motion: reduce)');
        const running = new Set<Animation>();
        const animate = (element: Element, delay = 0) => {
            if (preference.matches) return;
            const animation = element.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 180, delay, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
            running.add(animation);
            void animation.finished.catch(() => {}).then(() => running.delete(animation));
        };
        const selector = '.production-client-card, .production-needs-editing-item, .production-entry, .production-client-xam-item';
        const seen = new WeakSet<Element>();
        const watch = () => document.querySelectorAll(selector).forEach(card => {
            if (seen.has(card)) return;
            seen.add(card);
            observer.observe(card);
        });
        const observer = new IntersectionObserver(entries => entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            observer.unobserve(entry.target);
            entry.target.querySelectorAll(':scope > img, :scope > span:not(.production-comet), :scope > div > h2, :scope > div > p, :scope > fieldset > div').forEach((part, i) => animate(part, 160 + Math.min(i, 4) * 65));
        }), { threshold: .08 });
        const mutations = new MutationObserver(records => {
            watch();
            records.forEach(record => {
                if (record.type === 'attributes') {
                    const element = record.target as Element;
                    if (element.matches('.production-status-toggle')) animate(element.querySelector('svg') || element);
                }
                record.addedNodes.forEach(node => {
                    if (node instanceof Element && node.matches('.production-status-time, .production-notify-success, .production-xam-progress, .production-entry-person')) animate(node);
                });
            });
        });
        watch();
        mutations.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-checked'] });
        return () => { observer.disconnect(); mutations.disconnect(); running.forEach(animation => animation.cancel()); };
    }, []);
}
