import bidiFactory from 'bidi-js';

const bidi = bidiFactory();
export const isRtlText = (value: string) => /[\u0590-\u08ff]/.test(value);
export type PdfTextRun = { text: string; rtl: boolean };

/** Visual run order, with logical character order kept for font shaping. */
export function pdfTextRuns(line: string): PdfTextRun[] {
  if (!isRtlText(line)) return [{ text: line, rtl: false }];
  const embedding = bidi.getEmbeddingLevels(line);
  const visual = bidi.getReorderedIndices(line, embedding);
  const runs: Array<PdfTextRun & { start: number; end: number }> = [];
  let start = 0;
  while (start < line.length) {
    let end = start + 1;
    while (end < line.length && embedding.levels[end] === embedding.levels[start]) end++;
    runs.push({
      text: line.slice(start, end),
      rtl: Boolean(embedding.levels[start] & 1),
      start,
      end,
    });
    start = end;
  }
  const positions = new Map(visual.map((logical, index) => [logical, index]));
  return runs
    .sort((a, b) => Math.min(...visualPositions(a)) - Math.min(...visualPositions(b)))
    .map(({ text, rtl }) => ({ text, rtl }));

  function visualPositions(run: { start: number; end: number }) {
    return Array.from({ length: run.end - run.start }, (_, i) => positions.get(run.start + i)!);
  }
}
