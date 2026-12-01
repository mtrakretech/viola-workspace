// Match the fill to the area of the two Viola polygons, including their gaps.
export const logoPolygons = [
  [[520.04,43.31],[520.04,251.65],[261.06,418.21],[0,251.65],[0,43.31],[123.41,124.32],[123.41,195.62],[261.06,285.42],[397.6,195.62],[397.6,124.32]],
  [[397.6,.02],[397.6,124.32],[261.06,214.68],[123.41,124.32],[123.41,0],[261.06,86.62]],
];
export const logoPoints = logoPolygons.map(polygon => polygon.map(point => point.join(',')).join(' '));
const height = 418.21;
const slices = 2048;
const sliceHeight = height / slices;
const filledAreas = [0];
for (let slice = 0; slice < slices; slice++) {
  const y = height - (slice + .5) * sliceHeight;
  let width = 0;
  for (const polygon of logoPolygons) {
    const intersections: number[] = [];
    for (let i = 0; i < polygon.length; i++) {
      const [x1, y1] = polygon[i];
      const [x2, y2] = polygon[(i + 1) % polygon.length];
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        intersections.push(x1 + (y - y1) * (x2 - x1) / (y2 - y1));
      }
    }
    intersections.sort((a,b) => a - b);
    for (let i = 0; i < intersections.length; i += 2) width += intersections[i + 1] - intersections[i];
  }
  filledAreas.push(filledAreas[slice] + width * sliceHeight);
}

export function logoFillLevel(percent: number) {
  if (percent <= 0) return height + 8;
  if (percent >= 100) return -8;
  const target = filledAreas[slices] * percent / 100;
  const slice = filledAreas.findIndex(area => area >= target);
  const fraction = (target - filledAreas[slice - 1]) / (filledAreas[slice] - filledAreas[slice - 1]);
  return height - (slice - 1 + fraction) * sliceHeight;
}
