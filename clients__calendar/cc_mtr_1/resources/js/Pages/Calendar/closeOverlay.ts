// Keep existing dialog DOM/focus handling alive until its short exit completes.
export function closeOverlay(selector: string, close: () => void) {
    const overlay = document.querySelector<HTMLElement>(selector);
    if (!overlay || matchMedia('(prefers-reduced-motion: reduce)').matches) { close(); return; }
    if (overlay.dataset.closing) return;
    overlay.dataset.closing = 'true';
    const panel = overlay.querySelector<HTMLElement>('.modal, .calendar-day-sheet, .calendar-filter-sheet');
    const animations = [overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, fill: 'forwards' })];
    const sheet = panel?.matches('.calendar-day-sheet, .calendar-filter-sheet') && matchMedia('(max-width: 900px)').matches;
    if (panel) animations.push(panel.animate([{ translate: '0 0', scale: '1' }, { translate: sheet ? '0 100%' : '0 12px', scale: sheet ? '1' : '.97' }], { duration: 90, fill: 'forwards' }));
    void Promise.all(animations.map(animation => animation.finished.catch(() => {}))).then(close);
}
