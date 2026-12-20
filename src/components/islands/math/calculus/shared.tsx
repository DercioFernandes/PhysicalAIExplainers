/**
 * Shared bits for the calculus playgrounds: the robot cart's trip, a little cart drawing,
 * a play/pause clock and a couple of number helpers.
 *
 * The cart's trip (used across the lesson, so the numbers in the text line up):
 *   it drives 8 m in 8 s, starting and ending at rest.
 *   distance  d(t) = 8 · (3u² − 2u³), u = t / 8      (metres)
 *   speed     v(t) = 6 · u · (1 − u)                  (metres per second, top speed 1.5 at t = 4)
 * v is exactly the slope of d, so every playground agrees with every other.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Label, clamp, colors, useReducedMotion, useStage } from '../../kit';

export const TRIP = 8;

/** Odometer: metres driven after t seconds. */
export function dist(t: number): number {
  const u = clamp(t / TRIP, 0, 1);
  return 8 * (3 * u * u - 2 * u * u * u);
}

/** Speedometer: metres per second at time t. */
export function speed(t: number): number {
  if (t <= 0 || t >= TRIP) return 0;
  const u = t / TRIP;
  return 6 * u * (1 - u);
}

/** Simpson's rule: add up thin slices of f from a to b. */
export function integrate(f: (x: number) => number, a: number, b: number, n = 240): number {
  if (Math.abs(b - a) < 1e-12) return 0;
  const m = n % 2 ? n + 1 : n;
  const h = (b - a) / m;
  let s = f(a) + f(b);
  for (let i = 1; i < m; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
  return (s * h) / 3;
}

/** Tidy a time for a sentence: "2 s", "2.5 s", "2.35 s". */
export function secs(t: number): string {
  const r = Math.round(t * 100) / 100;
  return `${Number.isInteger(r) ? r.toFixed(0) : Number.isInteger(r * 10) ? r.toFixed(1) : r.toFixed(2)}`;
}

/**
 * A small robot cart drawn at world position (x, y): y is the road surface.
 * The wheels turn by exactly the distance driven, so it never looks like it is sliding.
 */
export function Cart({ x, y = 0, color = colors.accent, size = 1 }: { x: number; y?: number; color?: string; size?: number }) {
  const st = useStage();
  const [cx, cy] = st.toPx(x, y);
  const s = size * (st.compact ? 0.85 : 1);
  const w = 46 * s;
  const h = 18 * s;
  const r = 7 * s;
  const turn = ((x * st.unit.x) / r) * (180 / Math.PI);
  const wheel = (wx: number) => (
    <g transform={`translate(${wx} ${-r}) rotate(${turn.toFixed(1)})`}>
      <circle r={r} fill={colors.ink} />
      <line x1={-r * 0.65} x2={r * 0.65} y1={0} y2={0} stroke={colors.canvas} strokeWidth={1.6} strokeLinecap="round" />
      <line y1={-r * 0.65} y2={r * 0.65} x1={0} x2={0} stroke={colors.canvas} strokeWidth={1.6} strokeLinecap="round" />
    </g>
  );
  return (
    <g transform={`translate(${cx.toFixed(2)} ${cy.toFixed(2)})`} aria-hidden="true">
      <rect x={-w / 2} y={-r * 1.6 - h} width={w} height={h} rx={6 * s} fill={color} />
      {/* a sensor "eye" on the front, so you can tell which way it faces */}
      <circle cx={w / 2 - 8 * s} cy={-r * 1.6 - h / 2} r={3 * s} fill={colors.canvas} />
      <rect x={-w / 2 + 6 * s} y={-r * 1.6 - h - 7 * s} width={12 * s} height={7 * s} rx={2 * s} fill={color} opacity={0.7} />
      {wheel(-w / 2 + r + 2 * s)}
      {wheel(w / 2 - r - 2 * s)}
    </g>
  );
}

/** True on phone-width screens (used to pick a taller window for a few playgrounds). */
const NARROW = '(max-width: 560px)';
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

/** Metre marks under a track drawn at height y (whole metres, thinned out when the track is long). */
export function TrackMarks({ upTo, y = 0.06 }: { upTo: number; y?: number }) {
  const st = useStage();
  const every = upTo > 12 ? 2 : 1;
  const marks = [];
  for (let m = 0; m <= upTo + 1e-9; m += every) marks.push(m);
  return (
    <>
      {marks.map((m) => (
        <Label key={m} at={{ x: m, y }} offset={[0, 20]} mono size={st.compact ? 12 : 13} color={colors.ink3} weight={500}>
          {m === 0 ? '0 m' : m}
        </Label>
      ))}
    </>
  );
}

/**
 * A play/pause clock that pushes `t` forward in real time (× rate) until `max`.
 * With reduced motion, "play" jumps straight to the end.
 */
export function usePlayClock(t: number, setT: (t: number) => void, max: number, rate = 1) {
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  const tRef = useRef(t);
  tRef.current = t;
  const setRef = useRef(setT);
  setRef.current = setT;

  useEffect(() => {
    if (!playing) return;
    if (reduced) {
      setRef.current(max);
      setPlaying(false);
      return;
    }
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const next = Math.min(max, tRef.current + dt * rate);
      tRef.current = next;
      setRef.current(next);
      if (next >= max) {
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, reduced, max, rate]);

  const toggle = () => {
    if (!playing && tRef.current >= max - 1e-6) {
      tRef.current = 0;
      setRef.current(0);
    }
    setPlaying((p) => !p);
  };
  return { playing, toggle, stop: () => setPlaying(false) };
}

/** Small inline icons for play / pause buttons. */
export const PlayIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
    <path d="M4 2.5v11l9-5.5z" fill="currentColor" />
  </svg>
);
export const PauseIcon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
    <rect x="3.5" y="2.5" width="3" height="11" rx="1" fill="currentColor" />
    <rect x="9.5" y="2.5" width="3" height="11" rx="1" fill="currentColor" />
  </svg>
);
