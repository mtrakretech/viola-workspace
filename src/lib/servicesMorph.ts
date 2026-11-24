export type MorphViewMode = 'list' | 'bars';

export interface RectSlot {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MorphStageMetrics {
  stageWidth: number;
  listHeight: number;
  barStageHeight: number;
  stageHeight: number;
  orbSize: number;
  rowHeight: number;
  rowGap: number;
  barGap: number;
  barBottomPadding: number;
  barTopPadding: number;
}

export interface MorphCardPose {
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius: number;
  textOpacity: number;
  barLabelOpacity: number;
  hatchOpacity: number;
  iconScale: number;
  iconTranslateX: number;
  iconTranslateY: number;
  shadowStrength: number;
  zIndex: number;
}

// [CUSTOMIZE ORBITS]: Normalized (0..1) 2-control-point cubic Bezier scatter loops.
// Each item sweeps across a distinct quadrant for the organic "random-moving icons" look.
const SCATTER_ORBITS: ReadonlyArray<{
  c1x: number;
  c1y: number;
  c2x: number;
  c2y: number;
  staggerRank: number;
}> = [
  { c1x: 0.72, c1y: 1.15, c2x: -0.08, c2y: 0.88, staggerRank: 0.68 },
  { c1x: -0.06, c1y: 1.08, c2x: 0.02, c2y: 0.42, staggerRank: 0.34 },
  { c1x: 1.05, c1y: -0.14, c2x: 0.78, c2y: -0.06, staggerRank: 0.14 },
  { c1x: 0.08, c1y: -0.12, c2x: 0.38, c2y: -0.04, staggerRank: 0.84 },
  { c1x: 0.34, c1y: 1.14, c2x: 0.68, c2y: 1.06, staggerRank: 0.5 },
  { c1x: 1.14, c1y: 0.48, c2x: 1.02, c2y: 0.78, staggerRank: 0.24 },
  { c1x: 0.56, c1y: -0.14, c2x: 0.96, c2y: 0.24, staggerRank: 0.08 },
  { c1x: 1.12, c1y: 0.94, c2x: 1.04, c2y: 0.18, staggerRank: 0.0 },
];

export const clamp01 = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
export const easeInOutCubic = (t: number) => {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};

export function cubicBezier(
  p0: number,
  c1: number,
  c2: number,
  p3: number,
  t: number,
): number {
  const inv = 1 - t;
  return (
    inv * inv * inv * p0 +
    3 * inv * inv * t * c1 +
    3 * inv * t * t * c2 +
    t * t * t * p3
  );
}

// [CUSTOMIZE SIZING]: Adjust rowHeight, barStageHeight, and orbSize to fit your annotated container.
export function getStageMetrics(
  stageWidth: number,
  itemCount: number,
): MorphStageMetrics {
  const isCompact = stageWidth < 460;
  const rowHeight = isCompact ? 46 : 50;
  const rowGap = isCompact ? 7 : 8;
  const orbSize = isCompact ? 40 : 46;
  const barGap = isCompact ? 6 : 10;
  const listHeight =
    itemCount > 0 ? itemCount * rowHeight + (itemCount - 1) * rowGap : 220;
  const barStageHeight = stageWidth < 600 ? 440 : 456;

  return {
    stageWidth,
    listHeight,
    barStageHeight,
    stageHeight: Math.max(barStageHeight, listHeight),
    orbSize,
    rowHeight,
    rowGap,
    barGap,
    barBottomPadding: isCompact ? 54 : 62,
    barTopPadding: isCompact ? 8 : 10,
  };
}

export function computeListSlots(
  count: number,
  metrics: MorphStageMetrics,
): RectSlot[] {
  return Array.from({ length: count }, (_, i) => ({
    x: 0,
    y: i * (metrics.rowHeight + metrics.rowGap),
    width: metrics.stageWidth,
    height: metrics.rowHeight,
  }));
}

export function computeBarSlots(
  weights: number[],
  metrics: MorphStageMetrics,
): RectSlot[] {
  const count = weights.length;
  if (count === 0) return [];

  // Keep four comfortably sized columns per row on phones.
  if (metrics.stageWidth < 600 && count > 4) {
    const columns = 4;
    const gap = 14;
    const sidePadding = 10;
    const width = (metrics.stageWidth - sidePadding * 2 - gap * (columns - 1)) / columns;
    const rowHeight = metrics.barStageHeight / 2;
    return weights.map((weight, index) => {
      const height = lerp(78, rowHeight - 72, clamp01(weight));
      return {
        x: sidePadding + (index % columns) * (width + gap),
        y: (Math.floor(index / columns) + 1) * rowHeight - 55 - height,
        width,
        height,
      };
    });
  }

  const totalGap = metrics.barGap * (count - 1);
  const barWidth = Math.min(86, Math.max(30, (metrics.stageWidth - totalGap) / count));
  const usedWidth = barWidth * count + totalGap;
  const startX = Math.max(0, (metrics.stageWidth - usedWidth) / 2);

  const usableHeight =
    metrics.stageHeight - metrics.barTopPadding - metrics.barBottomPadding;
  const minBarHeight = Math.max(metrics.orbSize + 52, usableHeight * 0.46);
  const maxBarHeight = Math.max(minBarHeight + 48, usableHeight * 0.96);

  return weights.map((weight, index) => {
    const normalized = Math.max(0.25, Math.min(1, weight));
    const height = Math.round(lerp(minBarHeight, maxBarHeight, normalized));
    return {
      x: Math.round(startX + index * (barWidth + metrics.barGap)),
      y: Math.round(metrics.stageHeight - metrics.barBottomPadding - height),
      width: Math.round(barWidth),
      height,
    };
  });
}

export function evaluateMorphFrame(
  globalProgress: number,
  index: number,
  total: number,
  listSlot: RectSlot,
  barSlot: RectSlot,
  orbSize: number,
  stageWidth?: number,
  stageHeight?: number,
): MorphCardPose {
  const t = clamp01(globalProgress);
  const orbit = SCATTER_ORBITS[index % SCATTER_ORBITS.length];

  const staggerSpan = total > 1 ? 0.16 : 0;
  const itemStart = orbit.staggerRank * staggerSpan;
  const localT = clamp01((t - itemStart) / (1 - staggerSpan));

  const collapseT = easeInOutCubic(clamp01(localT / 0.19));
  const flyRaw = clamp01((localT - 0.19) / 0.49);
  const flyT = easeInOutCubic(flyRaw);
  const extrudeRaw = clamp01((localT - 0.68) / 0.32);
  const extrudeT = easeOutCubic(extrudeRaw);

  const collapseOrbX = listSlot.x + (listSlot.width - orbSize) / 2;
  const collapseOrbY = listSlot.y + (listSlot.height - orbSize) / 2;
  const barOrbX = barSlot.x + (barSlot.width - orbSize) / 2;
  const barOrbY =
    barSlot.y + Math.min(12, Math.max(5, (barSlot.width - orbSize) / 2));

  const boundW = Math.max(stageWidth ?? listSlot.width, barSlot.x + barSlot.width);
  const boundH = Math.max(
    stageHeight ?? barSlot.y + barSlot.height + 58,
    listSlot.y + listSlot.height,
  );
  const maxX = Math.max(orbSize, boundW - orbSize);
  const maxY = Math.max(orbSize, boundH - orbSize - 32);

  const flightX = Math.max(
    0,
    Math.min(maxX, cubicBezier(collapseOrbX, orbit.c1x * maxX, orbit.c2x * maxX, barOrbX, flyT)),
  );
  const flightY = Math.max(
    0,
    Math.min(maxY, cubicBezier(collapseOrbY, orbit.c1y * maxY, orbit.c2y * maxY, barOrbY, flyT)),
  );

  let x: number;
  let y: number;
  let width: number;
  let height: number;
  let borderRadius: number;

  if (localT <= 0.19) {
    width = lerp(listSlot.width, orbSize, collapseT);
    height = lerp(listSlot.height, orbSize, collapseT);
    x = lerp(listSlot.x, collapseOrbX, collapseT);
    y = lerp(listSlot.y, collapseOrbY, collapseT);
    borderRadius = lerp(18, orbSize / 2, collapseT);
  } else if (localT < 0.68) {
    const apexPulse = Math.sin(flyRaw * Math.PI) * 4;
    width = lerp(listSlot.width, orbSize, clamp01(collapseT)) + apexPulse;
    height = lerp(listSlot.height, orbSize, clamp01(collapseT)) + apexPulse;
    x = flightX - apexPulse / 2;
    y = flightY - apexPulse / 2;
    borderRadius = Math.max(width, height) / 2;
  } else {
    width = lerp(orbSize, barSlot.width, extrudeT);
    height = lerp(orbSize, barSlot.height, extrudeT);
    x = lerp(flightX, barSlot.x, extrudeT);
    y = lerp(flightY, barSlot.y, extrudeT);
    borderRadius = lerp(orbSize / 2, Math.min(22, barSlot.width / 2), extrudeT);
  }

  const listIconCenterX = 14 + 17;
  const iconTranslateX = lerp(listIconCenterX - width / 2, 0, collapseT);

  // Top-anchored icon center Y prevents clipping while vertical columns extrude downward
  const barTopIconCenterY = Math.min(36, Math.max(25, barSlot.width * 0.54));
  const iconTranslateY =
    localT < 0.68
      ? lerp(listSlot.height / 2, orbSize / 2, collapseT)
      : lerp(orbSize / 2, barTopIconCenterY, extrudeT);

  const airborneFactor = Math.sin(flyRaw * Math.PI);

  return {
    x,
    y,
    width,
    height,
    borderRadius,
    textOpacity: clamp01(1 - localT / 0.13),
    barLabelOpacity: easeOutCubic(clamp01((localT - 0.78) / 0.22)),
    hatchOpacity: easeOutCubic(clamp01((localT - 0.74) / 0.26)),
    iconScale: 1 + airborneFactor * 0.1,
    iconTranslateX,
    iconTranslateY,
    shadowStrength: 0.25 + airborneFactor * 0.8,
    zIndex: Math.round(10 + airborneFactor * 24 + (total - index)),
  };
}