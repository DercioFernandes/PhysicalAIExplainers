/**
 * Motion core for the widget kit: real spring physics, driven by requestAnimationFrame.
 *
 * Why springs and not tweens: a spring has velocity, so when its target moves mid-flight
 * (a finger dragging, a key held down) it bends smoothly toward the new target instead of
 * restarting. That is what makes the widgets feel fluid.
 *
 * Every loop stops itself when the value is at rest, so idle pages burn no CPU.
 * With `prefers-reduced-motion: reduce`, every spring jumps straight to its target.
 */
import { useEffect, useReducer, useRef, useSyncExternalStore } from 'react';

export interface SpringOptions {
  /** Pull toward the target. Higher = faster. */
  stiffness?: number;
  /** Friction. 2·√(stiffness·mass) is "critical": no overshoot. A bit less = a soft bounce. */
  damping?: number;
  mass?: number;
  /** Distance from the target that counts as "arrived" (in the value's own units). */
  precision?: number;
  /** Skip the animation and follow the target exactly (e.g. while a slider is being dragged). */
  immediate?: boolean;
}

/** Ready-made feels. ζ = damping ratio (1 = no overshoot, < 1 = a small bounce). */
export const springs = {
  /** Soft and friendly, a hint of bounce (ζ ≈ 0.82). Default for things that move on their own. */
  gentle: { stiffness: 120, damping: 18 },
  /** Quick settle, tiny bounce (ζ ≈ 0.85). Good for toggles and keyboard steps. */
  snappy: { stiffness: 380, damping: 33 },
  /** Tight follow for a dragged point: about 2 frames behind the finger, no wobble (ζ ≈ 0.95). */
  follow: { stiffness: 900, damping: 57 },
  /** Numbers counting up: no overshoot, so a value never shows something it isn't (ζ ≈ 1). */
  number: { stiffness: 220, damping: 30 },
  /** Shape morphs between two functions (ζ ≈ 1). */
  morph: { stiffness: 140, damping: 24 },
  /** A slow, calm glide over ~2.5 s, for "watch this happen" buttons (ζ ≈ 1). */
  slow: { stiffness: 14, damping: 7.6 },
} satisfies Record<string, SpringOptions>;

const DEFAULTS = { stiffness: 170, damping: 26, mass: 1, precision: 1e-3 };
/** Fixed physics sub-step. Small steps keep stiff springs stable on 30 Hz or 144 Hz screens alike. */
const SUBSTEP = 1 / 240;

/* ---------------------------------------------------------------- reduced motion */

const RM_QUERY = '(prefers-reduced-motion: reduce)';
function subscribeRM(cb: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mq = window.matchMedia(RM_QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}
const getRM = () => typeof window !== 'undefined' && !!window.matchMedia?.(RM_QUERY).matches;

/** True when the reader asked the OS for less motion. Live: updates if they change the setting. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeRM, getRM, () => false);
}

/* ---------------------------------------------------------------- physics step */

/** Advance positions/velocities toward targets by dt seconds (semi-implicit Euler, fixed sub-steps). */
function integrate(pos: number[], vel: number[], target: readonly number[], dt: number, o: Required<Omit<SpringOptions, 'immediate'>>) {
  const steps = Math.max(1, Math.ceil(dt / SUBSTEP));
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    for (let i = 0; i < pos.length; i++) {
      const a = (-o.stiffness * (pos[i] - target[i]) - o.damping * vel[i]) / o.mass;
      vel[i] += a * h;
      pos[i] += vel[i] * h;
    }
  }
}

function atRest(pos: number[], vel: number[], target: readonly number[], precision: number) {
  for (let i = 0; i < pos.length; i++) {
    if (Math.abs(pos[i] - target[i]) > precision || Math.abs(vel[i]) > precision * 10) return false;
  }
  return true;
}

const resolve = (o: SpringOptions = {}) => ({
  stiffness: o.stiffness ?? DEFAULTS.stiffness,
  damping: o.damping ?? DEFAULTS.damping,
  mass: o.mass ?? DEFAULTS.mass,
  precision: o.precision ?? DEFAULTS.precision,
});

/* ---------------------------------------------------------------- hooks */

/**
 * Spring any fixed-length list of numbers toward `target`. The building block for the hooks below.
 * Returns the current (animated) values. The component re-renders once per frame while moving.
 */
export function useSpringArray(target: readonly number[], options: SpringOptions = {}): number[] {
  const reduced = useReducedMotion();
  const immediate = reduced || !!options.immediate;
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const opts = useRef(options);
  opts.current = options;

  const st = useRef<{ pos: number[]; vel: number[]; target: number[]; raf: number; last: number } | null>(null);
  if (!st.current || st.current.pos.length !== target.length) {
    st.current = { pos: [...target], vel: target.map(() => 0), target: [...target], raf: 0, last: 0 };
  }
  const s = st.current;
  s.target = [...target];
  if (immediate) {
    s.pos = [...target];
    s.vel.fill(0);
  }

  const key = target.join('|');
  useEffect(() => {
    if (immediate) {
      if (s.raf) cancelAnimationFrame(s.raf);
      s.raf = 0;
      return;
    }
    const o = resolve(opts.current);
    if (s.raf) return;
    if (atRest(s.pos, s.vel, s.target, o.precision)) {
      // A change smaller than `precision` would never start the loop and leave a stale value
      // on screen (e.g. a readout one digit behind). Snap to the exact target instead.
      if (s.pos.some((p, i) => p !== s.target[i])) {
        s.pos = [...s.target];
        s.vel.fill(0);
        bump();
      }
      return;
    }
    s.last = performance.now();
    const tick = (now: number) => {
      const o2 = resolve(opts.current);
      const dt = Math.min((now - s.last) / 1000, 1 / 20); // clamp: a background tab must not explode the sim
      s.last = now;
      integrate(s.pos, s.vel, s.target, dt, o2);
      if (atRest(s.pos, s.vel, s.target, o2.precision)) {
        s.pos = [...s.target];
        s.vel.fill(0);
        s.raf = 0;
      } else {
        s.raf = requestAnimationFrame(tick);
      }
      bump();
    };
    s.raf = requestAnimationFrame(tick);
    // The loop reads s.target on every frame, so it is not restarted when the target changes.
  }, [key, immediate, s]);

  useEffect(
    () => () => {
      if (st.current?.raf) cancelAnimationFrame(st.current.raf);
      if (st.current) st.current.raf = 0;
    },
    [],
  );

  return immediate ? [...target] : [...s.pos];
}

/** Spring a single number. `const shown = useSpring(value)` and draw with `shown`. */
export function useSpring(target: number, options?: SpringOptions): number {
  return useSpringArray([target], options)[0];
}

export interface Vec2 {
  x: number;
  y: number;
}

/** Spring a point. `const shown = useSpring2D(p, springs.follow)`. */
export function useSpring2D(target: Vec2, options?: SpringOptions): Vec2 {
  const [x, y] = useSpringArray([target.x, target.y], options);
  return { x, y };
}

/* ---------------------------------------------------------------- imperative + morph */

/**
 * Run a one-off spring from `from` to `to` outside React state. Calls onUpdate every frame
 * and onDone at rest. Returns a cancel function. Used for morphs; most widgets want the hooks.
 */
export function animateSpring(
  from: number,
  to: number,
  options: SpringOptions,
  onUpdate: (v: number) => void,
  onDone?: () => void,
): () => void {
  const o = resolve(options);
  const pos = [from];
  const vel = [0];
  let last = performance.now();
  let raf = requestAnimationFrame(function tick(now) {
    const dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    integrate(pos, vel, [to], dt, o);
    if (atRest(pos, vel, [to], o.precision)) {
      onUpdate(to);
      onDone?.();
      raf = 0;
      return;
    }
    onUpdate(pos[0]);
    raf = requestAnimationFrame(tick);
  });
  return () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };
}

/**
 * Smoothly morph between successive values of anything (a function, a matrix, a colour...).
 * Returns { from, to, t }: blend from → to by t (0 → 1). When the value changes mid-morph and a
 * `mix` is given, the half-blended state becomes the new start, so there is never a jump.
 *
 *   const m = useMorph(fn, { mix: (a, b, t) => ({ f: x => lerp(a.f(x), b.f(x), t) }) });
 *   const f = (x) => lerp(m.from.f(x), m.to.f(x), m.t);
 */
export function useMorph<T>(value: T, opts: { mix?: (a: T, b: T, t: number) => T; spring?: SpringOptions } = {}) {
  const reduced = useReducedMotion();
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const st = useRef({ from: value, to: value, t: 1, gen: 0, cancel: null as null | (() => void) });
  const s = st.current;
  if (!Object.is(value, s.to)) {
    s.from = s.t < 1 && opts.mix ? opts.mix(s.from, s.to, s.t) : s.to;
    s.to = value;
    s.t = reduced ? 1 : 0;
    s.gen++;
  }
  const spring = opts.spring ?? springs.morph;
  useEffect(() => {
    if (s.t >= 1) return;
    s.cancel?.();
    s.cancel = animateSpring(0, 1, spring, (v) => {
      s.t = Math.min(1, Math.max(0, v));
      bump();
    });
    return () => s.cancel?.();
    // Restart only when a new morph begins.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.gen]);
  return { from: s.from, to: s.to, t: s.t };
}

/* ---------------------------------------------------------------- small math helpers */

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Format a number for display: fixed decimals, a real minus sign (−), and no "−0.00".
 * fmt(3.14159) → "3.14", fmt(-0.001) → "0.00", fmt(-2, 1) → "−2.0".
 */
export function fmt(v: number, decimals = 2): string {
  if (!Number.isFinite(v)) return '—';
  const r = v.toFixed(decimals);
  if (Number(r) === 0) return (0).toFixed(decimals);
  return r.replace('-', '−');
}
