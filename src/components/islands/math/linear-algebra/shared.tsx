/**
 * Small helpers shared by the linear-algebra playgrounds. Built on the widget kit; nothing here
 * changes the kit. Things the kit does not have (yet) live here:
 *   - <Poly>: a filled polygon in world coordinates
 *   - <WarpedGrid>: the grid after a 2×2 matrix has been applied
 *   - <House>: a little house (with an off-centre door, so mirror flips are visible)
 *   - <VecReadout>: a readout for a pair of numbers, "(3, 2)", that counts like <Readout>
 *   - <MatrixView>: a 2×2 matrix in HTML, first column green-teal, second column blue
 */
import { useSyncExternalStore } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { colors, fmt, springs, useSpringArray, useStage } from '../../kit';
import type { Vec2 } from '../../kit';
import './la.css';

/* ---------------------------------------------------------------- numbers + words */

/** A 2×2 matrix as [a, b, c, d] = [[a, b], [c, d]]. Columns: (a, c) and (b, d). */
export type Mat = [number, number, number, number];

export const I: Mat = [1, 0, 0, 1];
export const apply = (m: Mat, p: Vec2): Vec2 => ({ x: m[0] * p.x + m[1] * p.y, y: m[2] * p.x + m[3] * p.y });
export const mul = (A: Mat, B: Mat): Mat => [
  A[0] * B[0] + A[1] * B[2],
  A[0] * B[1] + A[1] * B[3],
  A[2] * B[0] + A[3] * B[2],
  A[2] * B[1] + A[3] * B[3],
];
export const det = (m: Mat) => m[0] * m[3] - m[1] * m[2];
export const fromCols = (c1: Vec2, c2: Vec2): Mat => [c1.x, c2.x, c1.y, c2.y];
export const rot = (deg: number): Mat => {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [c, -s, s, c];
};
export const lerpMat = (A: Mat, B: Mat, t: number): Mat => [0, 1, 2, 3].map((i) => A[i] + (B[i] - A[i]) * t) as Mat;
export const add = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Vec2, k: number): Vec2 => ({ x: a.x * k, y: a.y * k });
export const dot = (a: Vec2, b: Vec2) => a.x * b.x + a.y * b.y;
export const len = (a: Vec2) => Math.hypot(a.x, a.y);
/** Wrap an angle in degrees to (−180, 180]. */
export const wrapDeg = (d: number) => {
  const w = ((((d + 180) % 360) + 360) % 360) - 180;
  return w === -180 ? 180 : w;
};

/** A number for reading: "3", "2.6", "−0.5" (trailing zeros trimmed, a real minus sign, never "−0"). */
export function nice(v: number, d = 2): string {
  const r = Number(v.toFixed(d));
  if (r === 0) return '0';
  return String(r).replace('-', '−');
}
/** A number inside a sum: negatives get brackets, "3 + (−1)". */
export const paren = (v: number, d = 2) => (Number(v.toFixed(d)) < 0 ? `(${nice(v, d)})` : nice(v, d));
/** "(3, 2)" */
export const pair = (v: Vec2, d = 2) => `(${nice(v.x, d)}, ${nice(v.y, d)})`;
/** "3 right" / "2 left" / "no steps sideways". */
export function walk(v: number, pos: string, neg: string, none: string, d = 1): string {
  if (Math.abs(v) < 0.5 * Math.pow(10, -d)) return none;
  return `${nice(Math.abs(v), d)} ${v > 0 ? pos : neg}`;
}

/** True on phone-width screens: lets a playground show a tighter, larger view. */
const NARROW = '(max-width: 520px)';
export function useNarrow(): boolean {
  return useSyncExternalStore(
    (cb) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {};
      const mq = window.matchMedia(NARROW);
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    () => typeof window !== 'undefined' && !!window.matchMedia?.(NARROW).matches,
    () => false,
  );
}

/* ---------------------------------------------------------------- shapes */

export interface PolyProps {
  points: Vec2[];
  color?: string;
  fill?: string;
  fillOpacity?: number;
  width?: number;
  dashed?: boolean;
  opacity?: number;
}

/** A closed polygon in world coordinates, trimmed to the plot. */
export function Poly({ points, color = colors.ink, fill = 'none', fillOpacity = 1, width = 2, dashed = false, opacity }: PolyProps) {
  const st = useStage();
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${st.sx(p.x).toFixed(1)},${st.sy(p.y).toFixed(1)}`).join('') + 'Z';
  return (
    <path
      clipPath={st.clip}
      d={d}
      fill={fill}
      fillOpacity={fillOpacity}
      stroke={color}
      strokeWidth={width}
      strokeLinejoin="round"
      strokeDasharray={dashed ? `${width * 2.6} ${width * 2.4}` : undefined}
      opacity={opacity}
    />
  );
}

/** The plane's grid after the matrix m: lines x = k and y = k, carried along. */
export function WarpedGrid({ m, at = { x: 0, y: 0 }, range = 10, color = colors.accent, opacity = 0.3 }: { m: Mat; at?: Vec2; range?: number; color?: string; opacity?: number }) {
  const st = useStage();
  const seg = (a: Vec2, b: Vec2) => {
    const p = add(apply(m, a), at);
    const q = add(apply(m, b), at);
    return `M${st.sx(p.x).toFixed(1)},${st.sy(p.y).toFixed(1)}L${st.sx(q.x).toFixed(1)},${st.sy(q.y).toFixed(1)}`;
  };
  let lines = '';
  let axes = '';
  for (let k = -range; k <= range; k++) {
    const d = seg({ x: k, y: -range }, { x: k, y: range }) + seg({ x: -range, y: k }, { x: range, y: k });
    if (k === 0) axes += d;
    else lines += d;
  }
  return (
    <g clipPath={st.clip} aria-hidden="true">
      <path d={lines} stroke={color} strokeWidth={1.25} opacity={opacity} fill="none" />
      <path d={axes} stroke={color} strokeWidth={2} opacity={Math.min(1, opacity * 2.2)} fill="none" />
    </g>
  );
}

/** House outline in its own coordinates: 1 wide, walls 1 tall, roof peak at 1.5. */
export const HOUSE: Vec2[] = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0.5, y: 1.5 },
  { x: 0, y: 1 },
];
/** The door sits on the left, so a mirror flip is easy to spot. */
export const DOOR: Vec2[] = [
  { x: 0.15, y: 0 },
  { x: 0.42, y: 0 },
  { x: 0.42, y: 0.55 },
  { x: 0.15, y: 0.55 },
];
const WINDOW: Vec2[] = [
  { x: 0.6, y: 0.45 },
  { x: 0.85, y: 0.45 },
  { x: 0.85, y: 0.75 },
  { x: 0.6, y: 0.75 },
];

/** The house, placed at `pre` in the plain plane, carried by the matrix m, then shifted by `at`. */
export function House({ m, pre = { x: 0, y: 0 }, at = { x: 0, y: 0 }, color = colors.ink, dashed = false, fillOpacity = 0.14, opacity }: { m: Mat; pre?: Vec2; at?: Vec2; color?: string; dashed?: boolean; fillOpacity?: number; opacity?: number }) {
  const T = (pts: Vec2[]) => pts.map((p) => add(apply(m, add(p, pre)), at));
  return (
    <g opacity={opacity}>
      <Poly points={T(HOUSE)} color={color} fill={dashed ? 'none' : colors.accent} fillOpacity={fillOpacity} width={2.25} dashed={dashed} />
      {!dashed && (
        <>
          <Poly points={T(DOOR)} color={color} fill={color} fillOpacity={0.85} width={1.5} />
          <Poly points={T(WINDOW)} color={color} fill={colors.canvas} width={1.5} />
        </>
      )}
    </g>
  );
}

/* ---------------------------------------------------------------- HTML readouts */

/** Like the kit's <Readout>, but for a pair of numbers: "(3, 2)". Counts to new values. */
export function VecReadout({ label, v, decimals = 1, color }: { label: ReactNode; v: Vec2; decimals?: number; color?: string }) {
  const [x, y] = useSpringArray([v.x, v.y], { ...springs.number, precision: 0.5 * Math.pow(10, -decimals) });
  return (
    <div className="kit-readout la-vec" style={color ? ({ '--c': color } as CSSProperties) : undefined}>
      <span className="kit-readout__label">
        {color && <span className="kit-swatch" aria-hidden="true" />}
        {label}
      </span>
      <span className="kit-readout__value kit-num" aria-hidden="true">
        ({fmt(x, decimals)}, {fmt(y, decimals)})
      </span>
      <span className="visually-hidden">{pair(v, decimals)}</span>
    </div>
  );
}

/** A 2×2 matrix with coloured columns. Numbers count smoothly to new values. */
export function MatrixView({ m, label, decimals = 2, name }: { m: Mat; label?: ReactNode; decimals?: number; name?: string }) {
  const s = useSpringArray(m, { ...springs.number, precision: 0.5 * Math.pow(10, -decimals) });
  const cell = (i: number, color: string) => (
    <span className="la-mat__cell kit-num" style={{ color }}>
      {nice(s[i], decimals)}
    </span>
  );
  return (
    <div className="la-mat-wrap">
      {label && <span className="kit-readout__label">{label}</span>}
      <div className="la-mat" aria-hidden="true">
        {name && <span className="la-mat__name">{name} =</span>}
        <span className="la-mat__body">
          {cell(0, colors.accent)}
          {cell(1, colors.teal)}
          {cell(2, colors.accent)}
          {cell(3, colors.teal)}
        </span>
      </div>
      <span className="visually-hidden">
        Matrix with first column {pair({ x: m[0], y: m[2] }, decimals)} and second column {pair({ x: m[1], y: m[3] }, decimals)}.
      </span>
    </div>
  );
}

/** A row of quiet buttons where the current one is marked (used for presets). */
export function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="la-chips" role="group" aria-label={label}>
      <span className="kit-field-label">{label}</span>
      <div className="la-chips__row">{children}</div>
    </div>
  );
}
