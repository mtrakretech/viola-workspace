import styles from './report-paper.css?inline';

export async function printReport(report: HTMLElement | null) {
    if (!report) return;
    const frame = document.createElement('iframe');
    frame.title = 'Report print document';
    frame.tabIndex = -1;
    frame.style.cssText = 'position:fixed;width:1px;height:1px;border:0;left:-10000px;top:0';
    document.body.append(frame);
    const doc = frame.contentDocument;
    const view = frame.contentWindow;
    if (!doc || !view) { frame.remove(); return; }
    const sheet = doc.createElement('style');
    sheet.textContent = styles;
    doc.head.append(sheet);
    const content = doc.importNode(report, true);
    content.classList.add('viola-print-report');
    doc.body.append(content);
    await Promise.all(Array.from(content.querySelectorAll('img'), image => {
        // This frame is off-screen, where a lazy image never loads and decode() would wait forever.
        image.loading = 'eager';
        return image.decode().catch(() => {});
    }));
    view.addEventListener('afterprint', () => frame.remove(), { once: true });
    view.print();
}
