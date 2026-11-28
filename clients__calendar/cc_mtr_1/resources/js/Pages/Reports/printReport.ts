import styles from './report-paper.css?inline';

export function printReport() {
    const report = document.querySelector<HTMLElement>('.viola-print-report');
    if (!report) return;
    const frame = document.createElement('iframe');
    frame.title = 'Report print document';
    frame.tabIndex = -1;
    frame.style.cssText = 'position:fixed;width:1px;height:1px;border:0;left:-10000px;top:0';
    document.body.append(frame);
    const doc = frame.contentDocument;
    const view = frame.contentWindow;
    if (!doc || !view) { frame.remove(); return; }
    doc.title = 'Viola Workspace – Design & Video Report';
    const sheet = doc.createElement('style');
    sheet.textContent = styles;
    doc.head.append(sheet);
    doc.body.append(doc.importNode(report, true));
    view.addEventListener('afterprint', () => frame.remove(), { once: true });
    view.print();
}
