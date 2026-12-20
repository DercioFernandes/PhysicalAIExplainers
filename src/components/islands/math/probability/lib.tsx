/**
 * Small helpers shared by the probability playgrounds (local to this lesson, not part of the kit).
 *
 * - mulberry32 / gauss: a seeded random generator, so every playground starts the same way
 *   (screenshots and the prose can trust the first state) and "roll again" is reproducible.
 * - Bars: rounded columns drawn in world coordinates (the kit has no bar shape).
 * - Disc: a circle with a px radius at a world point.
 * - usePop: a value that springs from 0 to 1 right after mount (things that "arrive").
 */
import { useEffect, useState } from 'react';
import { colors, springs, useSpring, useStage } from '../../kit';
import type { SpringOptions } from '../../kit';

/** Seeded PRNG: same seed, same sequence. Returns floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A standard normal number (mean 0, spread 1) from a uniform generator (Box-Muller). */
export function gauss(rng: () => number): number {
  let u = 0;
  while (u === 0) u = rng();
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Bell curve height at x. */
export const normalPdf = (x: number, mu: number, sigma: number) =>
  Math.exp(-((x - mu) ** 2) / (2 * sigma * sigma)) / (sigma * Math.sqrt(2 * Math.PI));

/** "0.287" → "29%" style, with a sensible number of decimals for small values. */
export function pct(p: number, decimals = 0): string {
  if (!Number.isFinite(p)) return '—';
  return `${(p * 100).toFixed(decimals)}%`;
}

/** A value that springs 0 → 1 just after mount. */
export function usePop(spring: SpringOptions = springs.gentle): number {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return useSpring(on ? 1 : 0, spring);
}

export interface BarsProps {
  /** Bar centres (world x). */
  xs: number[];
  /** Bar heights (world y), already smooth. */
  heights: number[];
  /** Bar width in world units. */
  width: number;
  color?: string;
  opacity?: number;
  base?: number;
  /** Index of a bar to draw stronger (e.g. the one just hit). */
  highlight?: number | null;
  highlightColor?: string;
}

/** Columns with softly rounded tops. Heights below ~0 draw nothing. */
export function Bars({ xs, heights, width, color = colors.accent, opacity = 0.85, base = 0, highlight = null, highlightColor = colors.teal }: BarsProps) {
  const st = useStage();
  const wPx = Math.max(1, width * st.unit.x);
  const r = Math.min(5, wPx / 3);
  return (
    <g clipPath={st.clip}>
      {xs.map((x, i) => {
        const h = heights[i] ?? 0;
        const top = st.sy(base + Math.max(0, h));
        const bot = st.sy(base);
        const hPx = bot - top;
        if (hPx < 0.4) return null;
        const left = st.sx(x) - wPx / 2;
        const rr = Math.min(r, hPx);
        // Rounded top corners, square bottom.
        const d = `M${left},${bot} V${top + rr} Q${left},${top} ${left + rr},${top} H${left + wPx - rr} Q${left + wPx},${top} ${left + wPx},${top + rr} V${bot} Z`;
        return <path key={i} d={d} fill={i === highlight ? highlightColor : color} fillOpacity={i === highlight ? 1 : opacity} />;
      })}
    </g>
  );
}

/** A circle at a world point with a px radius. */
export function Disc({ x, y, r, fill, stroke, strokeWidth, opacity }: { x: number; y: number; r: number; fill: string; stroke?: string; strokeWidth?: number; opacity?: number }) {
  const st = useStage();
  if (r <= 0.05) return null;
  return <circle cx={st.sx(x)} cy={st.sy(y)} r={r} fill={fill} stroke={stroke} strokeWidth={strokeWidth} opacity={opacity} />;
}

/** Dice face pips for a value 1..6, centred at a world point, size in px. */
export function DieFace({ x, y, value, size, color = colors.ink, fill = colors.canvas }: { x: number; y: number; value: number; size: number; color?: string; fill?: string }) {
  const st = useStage();
  const cx = st.sx(x);
  const cy = st.sy(y);
  const q = size * 0.27;
  const spots: Record<number, [number, number][]> = {
    1: [[0, 0]],
    2: [[-1, -1], [1, 1]],
    3: [[-1, -1], [0, 0], [1, 1]],
    4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
    6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  };
  return (
    <g>
      <rect x={cx - size / 2} y={cy - size / 2} width={size} height={size} rx={size * 0.22} fill={fill} stroke={color} strokeWidth={1.75} />
      {(spots[value] ?? []).map(([a, b], i) => (
        <circle key={i} cx={cx + a * q} cy={cy + b * q} r={size * 0.085} fill={color} />
      ))}
    </g>
  );
}

/** Bottom padding (px) that leaves room for <AxisNameBelow> under the tick numbers. */
export const AXIS_NAME_PAD = 46;

/**
 * The x-axis name drawn under the tick numbers (right-aligned), instead of the kit's spot just above
 * the axis, where bars and filled areas would cover it. Pair with `padding={{ bottom: AXIS_NAME_PAD }}`.
 */
export function AxisNameBelow({ children }: { children: string }) {
  const st = useStage();
  return (
    <g className="kit-axis-name" aria-hidden="true">
      <text x={st.plot.right} y={st.plot.bottom + 38} textAnchor="end">
        {children}
      </text>
    </g>
  );
}
