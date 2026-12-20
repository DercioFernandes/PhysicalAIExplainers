/**
 * Pure maths shared by the Optimization playgrounds (no React here, so it can be checked from Node).
 * Every number quoted in optimization.mdx comes from these functions.
 */

export type P = { x: number; y: number };

/* ---------------------------------------------------------------- random */

/** Small seeded random generator (mulberry32): the same seed always gives the same "dice rolls". */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A normal (bell-curve) random number from two uniform ones (Box-Muller). */
export function gauss(r: () => number) {
  const u = Math.max(1e-12, r());
  const v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/* ---------------------------------------------------------------- 1-D gradient descent */

/** The worked example: L(w) = (w - 3)^2, slope 2(w - 3). */
export const bowl1 = (w: number) => (w - 3) ** 2;
export const bowl1d = (w: number) => 2 * (w - 3);

/** Positions w0, w1, ... of plain gradient descent in one dimension. Stops early if it blows up. */
export function descend1D(df: (w: number) => number, w0: number, lr: number, steps: number, limit = 1e3): number[] {
  const out = [w0];
  let w = w0;
  for (let k = 0; k < steps; k++) {
    w = w - lr * df(w);
    out.push(w);
    if (!Number.isFinite(w) || Math.abs(w) > limit) break;
  }
  return out;
}

/** Two valleys: a shallow one on the right, a deeper one on the left (+0.5 keeps every score positive). */
export const twoValleys = (x: number) => (x * x - 1) ** 2 + 0.3 * x + 0.5;
export const twoValleysD = (x: number) => 4 * x * (x * x - 1) + 0.3;

/** Root of g on [a, b] by bisection. */
export function bisect(g: (x: number) => number, a: number, b: number): number {
  let lo = a;
  let hi = b;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (Math.sign(g(mid)) === Math.sign(g(lo))) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export const VALLEY_LEFT = bisect(twoValleysD, -1.5, -0.5);
export const VALLEY_RIGHT = bisect(twoValleysD, 0.5, 1.5);
export const HUMP = bisect(twoValleysD, -0.3, 0.4);

/* ---------------------------------------------------------------- 2-D landscapes */

export interface Landscape {
  id: string;
  name: string;
  f: (x: number, y: number) => number;
  grad: (x: number, y: number) => [number, number];
  xr: [number, number];
  yr: [number, number];
  start: P;
  lr: number;
  lrRange: [number, number];
  minima: { p: P; label: string }[];
}

const dw = (x: number) => 4 * x * (x * x - 1) + 0.3;

export const LANDSCAPES: Landscape[] = [
  {
    id: 'narrow',
    name: 'Narrow valley',
    f: (x, y) => 0.5 * (x * x + 10 * y * y),
    grad: (x, y) => [x, 10 * y],
    xr: [-4, 4],
    yr: [-2.5, 2.5],
    start: { x: -3.5, y: 1.5 },
    lr: 0.18,
    lrRange: [0.005, 0.25],
    minima: [{ p: { x: 0, y: 0 }, label: 'bottom' }],
  },
  {
    id: 'two',
    name: 'Two valleys',
    f: (x, y) => (x * x - 1) ** 2 + 0.3 * x + 2 * y * y,
    grad: (x, y) => [dw(x), 4 * y],
    xr: [-2, 2],
    yr: [-1.25, 1.25],
    start: { x: 1.7, y: 1 },
    lr: 0.05,
    lrRange: [0.005, 0.25],
    minima: [
      { p: { x: bisect(dw, -1.5, -0.5), y: 0 }, label: 'deepest' },
      { p: { x: bisect(dw, 0.5, 1.5), y: 0 }, label: 'shallow' },
    ],
  },
  {
    id: 'banana',
    name: 'Curved valley',
    f: (x, y) => (1 - x) ** 2 + 10 * (y - x * x) ** 2,
    grad: (x, y) => [-2 * (1 - x) - 40 * x * (y - x * x), 20 * (y - x * x)],
    xr: [-2, 2],
    yr: [-1, 1.5],
    start: { x: -1.5, y: 1.2 },
    lr: 0.01,
    lrRange: [0.001, 0.05],
    minima: [{ p: { x: 1, y: 1 }, label: 'bottom' }],
  },
];

export type RunStatus = 'arrived' | 'running' | 'escaped';

/**
 * Gradient descent with optional momentum (heavy ball, PyTorch convention):
 *   v <- beta * v + grad,   p <- p - lr * v.        beta = 0 is plain gradient descent.
 */
export function descend2D(
  grad: (x: number, y: number) => [number, number],
  start: P,
  lr: number,
  beta: number,
  steps: number,
  escape = 50,
): { pts: P[]; escaped: boolean } {
  const pts: P[] = [start];
  let p = start;
  let v = [0, 0];
  for (let k = 0; k < steps; k++) {
    const g = grad(p.x, p.y);
    v = [beta * v[0] + g[0], beta * v[1] + g[1]];
    p = { x: p.x - lr * v[0], y: p.y - lr * v[1] };
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || Math.abs(p.x) > escape || Math.abs(p.y) > escape) {
      return { pts, escaped: true };
    }
    pts.push(p);
  }
  return { pts, escaped: false };
}

/** First step after which the path stays within `tol` of `target` for good (null if it never settles). */
export function settleStep(pts: P[], target: P, tol: number): number | null {
  let last = -1;
  for (let i = 0; i < pts.length; i++) {
    if (Math.hypot(pts[i].x - target.x, pts[i].y - target.y) > tol) last = i;
  }
  return last === pts.length - 1 ? null : last + 1;
}

/* ---------------------------------------------------------------- contour lines */

/**
 * Marching squares. Returns, per level, a flat list of segments in WORLD coordinates:
 * [x1, y1, x2, y2, x1, y1, ...]. Levels are picked at quantiles so the rings look evenly spread.
 */
export function contours(f: (x: number, y: number) => number, xr: [number, number], yr: [number, number], nLevels = 12, nx = 90, ny = 60, levelsIn?: number[]) {
  const [x0, x1] = xr;
  const [y0, y1] = yr;
  const vals = new Float64Array((nx + 1) * (ny + 1));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) vals[j * (nx + 1) + i] = f(x0 + (i / nx) * (x1 - x0), y0 + (j / ny) * (y1 - y0));
  let levels = levelsIn;
  if (!levels) {
    const sorted = Array.from(vals).sort((a, b) => a - b);
    levels = [];
    for (let k = 1; k <= nLevels; k++) {
      const p = (k / (nLevels + 1)) ** 2;
      levels.push(sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]);
    }
  }
  const gx = (i: number) => x0 + (i / nx) * (x1 - x0);
  const gy = (j: number) => y0 + (j / ny) * (y1 - y0);
  return levels.map((lv) => {
    const seg: number[] = [];
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const c = [vals[j * (nx + 1) + i], vals[j * (nx + 1) + i + 1], vals[(j + 1) * (nx + 1) + i + 1], vals[(j + 1) * (nx + 1) + i]];
        const above = c.map((v) => v > lv);
        if (above.every((a) => a) || above.every((a) => !a)) continue;
        const cx = [i, i + 1, i + 1, i];
        const cy = [j, j, j + 1, j + 1];
        const pt = (e: number) => {
          const a = e;
          const b = (e + 1) % 4;
          const t = (lv - c[a]) / (c[b] - c[a]);
          return [gx(cx[a] + t * (cx[b] - cx[a])), gy(cy[a] + t * (cy[b] - cy[a]))];
        };
        const crossed = [0, 1, 2, 3].filter((e) => above[e] !== above[(e + 1) % 4]);
        const push = (e1: number, e2: number) => {
          const p = pt(e1);
          const q = pt(e2);
          seg.push(p[0], p[1], q[0], q[1]);
        };
        if (crossed.length === 2) push(crossed[0], crossed[1]);
        else if (crossed.length === 4) {
          const centreAbove = (c[0] + c[1] + c[2] + c[3]) / 4 > lv;
          for (let k = 0; k < 4; k++) if (above[k] !== centreAbove) push((k + 3) % 4, k);
        }
      }
    }
    return seg;
  });
}

/* ---------------------------------------------------------------- data sets */

/** Lesson 1: a little robot drives forward; after x seconds it has gone y metres. */
export const DRIVE: P[] = [
  { x: 1, y: 1.6 },
  { x: 2, y: 2.1 },
  { x: 3, y: 3.4 },
  { x: 4, y: 3.7 },
  { x: 5, y: 4.9 },
];

/** Lesson 2: a cheap range sensor checked against a ruler (true distance x, reading y). */
export const SENSOR: P[] = [
  { x: 1, y: 2.1 },
  { x: 2, y: 3.9 },
  { x: 3, y: 6.0 },
];
/** Average squared miss of the line y = w x through the SENSOR dots. */
export const sensorLoss = (w: number) => SENSOR.reduce((s, p) => s + (w * p.x - p.y) ** 2, 0) / SENSOR.length;
export const SENSOR_BEST = SENSOR.reduce((s, p) => s + p.x * p.y, 0) / SENSOR.reduce((s, p) => s + p.x * p.x, 0);

/** Least-squares line y = a + b x through some points. */
export function bestLine(pts: P[]) {
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p.x, 0) / n;
  const my = pts.reduce((s, p) => s + p.y, 0) / n;
  let sxy = 0;
  let sxx = 0;
  for (const p of pts) {
    sxy += (p.x - mx) * (p.y - my);
    sxx += (p.x - mx) ** 2;
  }
  const b = sxy / sxx;
  return { a: my - b * mx, b };
}

/** Lesson 7: 40 noisy speed readings from a wheel sensor, centred so the loss map is a round bowl. */
export function makeSpeedData(seed = 7, n = 40): P[] {
  const r = rng(seed);
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    const x = -2.5 + 5 * ((i + r()) / n);
    out.push({ x, y: 0.8 * x + 0.5 + 0.45 * gauss(r) });
  }
  return out;
}

/** Mean squared miss of the line y = w x + b on some points (P.x = w, P.y = b). */
export function lineLoss(pts: P[], w: number, b: number) {
  let s = 0;
  for (const p of pts) s += (w * p.x + b - p.y) ** 2;
  return s / pts.length;
}
export function lineGrad(pts: P[], idx: number[], w: number, b: number): [number, number] {
  let gw = 0;
  let gb = 0;
  for (const i of idx) {
    const e = w * pts[i].x + b - pts[i].y;
    gw += 2 * e * pts[i].x;
    gb += 2 * e;
  }
  return [gw / idx.length, gb / idx.length];
}

/**
 * Mini-batch gradient descent on the line fit. Each step looks at `batch` dots, drawn without
 * replacement (reshuffled every pass through the data). Returns the (w, b) path and the batches used.
 */
export function sgdLine(pts: P[], start: P, lr: number, batch: number, steps: number, seed: number) {
  const r = rng(seed);
  const n = pts.length;
  let order: number[] = [];
  let cursor = n;
  const path: P[] = [start];
  const batches: number[][] = [[]];
  let p = start;
  for (let k = 0; k < steps; k++) {
    const idx: number[] = [];
    while (idx.length < batch) {
      if (cursor >= n) {
        order = Array.from({ length: n }, (_, i) => i);
        for (let i = n - 1; i > 0; i--) {
          const j = Math.floor(r() * (i + 1));
          [order[i], order[j]] = [order[j], order[i]];
        }
        cursor = 0;
      }
      idx.push(order[cursor++]);
    }
    const g = lineGrad(pts, idx, p.x, p.y);
    p = { x: p.x - lr * g[0], y: p.y - lr * g[1] };
    path.push(p);
    batches.push(idx);
  }
  return { path, batches };
}

/* ---------------------------------------------------------------- robot arm */

export const ARM = { l1: 2, l2: 1.5 };

export function armJoints(q1: number, q2: number) {
  const elbow = { x: ARM.l1 * Math.cos(q1), y: ARM.l1 * Math.sin(q1) };
  const hand = { x: elbow.x + ARM.l2 * Math.cos(q1 + q2), y: elbow.y + ARM.l2 * Math.sin(q1 + q2) };
  return { elbow, hand };
}

/** One gradient-descent step on L(q) = ½ |hand(q) − target|². The gradient is Jᵀ (hand − target). */
export function armStep(q: [number, number], t: P, lr: number): [number, number] {
  const [q1, q2] = q;
  const { hand } = armJoints(q1, q2);
  const ex = hand.x - t.x;
  const ey = hand.y - t.y;
  const s1 = Math.sin(q1);
  const c1 = Math.cos(q1);
  const s12 = Math.sin(q1 + q2);
  const c12 = Math.cos(q1 + q2);
  // Jacobian columns: how the hand moves when each joint turns a little.
  const j1 = { x: -ARM.l1 * s1 - ARM.l2 * s12, y: ARM.l1 * c1 + ARM.l2 * c12 };
  const j2 = { x: -ARM.l2 * s12, y: ARM.l2 * c12 };
  const g1 = j1.x * ex + j1.y * ey;
  const g2 = j2.x * ex + j2.y * ey;
  return [q1 - lr * g1, q2 - lr * g2];
}

/* ---------------------------------------------------------------- bumpy curve ("many knobs") */

export const BUMPS = Array.from({ length: 8 }, (_, i) => -3.5 + i);
export const BUMP_W = 0.75;
export const bump = (x: number, c: number) => Math.exp(-((x - c) ** 2) / (2 * BUMP_W * BUMP_W));
/** knobs = [bias, a1..a8] */
export const bumpy = (k: number[], x: number) => BUMPS.reduce((s, c, i) => s + k[i + 1] * bump(x, c), k[0]);
export function bumpyLoss(k: number[], pts: P[]) {
  return pts.reduce((s, p) => s + (bumpy(k, p.x) - p.y) ** 2, 0) / pts.length;
}
export function bumpyGrad(k: number[], pts: P[]) {
  const g = new Array(k.length).fill(0);
  for (const p of pts) {
    const e = (2 * (bumpy(k, p.x) - p.y)) / pts.length;
    g[0] += e;
    BUMPS.forEach((c, i) => (g[i + 1] += e * bump(p.x, c)));
  }
  return g as number[];
}
