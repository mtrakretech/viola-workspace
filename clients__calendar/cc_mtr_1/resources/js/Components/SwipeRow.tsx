import { useEffect, useRef, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export type SwipeAction = { key: string; label: string; icon: LucideIcon; run: () => void; disabled?: boolean; /** Said to screen readers. */ title: string };

const CLOSE_OTHERS = 'viola:swipe-open';
/** One button's room. The same number stands in reminders-v2.css. */
const ROOM = 66;

/**
 * A list row that slides left under the finger and shows round buttons, one after the other, like iPhone's Notes.
 * Everything follows one number, --swipe: how many buttons are uncovered. No React work while the finger moves.
 */
export default function SwipeRow({ id, actions, className, children }: { id: number; actions: SwipeAction[]; className: string; children: ReactNode }) {
    const item = useRef<HTMLLIElement>(null);
    const count = useRef(actions.length);
    count.current = actions.length;
    const settle = useRef((_open: boolean) => {});

    useEffect(() => {
        const el = item.current;
        const row = el?.querySelector<HTMLElement>('.rmd-row');
        if (!el || !row) return;
        let at = 0, from = 0, x = 0, y = 0, lastX = 0, lastTime = 0, speed = 0, moved = false;
        let pointer: number | null = null, sliding = false;

        const show = (value: number) => { at = value; el.style.setProperty('--swipe', String(value)); };
        const isOpen = () => el.dataset.swipe === 'open';
        const finish = (open: boolean) => {
            const before = isOpen();
            delete el.dataset.sliding;
            if (open) el.dataset.swipe = 'open'; else delete el.dataset.swipe;
            show(open ? count.current : 0);
            if (!open || before) return;
            window.dispatchEvent(new CustomEvent(CLOSE_OTHERS, { detail: el }));
            window.parent.postMessage({ type: 'viola:haptic', kind: 'light' }, window.location.origin);
        };
        settle.current = finish;

        const down = (event: PointerEvent) => {
            if (!event.isPrimary || event.button !== 0 || !count.current) return;
            pointer = event.pointerId; x = lastX = event.clientX; y = event.clientY; lastTime = event.timeStamp;
            from = at; speed = 0; sliding = moved = false;
        };
        const move = (event: PointerEvent) => {
            if (event.pointerId !== pointer) return;
            const dx = event.clientX - x, dy = event.clientY - y;
            if (!sliding) {
                if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
                // Up or down is scrolling; to the right there is nothing on a closed row.
                if (Math.abs(dy) > Math.abs(dx) || (dx > 0 && !from)) { pointer = null; return; }
                sliding = moved = true;
                x = event.clientX;
                el.dataset.sliding = '';
                row.setPointerCapture(event.pointerId);
                return;
            }
            const time = event.timeStamp - lastTime;
            if (time > 0) { speed = (event.clientX - lastX) / time; lastX = event.clientX; lastTime = event.timeStamp; }
            const wanted = from - dx / ROOM;
            // Past the last button it gets heavier.
            show(wanted > count.current ? count.current + (wanted - count.current) * .25 : Math.max(0, wanted));
        };
        const up = (event: PointerEvent) => {
            if (event.pointerId !== pointer) return;
            pointer = null;
            if (!sliding) return;
            sliding = false;
            finish(event.type === 'pointercancel' ? from > 0 : Math.abs(speed) > .35 ? speed < 0 : at > count.current / 2);
        };
        // The end of a slide is not a tap. A tap slides the row open, or closed again; faces and buttons keep their own job.
        const click = (event: MouseEvent) => {
            const slid = moved, open = isOpen();
            moved = false;
            if (!slid && !open && (!count.current || (event.target as Element).closest('button, a'))) return;
            event.preventDefault(); event.stopPropagation();
            if (!slid) finish(!open);
        };
        const outside = (event: PointerEvent) => { if (isOpen() && !el.contains(event.target as Node)) finish(false); };
        const other = (event: Event) => { if ((event as CustomEvent).detail !== el && isOpen()) finish(false); };
        row.addEventListener('pointerdown', down);
        row.addEventListener('pointermove', move);
        row.addEventListener('pointerup', up);
        row.addEventListener('pointercancel', up);
        row.addEventListener('click', click, true);
        window.addEventListener('pointerdown', outside, true);
        window.addEventListener(CLOSE_OTHERS, other);
        return () => {
            row.removeEventListener('pointerdown', down);
            row.removeEventListener('pointermove', move);
            row.removeEventListener('pointerup', up);
            row.removeEventListener('pointercancel', up);
            row.removeEventListener('click', click, true);
            window.removeEventListener('pointerdown', outside, true);
            window.removeEventListener(CLOSE_OTHERS, other);
        };
    }, []);

    // A button that went away (someone else's change) must not leave its gap behind.
    useEffect(() => { if (item.current?.dataset.swipe === 'open') settle.current(actions.length > 0); }, [actions.length]);

    return <li ref={item} className="rmd-item" data-reminder={id}>
        {actions.length > 0 && <div className="rmd-actions" onFocus={event => { if (event.target.matches(':focus-visible')) settle.current(true); }}>
            {actions.map(({ key, label, icon: Icon, run, disabled, title }, place) => <button key={key} type="button" className={`rmd-action is-${key}`} style={{ '--place': actions.length - 1 - place } as React.CSSProperties} aria-label={title} disabled={disabled} onClick={() => { settle.current(false); run(); }}>
                <span className="rmd-action-circle"><Icon size={19} aria-hidden="true" /></span>
                <span className="rmd-action-label">{label}</span>
            </button>)}
        </div>}
        <div className={className}>{children}</div>
    </li>;
}
