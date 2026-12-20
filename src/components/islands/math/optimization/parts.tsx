/**
 * Small drawing parts shared by the Optimization playgrounds (built on the widget kit).
 *   <Contours>  height rings of a 2-D loss, drawn from world-space segments (lib.contours)
 *   <PathBall>  a path drawn up to a fractional step index, with a ball at its tip (optionally hopping)
 *   useTicker   calls `tick` every `ms` while `active`
 */
import { useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { Readout, colors, useStage } from '../../kit';
import type { ReadoutProps } from '../../kit';
import type { P } from './lib';
import './opt.css';

/* ---------------------------------------------------------------- contour rings */

export function Contours({ segs, color = colors.ink3, opacity = 0.55, width = 1.25 }: { segs: number[][]; color?: string; opacity?: number; width?: number }) {
  const st = useStage();
  const paths = useMemo(
    () =>
      segs.map((s) => {
        let d = '';
        for (let i = 0; i < s.length; i += 4) {
          d += `M${st.sx(s[i]).toFixed(1)},${st.sy(s[i + 1]).toFixed(1)}L${st.sx(s[i + 2]).toFixed(1)},${st.sy(s[i + 3]).toFixed(1)}`;
        }
        return d;
      }),
    [segs, st],
  );
  return (
    <g clipPath={st.clip} aria-hidden="true">
      {paths.map((d, i) => (
        // Inner rings (low loss) a little stronger, so the eye finds the bottom.
        <path key={i} d={d} fill="none" stroke={color} strokeWidth={width} strokeOpacity={opacity * (1 - (0.55 * i) / Math.max(1, paths.length))} strokeLinecap="round" />
      ))}
    </g>
  );
}

/** Trim whatever is inside to the plot rectangle (kit Segments are not clipped on their own). */
export function Clip({ children }: { children: ReactNode }) {
  const st = useStage();
  return <g clipPath={st.clip}>{children}</g>;
}

/* ---------------------------------------------------------------- a path that grows, with a ball */

type Px = [number, number];

/** Point on a quadratic Bézier, and the control-point of its first part (for drawing a partial hop). */
function bez(a: Px, c: Px, b: Px, t: number) {
  const ac: Px = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
  const cb: Px = [c[0] + (b[0] - c[0]) * t, c[1] + (b[1] - c[1]) * t];
  const p: Px = [ac[0] + (cb[0] - ac[0]) * t, ac[1] + (cb[1] - ac[1]) * t];
  return { p, ac };
}

export interface PathBallProps {
  pts: P[];
  /** Fractional step index (a spring of the real step count). 2.5 = halfway from step 2 to 3. */
  s: number;
  /** Jumps arc through the air (for 1-D steps on a curve). */
  hop?: boolean;
  color?: string;
  trailColor?: string;
  /** Little dots where each step landed. */
  dots?: boolean;
  /** Hide the ball while it sits on the start (when a Handle is drawn there). */
  hideAtStart?: boolean;
  r?: number;
}

export function PathBall({ pts, s, hop = false, color = colors.accent, trailColor, dots = true, hideAtStart = false, r = 8 }: PathBallProps) {
  const st = useStage();
  if (!pts.length) return null;
  const n = pts.length - 1;
  const sc = Math.max(0, Math.min(n, s));
  const i = Math.min(n - 1, Math.floor(sc));
  const t = n === 0 ? 0 : sc - Math.max(0, i);
  const px = pts.map((p) => st.toPx(p.x, p.y) as Px);
  const ctrl = (a: Px, b: Px): Px => {
    const h = hop ? Math.min(90, 0.42 * Math.abs(b[0] - a[0]) + 0.1 * Math.abs(b[1] - a[1])) : 0;
    return [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - h];
  };
  let d = `M${px[0][0].toFixed(1)},${px[0][1].toFixed(1)}`;
  for (let k = 0; k < Math.max(0, i); k++) {
    const c = ctrl(px[k], px[k + 1]);
    d += hop ? `Q${c[0].toFixed(1)},${c[1].toFixed(1)} ${px[k + 1][0].toFixed(1)},${px[k + 1][1].toFixed(1)}` : `L${px[k + 1][0].toFixed(1)},${px[k + 1][1].toFixed(1)}`;
  }
  let ball: Px = px[0];
  if (n > 0) {
    const a = px[i];
    const b = px[i + 1];
    const c = ctrl(a, b);
    const { p, ac } = bez(a, c, b, t);
    ball = hop ? p : [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    if (t > 0.001) d += hop ? `Q${ac[0].toFixed(1)},${ac[1].toFixed(1)} ${p[0].toFixed(1)},${p[1].toFixed(1)}` : `L${ball[0].toFixed(1)},${ball[1].toFixed(1)}`;
  }
  const landed = Math.floor(sc + 1e-6);
  const showBall = !(hideAtStart && sc < 0.04);
  return (
    <g aria-hidden="true">
      <g clipPath={st.clip}>
        <path d={d} fill="none" stroke={trailColor ?? color} strokeWidth={2} strokeOpacity={0.55} strokeDasharray={hop ? '2 5' : undefined} strokeLinecap="round" strokeLinejoin="round" />
        {dots &&
          px.slice(0, landed + 1).map((q, k) => <circle key={k} cx={q[0]} cy={q[1]} r={3} fill={trailColor ?? color} fillOpacity={0.6} />)}
      </g>
      {showBall && (
        <g transform={`translate(${ball[0].toFixed(2)} ${ball[1].toFixed(2)})`}>
          <circle r={r + 6} fill={color} fillOpacity={0.16} />
          <circle r={r} fill={color} stroke={colors.canvas} strokeWidth={2} />
        </g>
      )}
    </g>
  );
}

/* ---------------------------------------------------------------- timers */

/** Calls `tick` every `ms` while `active`. `tick` may change between renders. */
export function useTicker(active: boolean, ms: number, tick: () => void) {
  const cb = useRef(tick);
  cb.current = tick;
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => cb.current(), ms);
    return () => clearInterval(id);
  }, [active, ms]);
}

/** Calls `frame(dtSeconds)` on every animation frame while `active`. */
export function useFrameLoop(active: boolean, frame: (dt: number) => void) {
  const cb = useRef(frame);
  cb.current = frame;
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      cb.current(dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active]);
}

/** Pause a running loop while the figure is off screen (no wasted CPU, no surprise when you scroll back). */
export function useOnScreen<T extends Element>() {
  const ref = useRef<T>(null);
  const vis = useRef(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => (vis.current = e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { ref, visible: vis };
}

/** A play / pause glyph for Run buttons. */
export const PlayIcon = ({ playing }: { playing: boolean }) =>
  playing ? (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <rect x="3.5" y="3" width="3" height="10" rx="1" />
      <rect x="9.5" y="3" width="3" height="10" rx="1" />
    </svg>
  ) : (
    <svg viewBox="0 0 16 16" fill="currentColor">
      <path d="M4.5 2.8v10.4a.6.6 0 0 0 .9.5l8.3-5.2a.6.6 0 0 0 0-1L5.4 2.3a.6.6 0 0 0-.9.5z" />
    </svg>
  );

/** Numbers like 1.464 → "1.46", but keep tiny or huge numbers readable. */
export function nice(v: number, d = 2) {
  if (!Number.isFinite(v)) return '∞';
  const a = Math.abs(v);
  const s = a >= 1000 ? v.toExponential(1) : v.toFixed(d);
  return Number(s) === 0 ? (0).toFixed(d) : s.replace('-', '−');
}

/**
 * A kit Readout fed the value already rounded to the digits it shows (so the counting animation
 * always lands on exactly the digits the sentence shows).
 */
export function Num({ live = false, ...props }: ReadoutProps & { live?: boolean }) {
  const d = props.decimals ?? 2;
  const v = props.value;
  // `live`: a simulation is running, so show the exact value every frame (no counting), keeping the
  // readout in step with the explain sentence.
  return <Readout {...props} spring={live ? LIVE : props.spring} value={v === null || !Number.isFinite(v) ? v : Number(v.toFixed(d))} />;
}
const LIVE = { immediate: true };
