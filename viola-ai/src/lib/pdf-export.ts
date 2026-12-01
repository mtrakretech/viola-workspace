import PDFDocument from 'pdfkit';
import path from 'node:path';
import { legacyPdf, structuredPdf, type PdfBlock } from './pdf-document';
import { isRtlText, pdfTextRuns } from './pdf-text';

export type PdfImage = { data: Buffer; width: number; height: number };
export type PdfRenderOptions = { resolveImage?: (id: string) => Promise<PdfImage | null> };
const palette = ['#2563eb', '#0d9488', '#e17b27', '#8b5cf6'];
const INK = '#142033',
  MUTED = '#586679',
  LINE = '#dde4ec';

export async function renderPdf(
  content: string,
  title: string,
  options: PdfRenderOptions = {},
): Promise<Buffer> {
  const spec = structuredPdf(content) || legacyPdf(content, title);
  const doc = new PDFDocument({
    size: 'A4',
    margin: 48,
    bufferPages: true,
    autoFirstPage: true,
    info: { Title: spec.title, Creator: 'Viola AI' },
  });
  const chunks: Buffer[] = [];
  const result = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const fonts = path.join(process.cwd(), 'public/fonts');
  doc.registerFont('English', path.join(fonts, 'ViolaEng-Regular.ttf'));
  doc.registerFont('EnglishBold', path.join(fonts, 'ViolaEng-Bold.ttf'));
  doc.registerFont('Kurdish', path.join(fonts, 'ViolaKrd-Regular.ttf'));
  doc.registerFont('KurdishBold', path.join(fonts, 'ViolaKrd-Bold.ttf'));
  const W = doc.page.width,
    H = doc.page.height,
    X = 48,
    CW = W - 96,
    bottom = H - 62;
  let y = 48,
    pageCount = 1;
  const accent =
    spec.accent ||
    (spec.theme === 'creative' ? '#7c3aed' : spec.theme === 'corporate' ? '#087f8c' : '#2563eb');
  const rtl = isRtlText;
  const font = (value: string, bold = false) =>
    doc.font(rtl(value) ? (bold ? 'KurdishBold' : 'Kurdish') : bold ? 'EnglishBold' : 'English');
  // Full-line shaping keeps RTL word order; PDFKit's default cache shapes each word separately.
  const textOptions = (value: string): PDFKit.Mixins.TextOptions =>
    rtl(value) ? { features: [] } : {};
  const textWidth = (value: string, size: number, bold = false): number =>
    pdfTextRuns(value).reduce((total, run) => {
      font(run.text, bold).fontSize(size);
      return total + doc.widthOfString(run.text, { features: [] });
    }, 0);
  const rtlLineHeight = (size: number, bold: boolean) => {
    doc.font(bold ? 'KurdishBold' : 'Kurdish').fontSize(size);
    const kurdish = doc.currentLineHeight(true);
    doc.font(bold ? 'EnglishBold' : 'English').fontSize(size);
    return Math.max(kurdish, doc.currentLineHeight(true)) + 4;
  };
  const rtlLines = (value: string, width: number, size: number, bold: boolean) => {
    const lines: string[] = [];
    for (const paragraph of value.split('\n')) {
      let line = '';
      for (const word of paragraph.split(/\s+/)) {
        const candidate = line ? line + ' ' + word : word;
        if (line && textWidth(candidate, size, bold) > width) {
          lines.push(line);
          line = word;
        } else line = candidate;
        if (textWidth(line, size, bold) > width) {
          let part = '';
          for (const character of line) {
            if (part && textWidth(part + character, size, bold) > width) {
              lines.push(part);
              part = character;
            } else part += character;
          }
          line = part;
        }
      }
      lines.push(line);
    }
    return lines;
  };
  const measure = (value: string, width = CW, size = 11, bold = false) => {
    if (rtl(value)) return rtlLines(value, width, size, bold).length * rtlLineHeight(size, bold);
    font(value, bold).fontSize(size);
    return doc.heightOfString(value || ' ', { width, lineGap: 4, ...textOptions(value) });
  };
  const text = (
    value: string,
    x: number,
    top: number,
    width: number,
    size = 11,
    color = INK,
    bold = false,
  ) => {
    if (rtl(value)) {
      const lineHeight = rtlLineHeight(size, bold);
      rtlLines(value, width, size, bold).forEach((line, index) => {
        let runX = x + width - textWidth(line, size, bold);
        for (const run of pdfTextRuns(line)) {
          font(run.text, bold).fontSize(size).fillColor(color);
          const runWidth = doc.widthOfString(run.text, { features: [] });
          doc.text(run.text, runX, top + index * lineHeight, { lineBreak: false, features: [] });
          runX += runWidth;
        }
      });
      return;
    }
    font(value, bold)
      .fontSize(size)
      .fillColor(color)
      .text(value || ' ', x, top, {
        width,
        lineGap: 4,
        align: rtl(value) ? 'right' : 'left',
        ...textOptions(value),
      });
  };
  const fitLabel = (value: string, width: number, size: number, bold = false) => {
    if (textWidth(value, size, bold) <= width) return value;
    let shortened = value;
    while (shortened && textWidth(shortened + '…', size, bold) > width) {
      shortened = shortened.slice(0, -1);
    }
    return shortened + '…';
  };
  const rect = (
    x: number,
    top: number,
    width: number,
    height: number,
    fill: string,
    radius = 0,
  ) => {
    doc.save();
    radius
      ? doc.roundedRect(x, top, width, height, radius).fill(fill)
      : doc.rect(x, top, width, height).fill(fill);
    doc.restore();
  };
  const newPage = () => {
    if (pageCount >= 100)
      throw new Error('PDF exceeds 100 pages. Split this document into shorter reports.');
    doc.addPage();
    pageCount++;
    y = 64;
  };
  const ensure = (height: number) => {
    if (y + height > bottom) newPage();
  };
  const heading = (value: string, level = '1') => {
    const size = level === '1' ? 20 : 15;
    const h = measure(value, CW, size, true);
    ensure(h + 30);
    y += 10;
    text(value, X, y, CW, size, INK, true);
    y += h + 12;
  };
  // Long paragraphs split into measured lines rather than overflowing the footer.
  const paragraph = (value: string, size = 11, color = INK, indent = 0) => {
    for (const line of value.split('\n')) {
      let current = '';
      for (const token of line.split(/\s+/)) {
        const candidate = current ? current + ' ' + token : token;
        font(candidate).fontSize(size);
        if (current && textWidth(candidate, size) > CW - indent) {
          const h = measure(current, CW - indent, size);
          ensure(h);
          text(current, X + indent, y, CW - indent, size, color);
          y += h;
          current = token;
        } else current = candidate;
        if (textWidth(current, size) > CW - indent) {
          // Even unbroken identifiers/URLs stay on the page.
          let part = '';
          for (const character of current) {
            if (part && textWidth(part + character, size) > CW - indent) {
              const h = measure(part, CW - indent, size);
              ensure(h);
              text(part, X + indent, y, CW - indent, size, color);
              y += h;
              part = character;
            } else part += character;
          }
          current = part;
        }
      }
      if (current) {
        const h = measure(current, CW - indent, size);
        ensure(h);
        text(current, X + indent, y, CW - indent, size, color);
        y += h;
      } else y += 8;
    }
    y += 10;
  };
  const callout = (label: string, value: string) => {
    const h = measure(label, CW - 36, 12, true) + measure(value, CW - 36, 11) + 34;
    if (h > bottom - 64) {
      heading(label, '2');
      paragraph(value);
      return;
    }
    ensure(h + 12);
    rect(X, y, CW, h, '#eef3fa', 10);
    rect(X, y, 4, h, accent);
    text(label, X + 18, y + 14, CW - 36, 12, accent, true);
    text(value, X + 18, y + 22 + measure(label, CW - 36, 12, true), CW - 36);
    y += h + 16;
  };
  // Designed cover/header with a theme-specific accent, not an HTML screenshot.
  const coverTitleSize = measure(spec.title, CW - 40, 28, true) > 370 ? 20 : 28;
  const coverTitleHeight = measure(spec.title, CW - 40, coverTitleSize, true);
  const subtitleOnCover =
    spec.subtitle && coverTitleHeight + measure(spec.subtitle, CW - 40, 12) + 76 < bottom - 74;
  const subHeight = subtitleOnCover ? measure(spec.subtitle!, CW - 40, 12) : 0;
  const coverHeight = Math.max(150, coverTitleHeight + subHeight + 76);
  if (spec.theme === 'creative') {
    rect(0, 0, W, coverHeight + 52, '#172038');
    doc
      .save()
      .circle(W - 30, 18, 110)
      .fill(accent)
      .restore();
  } else rect(X, 48, CW, coverHeight, spec.theme === 'corporate' ? '#132c42' : '#18243a', 14);
  text('VIOLA AI  /  ' + spec.theme.toUpperCase(), X + 20, 68, CW - 40, 9, '#c7d5eb', true);
  text(spec.title, X + 20, 94, CW - 40, coverTitleSize, '#ffffff', true);
  if (subtitleOnCover) text(spec.subtitle!, X + 20, 106 + coverTitleHeight, CW - 40, 12, '#d7e2f0');
  rect(X + 20, 48 + coverHeight - 16, 56, 3, accent);
  y = 48 + coverHeight + 26;
  if (spec.subtitle && !subtitleOnCover) paragraph(spec.subtitle, 12, MUTED);

  const renderTable = (block: Extract<PdfBlock, { type: 'table' }>) => {
    if (block.title) heading(block.title, '2');
    const widths = block.columns.map(() => CW / block.columns.length);
    const size = block.columns.length > 5 ? 9 : 10;
    const headerHeight =
      Math.max(...block.columns.map((value, i) => measure(value, widths[i] - 16, size, true))) + 18;
    if (headerHeight > 160) {
      // Narrow columns with lengthy labels read better as paginated labelled records.
      block.rows.forEach((row, index) => {
        heading('Row ' + (index + 1), '2');
        row.forEach((value, column) => paragraph(block.columns[column] + ': ' + value, size));
      });
      if (block.source) paragraph('Source: ' + block.source, 9, MUTED);
      return;
    }
    const header = () => {
      ensure(headerHeight + 28);
      let x = X;
      for (let i = 0; i < block.columns.length; i++) {
        rect(x, y, widths[i], headerHeight, '#172c45');
        text(block.columns[i], x + 8, y + 9, widths[i] - 16, size, '#ffffff', true);
        x += widths[i];
      }
      y += headerHeight;
    };
    header();
    block.rows.forEach((row, index) => {
      const rowHeight =
        Math.max(...row.map((value, i) => measure(value, widths[i] - 16, size))) + 16;
      if (rowHeight > bottom - 64 - headerHeight) {
        // A huge cell becomes labelled stacked fields, never clipped.
        heading('Row ' + (index + 1), '2');
        row.forEach((value, i) => {
          paragraph(block.columns[i] + ': ' + value, size);
        });
        header();
        return;
      }
      if (y + rowHeight > bottom) {
        newPage();
        header();
      }
      let x = X;
      row.forEach((value, i) => {
        rect(x, y, widths[i], rowHeight, index % 2 ? '#ffffff' : '#f1f5f9');
        text(value, x + 8, y + 8, widths[i] - 16, size);
        x += widths[i];
      });
      doc
        .save()
        .moveTo(X, y + rowHeight)
        .lineTo(X + CW, y + rowHeight)
        .lineWidth(0.5)
        .strokeColor(LINE)
        .stroke()
        .restore();
      y += rowHeight;
    });
    y += 12;
    if (block.source) paragraph('Source: ' + block.source, 9, MUTED);
  };
  const renderChart = (block: Extract<PdfBlock, { type: 'chart' }>) => {
    const height = block.kind === 'donut' ? 280 : 310;
    ensure(height + measure(block.title, CW, 15, true) + 60);
    heading(block.title, '2');
    const top = y;
    const chartColors = [accent, ...palette.filter((c) => c !== accent)];
    if (block.kind === 'donut') {
      const values = block.series[0].values,
        total = values.reduce((a, b) => a + b, 0);
      const cx = X + 110,
        cy = top + 105,
        r = 88;
      let angle = -Math.PI / 2;
      values.forEach((value, index) => {
        const end = angle + (value / total) * Math.PI * 2;
        doc.save().moveTo(cx, cy);
        const steps = Math.max(2, Math.ceil((end - angle) * 30));
        for (let i = 0; i <= steps; i++) {
          const a = angle + ((end - angle) * i) / steps;
          doc.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        doc
          .closePath()
          .fill(chartColors[index % chartColors.length])
          .restore();
        angle = end;
      });
      doc.save().circle(cx, cy, 56).fill('#ffffff').restore();
      text(
        new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(
          total,
        ),
        cx - 48,
        cy - 12,
        96,
        20,
        INK,
        true,
      );
      let ly = top + 8;
      block.labels.forEach((label, index) => {
        if (index < 8) {
          rect(X + 230, ly + 3, 9, 9, chartColors[index % chartColors.length], 2);
          text(fitLabel(label + ': ' + values[index], CW - 246, 10), X + 246, ly, CW - 246, 10);
          ly += 24;
        }
      });
      if (block.labels.length > 8)
        text(
          'All categories are listed in the data table below.',
          X + 230,
          ly + 4,
          CW - 230,
          9,
          MUTED,
        );
      // The complete data table below preserves labels/values for charts with many slices.
      y = top + 220;
    } else {
      const left = X + 48,
        width = CW - 64,
        plotTop = top + 18,
        plotH = 174;
      const values = block.series.flatMap((s) => s.values);
      let min = Math.min(0, ...values),
        max = Math.max(0, ...values);
      if (min === max) max = min + 1;
      const range = max - min;
      const py = (value: number) => plotTop + plotH - ((value - min) / range) * plotH;
      for (let i = 0; i <= 4; i++) {
        const value = min + (range * i) / 4,
          yy = py(value);
        doc
          .save()
          .moveTo(left, yy)
          .lineTo(left + width, yy)
          .lineWidth(0.5)
          .strokeColor(LINE)
          .stroke()
          .restore();
        text(
          new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(
            value,
          ),
          X,
          yy - 5,
          42,
          8,
          MUTED,
        );
      }
      const step = width / block.labels.length;
      block.series.forEach((series, si) => {
        const color = chartColors[si % chartColors.length];
        if (block.kind === 'bar') {
          series.values.forEach((value, index) => {
            const bw = Math.min(34, (step - 6) / block.series.length);
            const xx = left + index * step + step / 2 - (block.series.length * bw) / 2 + si * bw;
            const yy = py(Math.max(0, value));
            rect(xx, yy, Math.max(1, bw - 2), Math.max(0.5, Math.abs(py(value) - py(0))), color, 1);
          });
        } else {
          doc.save().strokeColor(color).lineWidth(2);
          series.values.forEach((value, index) => {
            const xx = left + (index + 0.5) * step;
            if (index === 0) doc.moveTo(xx, py(value));
            else doc.lineTo(xx, py(value));
          });
          doc.stroke().restore();
          series.values.forEach((value, index) =>
            doc
              .save()
              .circle(left + (index + 0.5) * step, py(value), 3)
              .fill(color)
              .restore(),
          );
        }
      });
      const stride = Math.ceil(block.labels.length / 8);
      block.labels.forEach((label, index) => {
        if (index % stride === 0)
          text(
            fitLabel(label, Math.min(step * stride, width - index * step) - 2, 8),
            left + index * step,
            plotTop + plotH + 8,
            Math.min(step * stride, width - index * step),
            8,
            MUTED,
          );
      });
      let lx = X;
      y = plotTop + plotH + 48;
      block.series.forEach((series, index) => {
        rect(lx, y + 3, 9, 9, chartColors[index % chartColors.length], 2);
        text(
          fitLabel(series.name, CW / block.series.length - 22, 9),
          lx + 15,
          y,
          CW / block.series.length - 22,
          9,
        );
        lx += CW / block.series.length;
      });
      y += 26;
    }
    paragraph('Source: ' + block.source + (block.unit ? '  |  Unit: ' + block.unit : ''), 9, MUTED);
    renderTable({
      type: 'table',
      columns: ['Category', ...block.series.map((s) => s.name)],
      rows: block.labels.map((label, i) => [
        label,
        ...block.series.map((s) => String(s.values[i])),
      ]),
    });
  };
  try {
    for (const block of spec.blocks) {
      if (block.type === 'heading') heading(block.text, block.level);
      else if (block.type === 'paragraph') paragraph(block.text);
      else if (block.type === 'list')
        block.items.forEach((item, index) => paragraph(index + 1 + '. ' + item, 11, INK, 10));
      else if (block.type === 'callout') callout(block.title, block.text);
      else if (block.type === 'table') renderTable(block);
      else if (block.type === 'chart') renderChart(block);
      else if (block.type === 'metrics') {
        for (let i = 0; i < block.items.length; i += 3) {
          const items = block.items.slice(i, i + 3),
            gap = 12,
            width = (CW - gap * (items.length - 1)) / items.length;
          const height =
            Math.max(
              ...items.map(
                (item) =>
                  measure(item.label, width - 24, 10) +
                  measure(item.value, width - 24, 22, true) +
                  (item.note ? measure(item.note, width - 24, 9) : 0),
              ),
            ) + 38;
          if (height > bottom - 64) {
            items.forEach((item) =>
              callout(item.label, item.value + (item.note ? ' — ' + item.note : '')),
            );
            continue;
          }
          ensure(height + 14);
          items.forEach((item, index) => {
            const xx = X + index * (width + gap);
            rect(xx, y, width, height, '#eff4fa', 10);
            text(item.label, xx + 12, y + 12, width - 24, 10, MUTED);
            const valueY = y + 20 + measure(item.label, width - 24, 10);
            text(item.value, xx + 12, valueY, width - 24, 22, accent, true);
            if (item.note)
              text(
                item.note,
                xx + 12,
                valueY + measure(item.value, width - 24, 22, true) + 6,
                width - 24,
                9,
                MUTED,
              );
          });
          y += height + 16;
        }
      } else if (block.type === 'image') {
        const image = await options.resolveImage?.(block.attachmentId);
        if (!image)
          throw new Error(
            'A PDF image is unavailable or not owned by this conversation. Regenerate without it.',
          );
        const h = Math.min((CW * image.height) / image.width, 330),
          w = (h * image.width) / image.height;
        const captionH = block.caption ? measure(block.caption, CW, 9) + 12 : 0;
        ensure(h + captionH + 18);
        doc.image(image.data, X + (CW - w) / 2, y, { width: w, height: h });
        y += h + 8;
        if (block.caption) paragraph(block.caption, 9, MUTED);
        else y += 8;
      } else if (block.type === 'divider') {
        ensure(24);
        doc
          .save()
          .moveTo(X, y + 8)
          .lineTo(X + CW, y + 8)
          .strokeColor(LINE)
          .lineWidth(1)
          .stroke()
          .restore();
        y += 24;
      } else if (block.type === 'pageBreak') newPage();
    }
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      doc.save();
      const originalMargin = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      if (i > 0) {
        rect(X, 28, 22, 3, accent);
        text(fitLabel(spec.title, CW - 90, 8), X + 32, 23, CW - 90, 8, MUTED);
      }
      doc
        .moveTo(X, H - 45)
        .lineTo(X + CW, H - 45)
        .strokeColor(LINE)
        .lineWidth(0.5)
        .stroke();
      text('VIOLA AI', X, H - 36, CW - 65, 8, MUTED);
      text(i + 1 + ' / ' + range.count, W - X - 55, H - 36, 55, 8, MUTED);
      doc.page.margins.bottom = originalMargin;
      doc.restore();
    }
    doc.end();
    return await result;
  } catch (error) {
    doc.end();
    await result.catch(() => {});
    throw error;
  }
}
