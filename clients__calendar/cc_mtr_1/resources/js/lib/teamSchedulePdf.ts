import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ParsedTeamScheduleDay {
    sourceMonth: string;
    day: number;
    weekday: string;
    deyarClients: string[];
    bejarClients: string[];
}

interface PdfTextItem {
    str: string;
    transform: number[];
}

interface TextLine {
    y: number;
    items: PdfTextItem[];
}

const DATE_PATTERN = /^(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2})$/i;
const MAX_PDF_BYTES = 10 * 1024 * 1024;
const MAX_PDF_PAGES = 10;

export async function parseTeamSchedulePdf(file: File): Promise<{
    pageCount: number;
    rows: ParsedTeamScheduleDay[];
}> {
    if (!file.name.toLowerCase().endsWith('.pdf') || file.size === 0 || file.size > MAX_PDF_BYTES) {
        throw new Error('Choose a PDF file smaller than 10 MB.');
    }

    const loadingTask = getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
        isEvalSupported: false,
        useSystemFonts: true,
    });

    let document: Awaited<typeof loadingTask.promise> | null = null;

    try {
        document = await loadingTask.promise;

        if (document.numPages > MAX_PDF_PAGES) {
            throw new Error(`This PDF has ${document.numPages} pages. The schedule importer supports up to ${MAX_PDF_PAGES}.`);
        }

        const rows: ParsedTeamScheduleDay[] = [];

        for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
            const page = await document.getPage(pageNumber);
            const content = await page.getTextContent();
            const items = (content.items as unknown[]).filter(isPdfTextItem)
                .filter(item => item.str.trim().length > 0);
            rows.push(...readSchedulePage(items));
        }

        if (rows.length === 0) {
            throw new Error('No schedule rows were found. Use the two-column Deyar / Bejar team schedule PDF.');
        }

        const dates = new Set(rows.map(row => `${row.sourceMonth.toLowerCase()}-${row.day}`));

        if (dates.size !== rows.length) {
            throw new Error('The PDF contains repeated schedule dates. Check the file before importing.');
        }

        return { pageCount: document.numPages, rows: rows.sort((a, b) => a.day - b.day) };
    } finally {
        if (document) {
            await document.destroy();
        } else {
            await loadingTask.destroy();
        }
    }
}

function readSchedulePage(items: PdfTextItem[]): ParsedTeamScheduleDay[] {
    const cuts = findColumnCuts(items);
    const lines = groupIntoLines(items).sort((a, b) => b.y - a.y).map(line => ({
        y: line.y,
        height: Math.max(...line.items.map(item => Math.abs(item.transform[3]))),
        date: textInColumn(line.items, Number.NEGATIVE_INFINITY, cuts.dateDay),
        weekday: textInColumn(line.items, cuts.dateDay, cuts.dayDeyar),
        first: textInColumn(line.items, cuts.dayDeyar, cuts.deyarBejar),
        second: textInColumn(line.items, cuts.deyarBejar, Number.POSITIVE_INFINITY),
    }));
    const dates = lines.flatMap(line => {
        const match = line.date.match(DATE_PATTERN);
        const day = Number(match?.[2]);
        if (!match || day < 1 || day > 31) return [];
        return [{ line, sourceMonth: match[1], day, first: [] as string[], second: [] as string[] }];
    });

    for (const line of lines) {
        const datedRow = dates.find(date => date.line === line);
        if (datedRow) {
            if (line.first) datedRow.first.push(line.first);
            if (line.second) datedRow.second.push(line.second);
            continue;
        }
        if (line.date || line.weekday) continue;

        // A wrapped task cell can start above the centered date in its row.
        let owner: typeof dates[number] | undefined;
        let nearestDistance = line.height * 1.5;
        for (const date of dates) {
            const distance = Math.abs(line.y - date.line.y);
            if (distance < nearestDistance) {
                owner = date;
                nearestDistance = distance;
            }
        }
        if (!owner) continue;
        if (line.first) owner.first.push(line.first);
        if (line.second) owner.second.push(line.second);
    }

    return dates.flatMap(({ line, sourceMonth, day, first, second }) => {
        const deyarClients = splitClientNames(first.join(' '));
        const bejarClients = splitClientNames(second.join(' '));
        return deyarClients.length || bejarClients.length
            ? [{ sourceMonth, day, weekday: line.weekday, deyarClients, bejarClients }]
            : [];
    });
}

function isPdfTextItem(item: unknown): item is PdfTextItem {
    return Boolean(
        item
        && typeof item === 'object'
        && 'str' in item
        && typeof item.str === 'string'
        && 'transform' in item
        && Array.isArray(item.transform)
        && item.transform.length >= 6
    );
}

function groupIntoLines(items: PdfTextItem[]): TextLine[] {
    const lines: TextLine[] = [];

    for (const item of items) {
        const y = item.transform[5];
        let line = lines.find(candidate => Math.abs(candidate.y - y) < 1.25);

        if (!line) {
            line = { y, items: [] };
            lines.push(line);
        }

        line.items.push(item);
    }

    return lines.map(line => ({
        ...line,
        items: line.items.sort((a, b) => a.transform[4] - b.transform[4]),
    }));
}

function findColumnCuts(items: PdfTextItem[]) {
    const headerX = (pattern: RegExp, fallback: number) =>
        items.find(item => pattern.test(item.str.trim()))?.transform[4] ?? fallback;
    const dateX = headerX(/^DATE$/i, 61);
    const dayX = headerX(/^DAY$/i, 120);
    const deyarX = headerX(/^(?:DEYAR|DYR)\b.*\bTASKS\b/i, 194);
    const bejarX = headerX(/^BEJAR\b.*\bTASKS\b/i, 373);

    return {
        dateDay: (dateX + dayX) / 2,
        dayDeyar: (dayX + deyarX) / 2,
        deyarBejar: (deyarX + bejarX) / 2,
    };
}

function textInColumn(items: PdfTextItem[], start: number, end: number) {
    return items
        .filter(item => item.transform[4] >= start && item.transform[4] < end)
        .map(item => item.str.trim())
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function splitClientNames(value: string) {
    return value.split(',').map(name => name.trim()).filter(name => name && !/^[-–—]+$/.test(name));
}
