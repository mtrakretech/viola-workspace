/** A layout is how many pictures stand in each row, from top to bottom. */
export type Layout = number[];
export const LAYOUTS: Layout[] = [[1, 1], [2], [2, 2], [1, 1, 1], [2, 2, 2]];
export const layoutFor = (count: number): Layout => ({ 2: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 1, 2] } as Record<number, Layout>)[count] ?? [2, 2, 2];
/** Every cell as parts of the whole (0–1). */
export const cells = (layout: Layout) => layout.flatMap((count, row) => Array.from({ length: count }, (_, column) => ({ x: column / count, y: row / layout.length, w: 1 / count, h: 1 / layout.length })));
const GAP = 8; const WIDTH = 1080; const HEIGHT = 1920;

export function collage(pictures: (HTMLImageElement | HTMLCanvasElement)[], layout: Layout) {
  const canvas = document.createElement('canvas'); canvas.width = WIDTH; canvas.height = HEIGHT;
  const context = canvas.getContext('2d', { alpha: false })!;
  cells(layout).forEach((cell, index) => {
    const picture = pictures[index];
    if (!picture) return;
    const x = cell.x * WIDTH + (cell.x ? GAP / 2 : 0); const y = cell.y * HEIGHT + (cell.y ? GAP / 2 : 0);
    const width = (cell.x + cell.w) * WIDTH - (cell.x + cell.w < .99 ? GAP / 2 : 0) - x; const height = (cell.y + cell.h) * HEIGHT - (cell.y + cell.h < .99 ? GAP / 2 : 0) - y;
    const fullWidth = picture instanceof HTMLImageElement ? picture.naturalWidth : picture.width; const fullHeight = picture instanceof HTMLImageElement ? picture.naturalHeight : picture.height;
    const scale = Math.max(width / fullWidth, height / fullHeight);
    context.drawImage(picture, (fullWidth - width / scale) / 2, (fullHeight - height / scale) / 2, width / scale, height / scale, x, y, width, height);
  });
  return canvas;
}
