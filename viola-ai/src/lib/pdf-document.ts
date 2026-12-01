import { z } from 'zod';

const text = z.string().max(12000);
const label = z.string().min(1).max(240);
const chart = z
  .object({
    type: z.literal('chart'),
    title: label,
    kind: z.enum(['bar', 'line', 'donut']),
    labels: z.array(z.string().max(80)).min(1).max(24),
    series: z
      .array(
        z
          .object({
            name: label,
            values: z.array(z.number().finite().min(-1e15).max(1e15)).min(1).max(24),
          })
          .strict(),
      )
      .min(1)
      .max(4),
    source: label,
    unit: z.string().max(40).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.series.some((series) => series.values.length !== value.labels.length))
      ctx.addIssue({ code: 'custom', message: 'Each chart series must have one value per label.' });
    if (
      value.kind === 'donut' &&
      (value.series.length !== 1 ||
        value.series[0].values.some((v) => v < 0) ||
        value.series[0].values.reduce((a, b) => a + b, 0) <= 0)
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Donut charts require one nonnegative series with a positive total.',
      });
  });
const block = z.discriminatedUnion('type', [
  z
    .object({ type: z.literal('heading'), text: label, level: z.enum(['1', '2']).default('1') })
    .strict(),
  z.object({ type: z.literal('paragraph'), text }).strict(),
  z.object({ type: z.literal('list'), items: z.array(text).max(100) }).strict(),
  z.object({ type: z.literal('callout'), title: label, text }).strict(),
  z
    .object({
      type: z.literal('metrics'),
      items: z
        .array(
          z
            .object({ label, value: z.string().max(100), note: z.string().max(240).optional() })
            .strict(),
        )
        .min(1)
        .max(6),
    })
    .strict(),
  z
    .object({
      type: z.literal('table'),
      title: label.optional(),
      columns: z.array(label).min(1).max(8),
      rows: z.array(z.array(z.string().max(1200)).max(8)).max(300),
      source: label.optional(),
    })
    .strict(),
  chart,
  z
    .object({
      type: z.literal('image'),
      attachmentId: z.string().regex(/^[a-zA-Z0-9_-]{1,120}$/),
      caption: label.optional(),
    })
    .strict(),
  z.object({ type: z.literal('divider') }).strict(),
  z.object({ type: z.literal('pageBreak') }).strict(),
]);
export const pdfDocumentSchema = z
  .object({
    format: z.literal('viola-document'),
    version: z.literal(1),
    title: label,
    subtitle: z.string().max(600).optional(),
    theme: z.enum(['editorial', 'corporate', 'creative']).default('editorial'),
    accent: z
      .string()
      .regex(/^#[0-9a-f]{6}$/i)
      .optional(),
    blocks: z.array(block).max(160),
  })
  .strict()
  .superRefine((value, ctx) => {
    for (const entry of value.blocks)
      if (entry.type === 'table' && entry.rows.some((row) => row.length !== entry.columns.length))
        ctx.addIssue({ code: 'custom', message: 'Every table row must match its columns.' });
  });
export type PdfDocumentSpec = z.infer<typeof pdfDocumentSchema>;
export type PdfBlock = PdfDocumentSpec['blocks'][number];

export function structuredPdf(content: string): PdfDocumentSpec | null {
  const trimmed = content.trim().replace(/^```(?:json)?\s*|\s*```$/gi, '');
  if (!trimmed.startsWith('{')) return null;
  let value: unknown;
  try {
    value = JSON.parse(trimmed);
  } catch {
    if (trimmed.includes('viola-document'))
      throw new Error('The PDF document JSON is incomplete. Regenerate the file.');
    return null;
  }
  if (
    !value ||
    typeof value !== 'object' ||
    !('format' in value) ||
    value.format !== 'viola-document'
  )
    return null;
  const parsed = pdfDocumentSchema.safeParse(value);
  if (!parsed.success) throw new Error('Invalid PDF layout: ' + parsed.error.issues[0]?.message);
  return parsed.data;
}

/** Existing plain-text/Markdown artifacts remain downloadable with improved typography. */
export function legacyPdf(content: string, title: string): PdfDocumentSpec {
  const blocks: PdfBlock[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) {
      blocks.push({ type: 'paragraph', text: paragraph.join('\n') });
      paragraph = [];
    }
  };
  for (const line of content.split('\n')) {
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({
        type: 'heading',
        text: heading[2].slice(0, 240),
        level: heading[1].length === 1 ? '1' : '2',
      });
    } else if (/^\s*[-*]\s+/.test(line)) {
      flush();
      blocks.push({ type: 'list', items: [line.replace(/^\s*[-*]\s+/, '')] });
    } else if (!line.trim()) flush();
    else paragraph.push(line);
  }
  flush();
  return {
    format: 'viola-document',
    version: 1,
    title: title.replace(/\.pdf$/i, '').replace(/[-_]/g, ' '),
    theme: 'editorial',
    blocks,
  };
}

export const PDF_LAYOUT_INSTRUCTIONS = `The following rules apply ONLY to the content of a .pdf artifact. They do not change ordinary chat replies or non-PDF files: continue answering those normally. For every PDF, the artifact content must be a JSON STRING encoding a complete version-1 Viola document, not plain text or HTML. Schema:
{"format":"viola-document","version":1,"title":"Report title","subtitle":"Optional subtitle","theme":"editorial","accent":"#2563eb","blocks":[...]}
Choose theme editorial, corporate or creative. Use visual hierarchy, concise sections, metric cards and appropriate whitespace. Supported blocks:
- {"type":"heading","text":"Section","level":"1"} (level 1 or 2 as strings)
- {"type":"paragraph","text":"Body"}
- {"type":"list","items":["Point"]}
- {"type":"callout","title":"Key insight","text":"Explanation"}
- {"type":"metrics","items":[{"label":"Metric","value":"Value","note":"Optional note"}]}
- {"type":"table","title":"Optional title","columns":["Month","Value"],"rows":[["October","User supplied value"]],"source":"Optional data source"}
- {"type":"chart","title":"Chart title","kind":"bar","labels":["A","B"],"series":[{"name":"Series","values":[12,18]}],"source":"Actual source","unit":"Optional unit"}
- {"type":"image","attachmentId":"an image ID supplied by the server for this chat","caption":"Optional caption"}
- {"type":"divider"} or {"type":"pageBreak"}
Charts support bar, line and donut, at most 24 labels and 4 series. Each series length must equal label count. Donut supports one nonnegative series with positive total. Every chart automatically includes its complete labelled data table: do not add a separate duplicate table of those figures. Tables allow at most 8 columns and 300 rows. Keep document under 160 blocks and 256 KB. Use concise content when a short page count is requested; the renderer handles actual pagination. Do not output CSS, JavaScript, SVG, remote image URLs or arbitrary properties inside a PDF artifact. Images can only use supplied current-chat attachment IDs. Use charts when meaningful numerical data is available, not as decoration. Never invent real-world figures, sources, research, images, or claims. If data is missing, create an honestly labelled designed template with missing-data callouts, or ask for the specific inputs. Only use synthetic values when the user explicitly requests sample/mock data, and label them as sample in title and source. Preserve the requested language and facts. Only the PDF artifact content must contain complete valid JSON without code fences; this is not a JSON-only instruction for the chat reply.`;
