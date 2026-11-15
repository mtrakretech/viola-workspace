import { useEffect } from 'react';

export function useScrollArrival() {
    useEffect(() => {
        const preference = matchMedia('(prefers-reduced-motion: reduce)');
        if (preference.matches || !('IntersectionObserver' in window)) return;
        const selector = '.calendar-day-card, .calendar-task-card, .calendar-person-option, .avatar-select-options > label';
        const observer = new IntersectionObserver(entries => {
            let cardIndex = 0;
            for (const entry of entries) {
                if (!entry.isIntersecting) {
                    (entry.target as HTMLElement).dataset.scrollArrival = 'pending';
                    continue;
                }
                if (entry.target.matches('.calendar-day-card')) {
                    (entry.target as HTMLElement).style.setProperty('--calendar-arrival-delay', `${cardIndex++ * 65}ms`);
                }
                (entry.target as HTMLElement).dataset.scrollArrival = 'visible';
            }
        }, { threshold: .08 });
        const watch = () => {
            document.querySelectorAll<HTMLElement>(selector).forEach(element => {
                if (element.dataset.scrollArrival) return;
                element.dataset.scrollArrival = 'pending';
                observer.observe(element);
            });
        };
        watch();
        const mutations = new MutationObserver(watch);
        mutations.observe(document.body, { childList: true, subtree: true });
        return () => {
            mutations.disconnect();
            observer.disconnect();
            document.querySelectorAll<HTMLElement>('[data-scroll-arrival]').forEach(element => delete element.dataset.scrollArrival);
        };
    }, []);
}
