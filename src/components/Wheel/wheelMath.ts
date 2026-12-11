const TAU = Math.PI * 2;

/** Angle from 12 o'clock, clockwise, in [0, 2π). */
export function angleFromCenter(dx: number, dy: number): number {
  let angle = Math.atan2(dx, -dy);
  if (angle < 0) angle += TAU;
  return angle;
}

/**
 * Petal i is centred at i * (2π / n) from 12 o'clock (so petal 0 is on top).
 * Returns null inside the hub or outside the ring.
 */
export function sliceIndexAt(
  dx: number,
  dy: number,
  innerR: number,
  outerR: number,
  count: number,
): number | null {
  if (count === 0) return null;
  const dist = Math.hypot(dx, dy);
  if (dist < innerR || dist > outerR) return null;
  const step = TAU / count;
  return Math.round(angleFromCenter(dx, dy) / step) % count;
}

export function polar(
  cx: number,
  cy: number,
  r: number,
  angle: number,
): { x: number; y: number } {
  return { x: cx + r * Math.sin(angle), y: cy - r * Math.cos(angle) };
}

/** Annular sector between two radii and two angles (clockwise from 12 o'clock). */
export function sectorPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  a0: number,
  a1: number,
): string {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const o0 = polar(cx, cy, outerR, a0);
  const o1 = polar(cx, cy, outerR, a1);
  const i1 = polar(cx, cy, innerR, a1);
  const i0 = polar(cx, cy, innerR, a0);
  return [
    `M ${o0.x} ${o0.y}`,
    `A ${outerR} ${outerR} 0 ${large} 1 ${o1.x} ${o1.y}`,
    `L ${i1.x} ${i1.y}`,
    `A ${innerR} ${innerR} 0 ${large} 0 ${i0.x} ${i0.y}`,
    "Z",
  ].join(" ");
}
