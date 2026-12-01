import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import sharp from 'sharp';
import { pdfTextRuns } from './pdf-text';
import { renderPdf } from './pdf-export';
import {
  structuredPdf,
  pdfDocumentSchema,
  PDF_LAYOUT_INSTRUCTIONS,
  type PdfDocumentSpec,
} from './pdf-document';
const sample: PdfDocumentSpec = {
  format: 'viola-document',
  version: 1,
  title: 'Creative performance review',
  subtitle: 'Designed PDF test · synthetic demonstration data, not a real client report',
  theme: 'corporate',
  accent: '#087f8c',
  blocks: [
    { type: 'heading', text: 'October at a glance', level: '1' },
    {
      type: 'paragraph',
      text: 'A designed report with data-driven charts, readable tables, visual hierarchy and generous negative space. These figures are synthetic test values, clearly labelled rather than presented as facts.',
    },
    {
      type: 'metrics',
      items: [
        { label: 'Total enquiries', value: '240', note: 'Synthetic demonstration' },
        { label: 'Completion', value: '82%', note: 'Synthetic demonstration' },
        { label: 'Projects', value: '18', note: 'Synthetic demonstration' },
      ],
    },
    {
      type: 'callout',
      title: 'Data integrity',
      text: 'All chart values below are synthetic test fixtures. No oil-production statistics, sources or market information have been invented.',
    },
    {
      type: 'chart',
      title: 'Enquiries by channel — SAMPLE',
      kind: 'bar',
      labels: ['Search', 'Social', 'Direct', 'Email'],
      series: [
        { name: 'Previous', values: [40, 30, 45, 20] },
        { name: 'Current', values: [65, 70, 60, 45] },
      ],
      source: 'Synthetic renderer test fixture',
      unit: 'enquiries',
    },
    {
      type: 'chart',
      title: 'Weekly movement — SAMPLE',
      kind: 'line',
      labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
      series: [{ name: 'Net change', values: [-12, 8, 2, 18] }],
      source: 'Synthetic renderer test fixture',
    },
    {
      type: 'chart',
      title: 'Channel share — SAMPLE',
      kind: 'donut',
      labels: ['Search', 'Social', 'Direct', 'Email'],
      series: [{ name: 'Share', values: [65, 70, 60, 45] }],
      source: 'Synthetic renderer test fixture',
    },
    { type: 'pageBreak' },
    { type: 'heading', text: 'Long table and pagination', level: '1' },
    {
      type: 'table',
      title: 'Complete records — SAMPLE',
      columns: ['Item', 'Description', 'Value'],
      rows: Array.from({ length: 90 }, (_, i) => [
        String(i + 1),
        'Wrapped record description, synthetic test data with readable content across repeated pages.',
        String(i * 17),
      ]),
      source: 'Synthetic fixture',
    },
    {
      type: 'paragraph',
      text: 'A single long identifier: ' + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.repeat(30),
    },
    { type: 'pageBreak' },
    { type: 'heading', text: 'راپۆرتی تاقیکردنەوە', level: '1' },
    {
      type: 'paragraph',
      text: 'ئەمە راپۆرتێکی تاقیکردنەوەیە. داتاکان تەنها بۆ نموونە و تاقیکردنەوەن.',
    },
    { type: 'paragraph', text: 'Long body copy. '.repeat(450) },
  ],
};
assert.ok(pdfDocumentSchema.safeParse(sample).success);
assert.equal(structuredPdf('Legacy text'), null);
assert.throws(
  () => structuredPdf(JSON.stringify({ ...sample, accent: 'url(https://attacker.test)' })),
  /Invalid PDF layout/,
);
assert.throws(
  () =>
    structuredPdf(
      JSON.stringify({
        ...sample,
        blocks: [{ type: 'image', attachmentId: 'https://remote.test/image.png' }],
      }),
    ),
  /Invalid PDF layout/,
);
assert.throws(
  () =>
    structuredPdf(
      JSON.stringify({
        ...sample,
        blocks: [
          {
            type: 'chart',
            title: 'Mismatch',
            kind: 'bar',
            labels: ['A', 'B'],
            series: [{ name: 'X', values: [1] }],
            source: 'fixture',
          },
        ],
      }),
    ),
  /Invalid PDF layout/,
);
assert.throws(
  () =>
    structuredPdf(
      JSON.stringify({
        ...sample,
        blocks: [
          {
            type: 'chart',
            title: 'Negative',
            kind: 'donut',
            labels: ['A'],
            series: [{ name: 'X', values: [-1] }],
            source: 'fixture',
          },
        ],
      }),
    ),
  /Invalid PDF layout/,
);
assert.throws(
  () =>
    structuredPdf(
      JSON.stringify({
        ...sample,
        blocks: [{ type: 'table', columns: ['A', 'B'], rows: [['wrong']] }],
      }),
    ),
  /Invalid PDF layout/,
);
assert.match(PDF_LAYOUT_INSTRUCTIONS, /Never invent/);
const mixedText = 'داتای نموونە بۆ ساڵی 2026 — synthetic sample: 123. نموونەی نووسینی کوردی.';
const mixedRuns = pdfTextRuns(mixedText);
assert.ok(mixedRuns.some((run) => run.text.includes('2026') && !run.rtl));
assert.ok(mixedRuns.some((run) => run.text.includes('synthetic sample: 123') && !run.rtl));
assert.ok(mixedRuns.some((run) => run.rtl));
assert.equal(
  mixedRuns.reduce((sum, run) => sum + run.text.length, 0),
  mixedText.length,
);
async function main() {
  await mkdir('/tmp/viola-pdf-check', { recursive: true });
  const pdf = await renderPdf(JSON.stringify(sample), 'sample.pdf');
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  await writeFile('/tmp/viola-pdf-check/designed-report.pdf', pdf);
  await writeFile('/tmp/viola-pdf-check/spec.json', JSON.stringify(sample));
  const legacy = await renderPdf('# Existing PDF\n\nExisting content still works.', 'legacy.pdf');
  assert.equal(legacy.subarray(0, 5).toString(), '%PDF-');
  await writeFile('/tmp/viola-pdf-check/legacy.pdf', legacy);
  const image = await sharp({
    create: { width: 640, height: 360, channels: 3, background: '#087f8c' },
  })
    .png()
    .toBuffer();
  const longLabel = 'A lengthy synthetic category label with detailed notes '
    .repeat(4)
    .slice(0, 240);
  const stress: PdfDocumentSpec = {
    ...sample,
    title: longLabel,
    subtitle: 'A deliberately long synthetic subtitle. '.repeat(15),
    theme: 'creative',
    blocks: [
      {
        type: 'metrics',
        items: Array.from({ length: 6 }, () => ({
          label: longLabel,
          value: '123456789012345678901234567890'.repeat(3),
          note: longLabel,
        })),
      },
      ...(['bar', 'line', 'donut'] as const).map((kind) => ({
        type: 'chart' as const,
        kind,
        title: longLabel,
        labels: Array.from(
          { length: 24 },
          (_, i) => 'Sample category ' + i + ' with a lengthy label',
        ),
        series: Array.from({ length: kind === 'donut' ? 1 : 4 }, (_, si) => ({
          name: longLabel,
          values: Array.from({ length: 24 }, (_, i) => (i + 1) * (si + 1) * 1e12),
        })),
        source: 'Synthetic stress fixture — not real data',
      })),
      {
        type: 'table',
        columns: Array.from({ length: 8 }, () => longLabel),
        rows: [Array.from({ length: 8 }, () => 'A lengthy synthetic cell. '.repeat(40))],
      },
      { type: 'image', attachmentId: 'owned-test-image', caption: 'Synthetic image fixture' },
      {
        type: 'paragraph',
        text: 'داتای نموونە بۆ ساڵی 2026 — synthetic sample: 123. نموونەی نووسینی کوردی.',
      },
    ],
  };
  assert.ok(pdfDocumentSchema.safeParse(stress).success);
  const stressPdf = await renderPdf(JSON.stringify(stress), 'stress.pdf', {
    resolveImage: async (id) =>
      id === 'owned-test-image' ? { data: image, width: 640, height: 360 } : null,
  });
  await writeFile('/tmp/viola-pdf-check/stress.pdf', stressPdf);
  await assert.rejects(
    renderPdf(
      JSON.stringify({ ...sample, blocks: [{ type: 'image', attachmentId: 'foreign' }] }),
      'bad.pdf',
    ),
    /unavailable/,
  );
  console.log(
    'Designed PDF, chart validation, safe image IDs, legacy compatibility and multi-page fixtures passed.',
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
