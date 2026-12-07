import calendarStyles from '../../css/app.css?inline';

// A real in-page dialog: no window.open, blob navigation, or popup permission.
export function openCalendarPrint(content: HTMLElement | null, title: string): boolean {
    if (!content) return false;
    const host = window.parent.location.origin === location.origin ? window.parent.document : document;
    host.querySelector('#calendar-print-dialog')?.remove();
    const dialog = host.createElement('dialog');
    dialog.id = 'calendar-print-dialog';
    dialog.setAttribute('aria-label', 'Calendar print preview');
    dialog.style.cssText = 'position:fixed;inset:0;margin:auto;width:min(1100px,100%);height:100dvh;max-width:100%;max-height:100dvh;padding:0;border:0;background:#eee;color:#111;overflow:hidden';
    const wrapper = host.createElement('div');
    wrapper.style.cssText = 'display:flex;flex-direction:column;height:100%;min-height:0';
    const toolbar = host.createElement('header');
    toolbar.style.cssText = 'display:flex;align-items:center;gap:12px;padding:12px;background:#fff;flex-wrap:wrap;font:14px system-ui';
    const close = host.createElement('button'); close.textContent = 'Close preview';
    const print = host.createElement('button'); print.textContent = 'Print / Save PDF'; print.disabled = true;
    for (const button of [close, print]) { button.type = 'button'; button.style.cssText = 'min-height:44px;padding:10px 16px;border:0;border-radius:10px;background:#171717;color:white;font:inherit'; }
    const status = host.createElement('span'); status.setAttribute('role','status'); status.textContent = 'Preparing preview…';
    toolbar.append(close, print, status);
    const frame = host.createElement('iframe'); frame.title = 'Printable calendar';
    frame.style.cssText = 'width:100%;flex:1;min-height:0;border:0;background:white';
    const doc = document.implementation.createHTMLDocument(title);
    const base = doc.createElement('base'); base.href = document.baseURI; doc.head.append(base);
    const viewport = doc.createElement('meta'); viewport.name = 'viewport'; viewport.content = 'width=device-width, initial-scale=1'; doc.head.append(viewport);
    for (const sheet of document.querySelectorAll('link[rel="stylesheet"], style')) doc.head.append(doc.importNode(sheet, true));
    const paperStyles = doc.createElement('style');
    // Apply the actual paper layout on screen, not only inside the print sheet.
    paperStyles.textContent = calendarStyles.replace(/@media\s+print\b/g, '@media all');
    doc.head.append(paperStyles);
    const style = doc.createElement('style');
    style.textContent = 'html,body{margin:0!important;background:white!important;color:black!important;overflow:auto!important}.print-container-active{display:block!important;width:281mm;padding:8mm;box-sizing:content-box}@media print{.print-container-active{zoom:1!important;width:100%!important;padding:0!important;box-sizing:border-box}}';
    doc.head.append(style); const copy = doc.importNode(content,true); copy.classList.add('print-container-active'); doc.body.append(copy);
    frame.srcdoc = '<!doctype html>'+doc.documentElement.outerHTML;
    frame.onload = async () => {
        const preview = frame.contentDocument;
        if (!preview) { status.textContent = 'Preview could not load. Please try again.'; return; }
        const fit = () => {
            const paper = preview.querySelector<HTMLElement>('.print-container-active');
            if (paper) paper.style.zoom = String(Math.min(1, Math.max(0.1, (frame.clientWidth - 16) / (297 * 96 / 25.4))));
        };
        fit();
        const resize = new ResizeObserver(fit); resize.observe(frame);
        dialog.addEventListener('close', () => resize.disconnect(), { once: true });
        await Promise.race([
            Promise.all([preview.fonts.ready, ...Array.from(preview.images, img => img.decode().catch(() => undefined))]),
            new Promise(resolve => setTimeout(resolve, 5000)),
        ]);
        if (!dialog.isConnected) return;
        print.disabled = false; status.textContent = 'Preview ready';
    };
    print.onclick = () => {
        try { frame.contentWindow?.focus(); frame.contentWindow?.print(); status.textContent = 'If no print sheet appears, open this app in Safari or Chrome and try again.'; }
        catch { status.textContent = 'Printing is unavailable in this browser. Open in Safari or Chrome.'; }
    };
    const cleanup = () => { dialog.close(); dialog.remove(); };
    close.onclick = cleanup; dialog.addEventListener('cancel', event => { event.preventDefault(); cleanup(); });
    wrapper.append(toolbar, frame); dialog.append(wrapper); host.body.append(dialog); dialog.showModal(); close.focus();
    return true;
}
