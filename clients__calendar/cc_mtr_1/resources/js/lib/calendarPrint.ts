// Called synchronously from the user's tap, before any async work.
export function openCalendarPrint(content: HTMLElement | null, title: string): boolean {
    if (!content) return false;
    const preview = window.open('', '_blank');
    if (!preview) return false;
    const doc = preview.document;
    doc.open();
    doc.write('<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>');
    doc.close();
    doc.title = title;
    const base = doc.createElement('base');
    base.href = document.baseURI;
    doc.head.append(base);
    for (const sheet of document.querySelectorAll('link[rel="stylesheet"], style')) doc.head.append(doc.importNode(sheet, true));
    const style = doc.createElement('style');
    style.textContent = 'body{margin:0;background:#eee;color:#111}.calendar-print-actions{position:sticky;top:0;z-index:10;padding:12px;background:white;font:14px system-ui;display:flex;flex-wrap:wrap;gap:12px;align-items:center}.calendar-print-actions button{padding:12px 24px;border:0;border-radius:8px;background:#111;color:white;cursor:pointer;font:inherit}.calendar-print-preview{overflow:auto;padding:12px}.calendar-print-preview>.print-container-active{display:block!important;width:281mm;padding:8mm;background:white;color:black}@media print{.calendar-print-actions{display:none!important}.calendar-print-preview{overflow:visible!important;padding:0!important}.calendar-print-preview>.print-container-active{width:100%!important;padding:0!important}}';
    doc.head.append(style);
    const toolbar = doc.createElement('header');
    toolbar.className = 'calendar-print-actions';
    const button = doc.createElement('button');
    button.type = 'button'; button.textContent = 'Print / Save PDF';
    const status = doc.createElement('span');
    status.textContent = 'Preparing preview…';
    toolbar.append(button, status);
    const paper = doc.createElement('main'); paper.className = 'calendar-print-preview';
    const copy = doc.importNode(content, true); copy.classList.add('print-container-active');
    paper.append(copy); doc.body.append(toolbar, paper);
    button.onclick = () => {
        try { preview.focus(); preview.print(); }
        catch { status.textContent = 'Use your browser Share or menu → Print.'; }
    };
    const ready = Promise.all([...Array.from(doc.images, image => image.decode().catch(() => {})), doc.fonts.ready.catch(() => {})]);
    void Promise.race([ready, new Promise(resolve => setTimeout(resolve, 4000))]).then(() => {
        if (!preview.closed) status.textContent = 'Tap Print / Save PDF, or use your browser Share → Print.';
    });
    return true;
}
