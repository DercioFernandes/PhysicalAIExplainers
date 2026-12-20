/**
 * Shapes you draw inside a <Stage>. All take WORLD coordinates and colour roles from ./colors.
 *
 *   <Point at={{x: 1, y: 2}} />            a dot
 *   <Segment from={a} to={b} dashed />      a straight piece between two points
 *   <Line through={[a, b]} />               an endless line (trimmed to the plot)
 *   <Line point={p} slope={0.5} />          ...or a point and a slope
 *   <Vector to={{x: 3, y: 4}} label="v" />  an arrow that glides (spring on length + angle)
 *   <FunctionPlot f={Math.sin} morphKey={name} />  a curve; morphs when morphKey changes
 *   <Area f={f} a={1} b={3} />              shading under a curve
 *   <Label at={p}>hello</Label>             text with a halo so it reads on top of lines
 */
import { useEffect, useMemo, useReducer, useRef } from 'react';
import type { ReactNode } from 'react';
import { useStage } from './Stage';
import type { StageApi } from './Stage';
import { animateSpring, clamp, lerp, springs, useReducedMotion, useSpringArray } from './motion';
import type { SpringOptions, Vec2 } from './motion';
import { colors } from './colors';

const ORIGIN: Vec2 = { x: 0, y: 0 };
const dashFor = (d: boolean | string | undefined, w: number) => (d === true ? `${w * 2.6} ${w * 2.4}` : d || undefined);

/* ---------------------------------------------------------------- Point */

export interface PointProps {
  at: Vec2;
  color?: string;
  /** Radius in px. Default 5. */
  r?: number;
  /** Ring instead of a filled dot. */
  hollow?: boolean;
}

export function Point({ at, color = colors.ink, r = 5, hollow = false }: PointProps) {
  const { toPx } = useStage();
  const [cx, cy] = toPx(at.x, at.y);
  return (
    <circle
      className="kit-point"
      cx={cx}
      cy={cy}
      r={r}
      fill={hollow ? colors.canvas : color}
      stroke={hollow ? color : colors.canvas}
      strokeWidth={hollow ? 2.25 : 2}
    />
  );
}

/* ---------------------------------------------------------------- Segment / Line */

interface StrokeProps {
  color?: string;
  /** Stroke width in px. */
  width?: number;
  /** true for the standard dash, or your own dasharray string. */
  dashed?: boolean | string;
  opacity?: number;
}

export interface SegmentProps extends StrokeProps {
  from: Vec2;
  to: Vec2;
}

export function Segment({ from, to, color = colors.ink3, width = 2, dashed, opacity }: SegmentProps) {
  const { toPx } = useStage();
  const [x1, y1] = toPx(from.x, from.y);
  const [x2, y2] = toPx(to.x, to.y);
  return (
    <line
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke={color}
      strokeWidth={width}
      strokeDasharray={dashFor(dashed, width)}
      strokeLinecap="round"
      opacity={opacity}
    />
  );
}

export type LineProps = StrokeProps & ({ through: [Vec2, Vec2]; point?: never; slope?: never } | { point: Vec2; slope: number; through?: never });

/** An endless straight line, trimmed to the plot. Vertical lines work with `through`. */
export function Line(props: LineProps) {
  const st = useStage();
  const { color = colors.ink, width = 2, dashed, opacity } = props;
  let a: Vec2;
  let b: Vec2;
  if (props.through) [a, b] = props.through;
  else {
    a = props.point;
    b = { x: props.point.x + 1, y: props.point.y + props.slope };
  }
  let p1: [number, number];
  let p2: [number, number];
  const span = (st.x[1] - st.x[0] + st.y[1] - st.y[0]) * 4; // far enough past every edge
  if (Math.abs(b.x - a.x) < 1e-12) {
    p1 = st.toPx(a.x, st.y[0] - span);
    p2 = st.toPx(a.x, st.y[1] + span);
  } else {
    const m = (b.y - a.y) / (b.x - a.x);
    // Extend just past the visible x range (keeps coordinates small even for steep lines).
    const xa = st.x[0] - 1;
    const xb = st.x[1] + 1;
    p1 = st.toPx(xa, a.y + m * (xa - a.x));
    p2 = st.toPx(xb, a.y + m * (xb - a.x));
  }
  return (
    <line
      clipPath={st.clip}
      x1={p1[0]}
      y1={p1[1]}
      x2={p2[0]}
      y2={p2[1]}
      stroke={color}
      strokeWidth={width}
      strokeDasharray={dashFor(dashed, width)}
      strokeLinecap="round"
      opacity={opacity}
    />
  );
}

/* ---------------------------------------------------------------- Label */

export interface LabelProps {
  at: Vec2;
  children: ReactNode;
  /** Nudge in px: [right, down]. */
  offset?: [number, number];
  color?: string;
  /** Font size in px. Default 15 (16 on phones). */
  size?: number;
  anchor?: 'start' | 'middle' | 'end';
  /** Use the mono font (for numbers). */
  mono?: boolean;
  weight?: number;
}

export function Label({ at, children, offset = [0, 0], color = colors.ink, size, anchor = 'middle', mono = false, weight = 600 }: LabelProps) {
  const st = useStage();
  const [x, y] = st.toPx(at.x, at.y);
  return (
    <text
      className={`kit-label${mono ? ' kit-label--mono' : ''}`}
      x={x + offset[0]}
      y={y + offset[1]}
      fill={color}
      fontSize={size ?? (st.compact ? 16 : 15)}
      fontWeight={weight}
      textAnchor={anchor}
      dominantBaseline="middle"
    >
      {children}
    </text>
  );
}

/* ---------------------------------------------------------------- Vector */

export interface VectorProps {
  from?: Vec2;
  to: Vec2;
  color?: string;
  /** Shaft width in px. Default 3. */
  width?: number;
  label?: ReactNode;
  /** Label nudge in px from the default spot just past the tip. */
  labelOffset?: [number, number];
  /**
   * Glide to new positions with a spring on length and angle (so it ROTATES, not shortcuts
   * through the middle). Set false when `to` is already smooth (e.g. it follows a Handle's `shown`).
   */
  animate?: boolean;
  spring?: SpringOptions;
}

const wrapPi = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

export function Vector({ from = ORIGIN, to, color = colors.accent, width = 3, label, labelOffset = [0, 0], animate = true, spring = springs.gentle }: VectorProps) {
  const st = useStage();
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  // Unwrap the target angle so it always turns the short way round.
  const angRef = useRef<number | null>(null);
  let ang = angRef.current ?? Math.atan2(dy, dx);
  if (len > 1e-9) ang = ang + wrapPi(Math.atan2(dy, dx) - ang);
  angRef.current = ang;

  const [l, th, fx, fy] = useSpringArray([len, ang, from.x, from.y], { ...spring, immediate: !animate });
  const [x0, y0] = st.toPx(fx, fy);
  const [x1, y1] = st.toPx(fx + l * Math.cos(th), fy + l * Math.sin(th));
  const pxLen = Math.hypot(x1 - x0, y1 - y0);
  if (pxLen < 0.5) return <circle cx={x0} cy={y0} r={width} fill={color} />;
  const ux = (x1 - x0) / pxLen;
  const uy = (y1 - y0) / pxLen;
  const head = Math.min(width * 4.6, pxLen * 0.6);
  const half = head * 0.56;
  const bx = x1 - ux * head;
  const by = y1 - uy * head;
  const lx = x1 + ux * 16 + labelOffset[0];
  const ly = y1 + uy * 16 + labelOffset[1];
  return (
    <g className="kit-vector">
      <line x1={x0} y1={y0} x2={bx + ux * 1.5} y2={by + uy * 1.5} stroke={color} strokeWidth={width} strokeLinecap="round" />
      <path
        d={`M${x1},${y1} L${bx - uy * half},${by + ux * half} L${bx + uy * half},${by - ux * half} Z`}
        fill={color}
        stroke={color}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      {label != null && (
        <text
          className="kit-label"
          x={lx}
          y={ly}
          fill={color}
          fontSize={st.compact ? 16 : 15}
          fontWeight={650}
          textAnchor={ux > 0.35 ? 'start' : ux < -0.35 ? 'end' : 'middle'}
          dominantBaseline="middle"
        >
          {label}
        </text>
      )}
    </g>
  );
}

/* ---------------------------------------------------------------- FunctionPlot */

/** Turn samples into an SVG path, lifting the pen at gaps (NaN/∞) and at jumps (tan x, 1/x). */
function samplesToPath(xs: number[], ys: number[], st: StageApi): string {
  const { h, top, bottom } = st.plot;
  let d = '';
  let pen = false;
  let prev = 0;
  for (let i = 0; i < xs.length; i++) {
    const y = ys[i];
    if (!Number.isFinite(y)) {
      pen = false;
      continue;
    }
    const px = st.sx(xs[i]);
    const py = st.sy(y);
    if (pen && Math.abs(py - prev) > h * 1.2) pen = false; // a jump taller than the plot: a discontinuity
    prev = py;
    d += `${pen ? 'L' : 'M'}${px.toFixed(1)},${clamp(py, top - h, bottom + h).toFixed(1)}`;
    pen = true;
  }
  return d;
}

function useSamples(domain: [number, number] | undefined, samples: number | undefined) {
  const st = useStage();
  const [a, b] = domain ?? st.x;
  const n = samples ?? Math.round(clamp(st.plot.w / 2.5, 60, 360));
  return useMemo(() => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n), [a, b, n]);
}

export interface FunctionPlotProps extends StrokeProps {
  f: (x: number) => number;
  /** Only plot this x range. Default: the whole stage. */
  domain?: [number, number];
  /** Number of samples. Default: one per ~2.5px. */
  samples?: number;
  /** When this changes, the curve morphs smoothly from its old shape into the new `f`. */
  morphKey?: string | number;
  spring?: SpringOptions;
}

export function FunctionPlot({ f, domain, samples, morphKey, spring = springs.morph, color = colors.ink, width = 2.75, dashed, opacity }: FunctionPlotProps) {
  const st = useStage();
  const xs = useSamples(domain, samples);
  const reduced = useReducedMotion();
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const m = useRef({ key: morphKey, from: null as number[] | null, t: 1, shown: [] as number[], gen: 0, cancel: null as null | (() => void) });
  const s = m.current;

  // Detect a new shape during render, so the very first frame already starts from the old one.
  if (morphKey !== s.key) {
    s.key = morphKey;
    if (!reduced && s.shown.length === xs.length) {
      s.from = s.shown;
      s.t = 0;
      s.gen++;
    }
  }
  const target = xs.map(f);
  const ys =
    s.from && s.t < 1 && s.from.length === xs.length
      ? target.map((y, i) => (Number.isFinite(y) && Number.isFinite(s.from![i]) ? lerp(s.from![i], y, s.t) : y))
      : target;
  s.shown = ys;

  useEffect(() => {
    if (s.t >= 1) return;
    s.cancel?.();
    s.cancel = animateSpring(
      0,
      1,
      spring,
      (v) => {
        s.t = clamp(v, 0, 1);
        bump();
      },
      () => {
        s.from = null;
        s.t = 1;
        bump();
      },
    );
    return () => s.cancel?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.gen]);

  return (
    <path
      className="kit-curve"
      clipPath={st.clip}
      d={samplesToPath(xs, ys, st)}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeDasharray={dashFor(dashed, width)}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={opacity}
    />
  );
}

/* ---------------------------------------------------------------- Area */

export interface AreaProps {
  f: (x: number) => number;
  /** From x = a to x = b (either order). */
  a: number;
  b: number;
  color?: string;
  /** Fill strength 0..1. Default 0.22. */
  opacity?: number;
  /** Lower edge: a number (default 0) or a second function (area between curves). */
  base?: number | ((x: number) => number);
  samples?: number;
}

export function Area({ f, a, b, color = colors.accent, opacity = 0.22, base = 0, samples = 120 }: AreaProps) {
  const st = useStage();
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi - lo < 1e-9) return null;
  const g = typeof base === 'number' ? () => base : base;
  const band = (py: number) => clamp(py, st.plot.top - st.plot.h, st.plot.bottom + st.plot.h);
  let top = '';
  let bottom = '';
  for (let i = 0; i <= samples; i++) {
    const x = lo + ((hi - lo) * i) / samples;
    const xb = hi - ((hi - lo) * i) / samples;
    const yt = f(x);
    const yb = g(xb);
    top += `${i === 0 ? 'M' : 'L'}${st.sx(x).toFixed(1)},${band(st.sy(Number.isFinite(yt) ? yt : 0)).toFixed(1)}`;
    bottom += `L${st.sx(xb).toFixed(1)},${band(st.sy(Number.isFinite(yb) ? yb : 0)).toFixed(1)}`;
  }
  return <path className="kit-area" clipPath={st.clip} d={`${top}${bottom}Z`} fill={color} fillOpacity={opacity} />;
}
