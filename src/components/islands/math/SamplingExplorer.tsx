import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';

/**
 * SamplingExplorer: draw samples from a Gaussian or a two-mode mixture and watch the
 * histogram converge to the density. In mixture mode the sample mean lands between
 * the modes, which is the "averaging demonstrations" failure.
 *
 * Samples are stored as raw randomness (a standard-normal z and a uniform u per sample),
 * so moving a slider re-maps every existing sample to the new distribution instead of
 * throwing them away. Seeded PRNG (mulberry32) + Box-Muller, so runs are reproducible.
 * Colors come from CSS custom properties, so it follows light/dark mode.
 * Use as: <SamplingExplorer client:visible />
 */

type Mode = 'gauss' | 'mixture';

const W_WIDE = 640;
const W_NARROW = 400;
const H = 300;
const PAD_X = 18;
const TOP = 46;
const BOTTOM = 34;
const X_MIN = -5;
const X_MAX = 5;
const BINS = 50;
const BIN_W = (X_MAX - X_MIN) / BINS;
const MAX_SAMPLES = 20000;
const FALL_MS = 520;
const MAX_FALLING = 40;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One standard-normal draw via Box-Muller. */
function gaussian(rand: () => number) {
  let u1 = rand();
  while (u1 <= 1e-12) u1 = rand();
  const u2 = rand();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

const normPdf = (x: number, mu: number, s: number) =>
  Math.exp(-0.5 * ((x - mu) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));

const BASE_Y = H - BOTTOM;

interface Falling {
  idx: number;
  t0: number;
}

export default function SamplingExplorer() {
  const uid = useId();
  const [mode, setMode] = useState<Mode>('gauss');
  // Single Gaussian parameters.
  const [mu, setMu] = useState(0);
  const [sigma, setSigma] = useState(1);
  // Mixture parameters: modes at -d and +d, each with spread s; w = share of the left mode.
  const [d, setD] = useState(2);
  const [mixS, setMixS] = useState(0.5);
  const [w, setW] = useState(0.5);

  // Raw randomness for every sample drawn so far.
  const [zs, setZs] = useState<number[]>([]);
  const [us, setUs] = useState<number[]>([]);
  const rngRef = useRef<() => number>(mulberry32(42));

  const [falling, setFalling] = useState<Falling[]>([]);
  const [now, setNow] = useState(0);
  const reducedRef = useRef(true);
  // Narrow containers get a narrower viewBox, so labels stay legible on phones.
  const rootRef = useRef<HTMLDivElement>(null);
  const [W, setWidth] = useState(W_WIDE);
  const sx = (x: number) => PAD_X + ((x - X_MIN) / (X_MAX - X_MIN)) * (W - 2 * PAD_X);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const cw = entries[0].contentRect.width;
      setWidth(cw < 520 ? W_NARROW : W_WIDE);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedRef.current = mq.matches;
    const on = (e: MediaQueryListEvent) => (reducedRef.current = e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // Animation loop for falling dots (only runs while some are in flight).
  useEffect(() => {
    if (falling.length === 0) return;
    let raf = 0;
    const step = (t: number) => {
      setNow(t);
      setFalling((f) => {
        const alive = f.filter((p) => t - p.t0 < FALL_MS);
        return alive.length === f.length ? f : alive;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [falling.length > 0]);

  const toX = (z: number, u: number) =>
    mode === 'gauss' ? mu + sigma * z : (u < w ? -d : d) + mixS * z;

  const pdf = (x: number) =>
    mode === 'gauss' ? normPdf(x, mu, sigma) : w * normPdf(x, -d, mixS) + (1 - w) * normPdf(x, d, mixS);

  const trueMean = mode === 'gauss' ? mu : w * -d + (1 - w) * d;
  const trueStd =
    mode === 'gauss' ? sigma : Math.sqrt(mixS * mixS + d * d - trueMean * trueMean);

  const xs = useMemo(() => zs.map((z, i) => toX(z, us[i])), [zs, us, mode, mu, sigma, d, mixS, w]);
  const n = xs.length;

  const stats = useMemo(() => {
    if (n === 0) return null;
    let sum = 0;
    for (const x of xs) sum += x;
    const mean = sum / n;
    let ss = 0;
    for (const x of xs) ss += (x - mean) ** 2;
    return { mean, std: Math.sqrt(ss / n) };
  }, [xs, n]);

  const counts = useMemo(() => {
    const c = new Array<number>(BINS).fill(0);
    for (const x of xs) {
      const b = Math.floor((x - X_MIN) / BIN_W);
      if (b >= 0 && b < BINS) c[b]++;
    }
    return c;
  }, [xs]);

  // Density curve and y scale.
  const curve = useMemo(() => {
    const pts: [number, number][] = [];
    let peak = 0;
    for (let i = 0; i <= 300; i++) {
      const x = X_MIN + (i / 300) * (X_MAX - X_MIN);
      const y = pdf(x);
      peak = Math.max(peak, y);
      pts.push([x, y]);
    }
    return { pts, peak };
  }, [mode, mu, sigma, d, mixS, w]);

  const histDensity = counts.map((c) => (n ? c / (n * BIN_W) : 0));
  const histMax = Math.max(0, ...histDensity);
  const yMax = Math.max(curve.peak * 1.15, histMax * 1.02);
  const sy = (y: number) => BASE_Y - (y / yMax) * (BASE_Y - TOP);

  const curvePath = curve.pts
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`)
    .join('');

  function draw(k: number) {
    const room = MAX_SAMPLES - zs.length;
    const m = Math.max(0, Math.min(k, room));
    if (m === 0) return;
    const rand = rngRef.current;
    const nz: number[] = [];
    const nu: number[] = [];
    for (let i = 0; i < m; i++) {
      nz.push(gaussian(rand));
      nu.push(rand());
    }
    const start = zs.length;
    setZs((p) => p.concat(nz));
    setUs((p) => p.concat(nu));
    if (!reducedRef.current) {
      const t = performance.now();
      const shown = Math.min(m, MAX_FALLING);
      const stagger = shown > 1 ? 380 / (shown - 1) : 0;
      const items: Falling[] = [];
      for (let j = 0; j < shown; j++) items.push({ idx: start + m - shown + j, t0: t + j * stagger });
      setNow(t);
      setFalling((f) => f.concat(items).slice(-MAX_FALLING));
    }
  }

  function reset() {
    setZs([]);
    setUs([]);
    setFalling([]);
    rngRef.current = mulberry32(42);
  }

  // Marker label placement (keep text inside the plot).
  const anchorFor = (x: number) => (sx(x) < 75 ? 'start' : sx(x) > W - 75 ? 'end' : 'middle');
  const clampX = (x: number) => Math.min(X_MAX, Math.max(X_MIN, x));

  const fmt = (v: number) => (Math.abs(v) < 0.005 ? '0.00' : v.toFixed(2));
  const densityAtMeanPct =
    stats && mode === 'mixture' ? (100 * pdf(stats.mean)) / curve.peak : null;
  const pctText = (v: number) => (v < 1 ? 'under 1%' : `${Math.round(v)}%`);

  const btn: CSSProperties = {
    padding: '0.45em 0.95em',
    borderRadius: 999,
    border: '1px solid var(--accent)',
    background: 'var(--accent)',
    color: 'var(--accent-ink)',
    fontFamily: 'var(--font-sans)',
    fontSize: 'var(--step--1)',
    fontWeight: 500,
    cursor: 'pointer',
    touchAction: 'manipulation',
  };
  const ghost: CSSProperties = { ...btn, background: 'transparent', color: 'var(--accent)' };
  const seg = (active: boolean): CSSProperties => ({
    ...btn,
    background: active ? 'var(--accent)' : 'transparent',
    color: active ? 'var(--accent-ink)' : 'var(--ink-2)',
    borderColor: active ? 'var(--accent)' : 'var(--rule-strong)',
  });

  const sliders =
    mode === 'gauss'
      ? [
          { key: 'mu', label: 'Mean μ', min: -3, max: 3, step: 0.1, value: mu, set: setMu, text: (v: number) => `μ = ${v.toFixed(1)}` },
          { key: 'sigma', label: 'Std. dev. σ', min: 0.3, max: 2, step: 0.05, value: sigma, set: setSigma, text: (v: number) => `σ = ${v.toFixed(2)}` },
        ]
      : [
          { key: 'd', label: 'Modes at ±', min: 0.5, max: 3, step: 0.1, value: d, set: setD, text: (v: number) => `±${v.toFixed(1)}` },
          { key: 's', label: 'Spread σ', min: 0.2, max: 1.5, step: 0.05, value: mixS, set: setMixS, text: (v: number) => `σ = ${v.toFixed(2)}` },
          { key: 'w', label: 'Left share', min: 0.1, max: 0.9, step: 0.05, value: w, set: setW, text: (v: number) => `${Math.round(v * 100)}%` },
        ];

  const ticks = W === W_WIDE ? [-4, -3, -2, -1, 0, 1, 2, 3, 4] : [-4, -2, 0, 2, 4];
  const ariaLabel =
    mode === 'gauss'
      ? `Histogram of ${n} samples from a Gaussian with mean ${mu.toFixed(1)} and standard deviation ${sigma.toFixed(2)}, with the true density curve overlaid.`
      : `Histogram of ${n} samples from a two-mode mixture with modes at minus and plus ${d.toFixed(1)}, with the true density curve overlaid.`;

  return (
    <div ref={rootRef} style={{ display: 'grid', alignContent: 'center', gap: '0.8rem', padding: '1rem 1.1rem 1.1rem', fontFamily: 'var(--font-sans)' }}>
      <div role="group" aria-label="Distribution" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <button type="button" aria-pressed={mode === 'gauss'} onClick={() => setMode('gauss')} style={seg(mode === 'gauss')}>
          One Gaussian
        </button>
        <button type="button" aria-pressed={mode === 'mixture'} onClick={() => setMode('mixture')} style={seg(mode === 'mixture')}>
          Two modes (demos go left or right)
        </button>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {/* histogram bars */}
        <g fill="var(--accent)" opacity={0.28}>
          {histDensity.map((hd, i) =>
            hd > 0 ? (
              <rect
                key={i}
                x={sx(X_MIN + i * BIN_W) + 0.5}
                width={sx(X_MIN + BIN_W) - sx(X_MIN) - 1}
                y={sy(hd)}
                height={BASE_Y - sy(hd)}
              />
            ) : null,
          )}
        </g>
        {/* axis */}
        <line x1={PAD_X} x2={W - PAD_X} y1={BASE_Y} y2={BASE_Y} stroke="var(--rule-strong)" />
        {ticks.map((t) => (
          <g key={t}>
            <line x1={sx(t)} x2={sx(t)} y1={BASE_Y} y2={BASE_Y + 5} stroke="var(--ink-3)" />
            <text x={sx(t)} y={BASE_Y + 21} textAnchor="middle" fontSize={14} fill="var(--ink-3)" fontFamily="var(--font-mono)">
              {t}
            </text>
          </g>
        ))}
        {/* true density */}
        <path d={curvePath} fill="none" stroke="var(--teal)" strokeWidth={2.25} strokeLinejoin="round" />
        {/* mode markers */}
        {mode === 'mixture' &&
          [-d, d].map((m) => (
            <path key={m} d={`M${sx(m)},${BASE_Y - 1} l-6,10 h12 z`} fill="var(--teal)" aria-hidden="true" />
          ))}
        {/* true mean */}
        <line x1={sx(clampX(trueMean))} x2={sx(clampX(trueMean))} y1={TOP - 14} y2={BASE_Y} stroke="var(--ink-3)" strokeWidth={1.5} strokeDasharray="4 4" />
        <text x={sx(clampX(trueMean))} y={TOP - 20} textAnchor={anchorFor(trueMean)} fontSize={14} fill="var(--ink-3)">
          true mean {fmt(trueMean)}
        </text>
        {/* sample mean */}
        {stats && (
          <g>
            <line x1={sx(clampX(stats.mean))} x2={sx(clampX(stats.mean))} y1={TOP + 4} y2={BASE_Y} stroke="var(--accent)" strokeWidth={2.5} />
            <circle cx={sx(clampX(stats.mean))} cy={BASE_Y} r={5} fill="var(--accent)" />
            <text x={sx(clampX(stats.mean))} y={TOP} textAnchor={anchorFor(stats.mean)} fontSize={14} fontWeight={600} fill="var(--accent)">
              sample mean {fmt(stats.mean)}
            </text>
          </g>
        )}
        {/* falling samples (decoration; skipped with reduced motion) */}
        {falling.map((f) => {
          const p = (now - f.t0) / FALL_MS;
          if (p < 0 || p >= 1 || f.idx >= n) return null;
          const x = xs[f.idx];
          if (x < X_MIN || x > X_MAX) return null;
          const eased = p * p;
          return <circle key={`${f.idx}-${f.t0}`} cx={sx(x)} cy={TOP + eased * (BASE_Y - TOP - 4)} r={4} fill="var(--accent)" opacity={1 - 0.6 * p} />;
        })}
        {n === 0 && (
          <text x={W / 2} y={(TOP + BASE_Y) / 2 + 30} textAnchor="middle" fontSize={15} fill="var(--ink-3)">
            No samples yet. Press a Draw button.
          </text>
        )}
      </svg>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(13rem, 1fr))', gap: '0.55rem 1.25rem', fontSize: 'var(--step--1)' }}>
        {sliders.map((s) => {
          const id = `${uid}-${s.key}`;
          return (
            <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <label htmlFor={id} style={{ color: 'var(--ink-2)', whiteSpace: 'nowrap' }}>
                {s.label}
              </label>
              <input
                id={id}
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={s.value}
                onChange={(e) => s.set(Number(e.currentTarget.value))}
                aria-valuetext={s.text(s.value)}
                style={{ flex: '1 1 5rem', minWidth: 0, accentColor: 'var(--accent)' }}
              />
              <output htmlFor={id} style={{ fontFamily: 'var(--font-mono)', color: 'var(--ink)', minWidth: '5ch', textAlign: 'right' }}>
                {s.text(s.value).replace(/^[μσ] = /, '')}
              </output>
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" onClick={() => draw(1)} style={btn}>Draw 1</button>
        <button type="button" onClick={() => draw(10)} style={btn}>Draw 10</button>
        <button type="button" onClick={() => draw(100)} style={btn}>Draw 100</button>
        <button type="button" onClick={() => draw(1000)} style={btn}>Draw 1000</button>
        <button type="button" onClick={reset} style={ghost}>Reset</button>
      </div>

      <p aria-live="polite" style={{ margin: 0, fontSize: 'var(--step--1)', color: 'var(--ink-2)', lineHeight: 1.5 }}>
        <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--ink)' }}>N = {n}</span>
        {stats ? (
          <>
            {' · '}sample mean <b style={{ color: 'var(--accent)' }}>{fmt(stats.mean)}</b> vs true {fmt(trueMean)}
            {' · '}sample std {stats.std.toFixed(2)} vs true {trueStd.toFixed(2)}
            {densityAtMeanPct !== null && (
              <>
                {'. '}The density at the sample mean is {pctText(densityAtMeanPct)} of the peak: a policy that outputs the average action goes
                where almost no demonstration went.
              </>
            )}
          </>
        ) : (
          ' · draw some samples to see the estimate.'
        )}
      </p>
    </div>
  );
}
