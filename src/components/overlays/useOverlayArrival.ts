import { useEffect, useRef } from 'react';
import { observeArrival } from '../../lib/observeArrival';

export function useOverlayArrival(onClose: () => void) {
    const root = useRef<HTMLDivElement>(null);
    const closing = useRef(false);
    useEffect(() => {
        if (!root.current) return;
        const element = root.current;
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
            element.querySelector('[data-motion-panel]')?.animate([{ translate: '0 12px', scale: '.97' }, { translate: '0 0', scale: '1' }], { duration: 180, easing: 'cubic-bezier(.16,1,.3,1)' });
        }
        return observeArrival(element, '[data-motion-record]');
    }, []);
    const close = () => {
        if (closing.current) return;
        if (!root.current || matchMedia('(prefers-reduced-motion: reduce)').matches) { onClose(); return; }
        closing.current = true;
        void root.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, fill: 'forwards' }).finished.catch(() => {}).then(onClose);
    };
    return { root, close };
}
