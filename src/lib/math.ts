export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const invLerp = (a: number, b: number, v: number) => (b === a ? 0 : (v - a) / (b - a));
/** Frame-rate independent exponential smoothing factor. */
export const damp = (lambda: number, dt: number) => 1 - Math.exp(-lambda * dt);

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Rounds to the closest multiple of `step`, avoiding floating noise. */
export function roundToStep(v: number, step: number): number {
  if (step <= 0) return v;
  const decimals = Math.max(0, -Math.floor(Math.log10(step)) + 1);
  return Number((Math.round(v / step) * step).toFixed(decimals));
}

/** "Nice" axis ticks (1 / 2 / 2.5 / 5 × 10^n) covering [0, max]. */
export function niceTicks(max: number, count = 5): { ticks: number[]; top: number } {
  if (!(max > 0)) return { ticks: [0, 1], top: 1 };
  const raw = max / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
  const top = Math.ceil(max / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step * 0.01; v += step) ticks.push(Number(v.toPrecision(12)));
  return { ticks, top };
}

export interface Pt {
  x: number;
  y: number;
}

interface Segment {
  x0: number;
  y0: number;
  c1x: number;
  c1y: number;
  c2x: number;
  c2y: number;
  x1: number;
  y1: number;
}

/** Fritsch–Carlson monotone cubic segments (no overshoot — never shows fake dips). */
function monotoneSegments(pts: Pt[]): Segment[] {
  const n = pts.length;
  if (n < 2) return [];
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const h = pts[i + 1].x - pts[i].x;
    dx.push(h);
    slope.push(h === 0 ? 0 : (pts[i + 1].y - pts[i].y) / h);
  }
  const tangent: number[] = new Array(n);
  tangent[0] = slope[0];
  tangent[n - 1] = slope[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (slope[i - 1] * slope[i] <= 0) tangent[i] = 0;
    else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      tangent[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i]);
    }
  }
  const segs: Segment[] = [];
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    segs.push({
      x0: pts[i].x,
      y0: pts[i].y,
      c1x: pts[i].x + h,
      c1y: pts[i].y + tangent[i] * h,
      c2x: pts[i + 1].x - h,
      c2y: pts[i + 1].y - tangent[i + 1] * h,
      x1: pts[i + 1].x,
      y1: pts[i + 1].y,
    });
  }
  return segs;
}

const f2 = (v: number) => (Number.isFinite(v) ? v.toFixed(2) : '0');

/** Smooth monotone path through the points. */
export function linePath(pts: Pt[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M${f2(pts[0].x)},${f2(pts[0].y)}`;
  const segs = monotoneSegments(pts);
  let d = `M${f2(segs[0].x0)},${f2(segs[0].y0)}`;
  for (const s of segs) d += `C${f2(s.c1x)},${f2(s.c1y)} ${f2(s.c2x)},${f2(s.c2y)} ${f2(s.x1)},${f2(s.y1)}`;
  return d;
}

/** Closed area between an upper and a lower curve sharing the same x positions. */
export function areaPath(upper: Pt[], lower: Pt[]): string {
  if (upper.length < 2) return '';
  const up = monotoneSegments(upper);
  const lo = monotoneSegments(lower);
  let d = `M${f2(up[0].x0)},${f2(up[0].y0)}`;
  for (const s of up) d += `C${f2(s.c1x)},${f2(s.c1y)} ${f2(s.c2x)},${f2(s.c2y)} ${f2(s.x1)},${f2(s.y1)}`;
  const last = lo[lo.length - 1];
  d += `L${f2(last.x1)},${f2(last.y1)}`;
  for (let i = lo.length - 1; i >= 0; i--) {
    const s = lo[i];
    d += `C${f2(s.c2x)},${f2(s.c2y)} ${f2(s.c1x)},${f2(s.c1y)} ${f2(s.x0)},${f2(s.y0)}`;
  }
  return `${d}Z`;
}

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
}
