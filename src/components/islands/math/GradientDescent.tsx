import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, MouseEvent } from 'react';

/**
 * GradientDescent: gradient descent (with optional momentum) on a 2D loss landscape.
 *
 * - Contours are precomputed with marching squares on a grid, once per landscape.
 * - Click / tap the plot to choose a start point, or focus the plot and use the arrow keys.
 * - Update rule (heavy-ball momentum, beta = 0 is plain gradient descent):
 *     v <- beta * v + grad L(theta)
 *     theta <- theta - eta * v
 * - Colours come from CSS custom properties, so it follows light/dark mode.
 * - With prefers-reduced-motion, Run jumps straight to the end instead of animating.
 *
 * Use as: <GradientDescent client:visible />
 */

type Vec = [number, number];
type Status = 'ready' | 'running' | 'converged' | 'diverged' | 'limit';

interface Landscape {
  id: string;
  name: string;
  formula: string;
  f: (x: number, y: number) => number;
  grad: (x: number, y: number) => Vec;
  xr: Vec;
  yr: Vec;
  start: Vec;
  lr: number;
  lrRange: Vec;
  minima: { p: Vec; label: string }[];
}

/** Root of g on [a, b] by bisection (g(a), g(b) must differ in sign). */
function bisect(g: (x: number) => number, a: number, b: number): number {
  let lo = a;
  let hi = b;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (Math.sign(g(mid)) === Math.sign(g(lo))) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const dwPrime = (x: number) => 4 * x * (x * x - 1) + 0.3;

const LANDSCAPES: Landscape[] = [
  {
    id: 'bowl',
    name: 'Elongated bowl',
    formula: 'L = ½(x² + 10y²)',
    f: (x, y) => 0.5 * (x * x + 10 * y * y),
    grad: (x, y) => [x, 10 * y],
    xr: [-4, 4],
    yr: [-8 / 3, 8 / 3],
    start: [-3.5, 1.5],
    lr: 0.18,
    lrRange: [0.005, 0.5],
    minima: [{ p: [0, 0], label: 'minimum' }],
  },
  {
    id: 'wells',
    name: 'Two valleys',
    formula: 'L = (x² − 1)² + 0.3x + 2y²',
    f: (x, y) => (x * x - 1) ** 2 + 0.3 * x + 2 * y * y,
    grad: (x, y) => [dwPrime(x), 4 * y],
    xr: [-2, 2],
    yr: [-4 / 3, 4 / 3],
    start: [1.7, 1.0],
    lr: 0.05,
    lrRange: [0.005, 0.5],
    minima: [
      { p: [bisect(dwPrime, -1.5, -0.5), 0], label: 'global min' },
      { p: [bisect(dwPrime, 0.5, 1.5), 0], label: 'local min' },
    ],
  },
  {
    id: 'valley',
    name: 'Curved valley',
    formula: 'L = (1 − x)² + 10(y − x²)²',
    f: (x, y) => (1 - x) ** 2 + 10 * (y - x * x) ** 2,
    grad: (x, y) => [-2 * (1 - x) - 40 * x * (y - x * x), 20 * (y - x * x)],
    xr: [-2, 2],
    yr: [-1, 5 / 3],
    start: [-1.5, 1.2],
    lr: 0.005,
    lrRange: [0.0005, 0.05],
    minima: [{ p: [1, 1], label: 'minimum' }],
  },
];

const W = 600;
const H = 400;
const MAX_ITERS = 2000;
const BLOWUP = 1e6;
const N_LEVELS = 14;
const GRID_X = 120;
const GRID_Y = 80;

/** Marching squares: one SVG path string per contour level (unjoined segments). */
function buildContours(L: Landscape): string[] {
  const [x0, x1] = L.xr;
  const [y0, y1] = L.yr;
  const nx = GRID_X;
  const ny = GRID_Y;
  const vals = new Float64Array((nx + 1) * (ny + 1));
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      vals[j * (nx + 1) + i] = L.f(x0 + (i / nx) * (x1 - x0), y0 + (j / ny) * (y1 - y0));
    }
  }
  // Levels at quantiles of the sampled values; squaring p spaces rings evenly in a bowl.
  const sorted = Array.from(vals).sort((a, b) => a - b);
  const levels: number[] = [];
  for (let k = 1; k <= N_LEVELS; k++) {
    const p = (k / (N_LEVELS + 1)) ** 2;
    levels.push(sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]);
  }
  // Grid index -> SVG coordinates.
  const gx = (i: number) => (i / nx) * W;
  const gy = (j: number) => H - (j / ny) * H;

  return levels.map((lv) => {
    let d = '';
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        // Corners: c0 (i,j), c1 (i+1,j), c2 (i+1,j+1), c3 (i,j+1).
        const c = [
          vals[j * (nx + 1) + i],
          vals[j * (nx + 1) + i + 1],
          vals[(j + 1) * (nx + 1) + i + 1],
          vals[(j + 1) * (nx + 1) + i],
        ];
        const above = c.map((v) => v > lv);
        if (above.every((a) => a) || above.every((a) => !a)) continue;
        const cx = [i, i + 1, i + 1, i];
        const cy = [j, j, j + 1, j + 1];
        // Edge e connects corner e and corner (e+1)%4.
        const pt = (e: number): Vec => {
          const a = e;
          const b = (e + 1) % 4;
          const t = (lv - c[a]) / (c[b] - c[a]);
          return [gx(cx[a] + t * (cx[b] - cx[a])), gy(cy[a] + t * (cy[b] - cy[a]))];
        };
        const crossed = [0, 1, 2, 3].filter((e) => above[e] !== above[(e + 1) % 4]);
        const seg = (e1: number, e2: number) => {
          const p = pt(e1);
          const q = pt(e2);
          d += `M${p[0].toFixed(1)},${p[1].toFixed(1)}L${q[0].toFixed(1)},${q[1].toFixed(1)}`;
        };
        if (crossed.length === 2) {
          seg(crossed[0], crossed[1]);
        } else if (crossed.length === 4) {
          // Saddle cell: cut off the two corners whose side differs from the cell centre.
          const centreAbove = (c[0] + c[1] + c[2] + c[3]) / 4 > lv;
          for (let k = 0; k < 4; k++) {
            if (above[k] !== centreAbove) seg((k + 3) % 4, k); // corner k sits between edges k-1 and k
          }
        }
      }
    }
    return d;
  });
}

interface RunState {
  pts: Vec[];
  v: Vec;
  status: Status;
}

const fresh = (start: Vec): RunState => ({ pts: [start], v: [0, 0], status: 'ready' });

function stepOnce(s: RunState, L: Landscape, lr: number, beta: number): RunState {
  if (s.status === 'converged' || s.status === 'diverged' || s.status === 'limit') return s;
  const p = s.pts[s.pts.length - 1];
  const g = L.grad(p[0], p[1]);
  const v: Vec = [beta * s.v[0] + g[0], beta * s.v[1] + g[1]];
  const np: Vec = [p[0] - lr * v[0], p[1] - lr * v[1]];
  const loss = L.f(np[0], np[1]);
  let status: Status = 'running';
  if (!Number.isFinite(loss) || Math.abs(np[0]) > BLOWUP || Math.abs(np[1]) > BLOWUP) status = 'diverged';
  else {
    const gn = L.grad(np[0], np[1]);
    if (Math.hypot(gn[0], gn[1]) < 1e-5 && Math.hypot(np[0] - p[0], np[1] - p[1]) < 1e-7) status = 'converged';
    else if (s.pts.length >= MAX_ITERS) status = 'limit';
  }
  return { pts: [...s.pts, np], v, status };
}

function fmt(v: number): string {
  if (!Number.isFinite(v)) return '∞';
  const a = Math.abs(v);
  if (a >= 1e4 || (a < 1e-3 && a !== 0)) return v.toExponential(2);
  return v.toFixed(4);
}

/** Log-scale slider mapping: s in [0, 1000] <-> eta in [lo, hi]. */
const toEta = (s: number, [lo, hi]: Vec) => lo * (hi / lo) ** (s / 1000);
const toSlider = (eta: number, [lo, hi]: Vec) => Math.round((1000 * Math.log(eta / lo)) / Math.log(hi / lo));

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const btn: CSSProperties = {
  font: 'inherit',
  fontSize: 'var(--step--1)',
  padding: '0.4rem 0.85rem',
  borderRadius: 'var(--radius-s)',
  border: '1px solid var(--rule-strong)',
  background: 'var(--paper)',
  color: 'var(--ink)',
  cursor: 'pointer',
  minHeight: '2.25rem',
};

export default function GradientDescent() {
  const uid = useId();
  const [li, setLi] = useState(0);
  const L = LANDSCAPES[li];
  const [lr, setLr] = useState(L.lr);
  const [beta, setBeta] = useState(0);
  const [start, setStart] = useState<Vec>(L.start);
  const [run, setRun] = useState<RunState>(() => fresh(L.start));
  const [playing, setPlaying] = useState(false);
  const params = useRef({ L, lr, beta });
  params.current = { L, lr, beta };

  const contours = useMemo(() => buildContours(L), [L]);

  // Keep SVG labels and markers legible when the plot is drawn narrower than its viewBox (phones).
  const svgRef = useRef<SVGSVGElement>(null);
  const [ui, setUi] = useState(1);
  useEffect(() => {
    const el = svgRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      if (w > 0) setUi(Math.min(2.2, Math.max(1, (0.7 * W) / w)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Domain <-> SVG.
  const sx = useCallback((x: number) => ((x - L.xr[0]) / (L.xr[1] - L.xr[0])) * W, [L]);
  const sy = useCallback((y: number) => H - ((y - L.yr[0]) / (L.yr[1] - L.yr[0])) * H, [L]);

  const restart = (p: Vec) => {
    setPlaying(false);
    setStart(p);
    setRun(fresh(p));
  };

  const chooseLandscape = (i: number) => {
    const n = LANDSCAPES[i];
    setLi(i);
    setLr(n.lr);
    setBeta(0);
    restart(n.start);
  };

  // Animation loop.
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setRun((s) => {
        const { L: l, lr: e, beta: b } = params.current;
        const k = s.pts.length;
        const n = k < 40 ? 1 : k < 200 ? 4 : 20;
        let t = s;
        for (let i = 0; i < n; i++) t = stepOnce(t, l, e, b);
        return t;
      });
    }, 45);
    return () => window.clearInterval(id);
  }, [playing]);

  useEffect(() => {
    if (playing && run.status !== 'running' && run.status !== 'ready') setPlaying(false);
  }, [playing, run.status]);

  const onRun = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (prefersReducedMotion()) {
      setRun((s) => {
        let t = s;
        for (let i = 0; i < MAX_ITERS && (t.status === 'ready' || t.status === 'running'); i++) {
          t = stepOnce(t, L, lr, beta);
        }
        return t;
      });
      return;
    }
    setPlaying(true);
  };

  const onStep = () => {
    setPlaying(false);
    setRun((s) => stepOnce(s, L, lr, beta));
  };

  const onPlotClick = (e: MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width;
    const fy = (e.clientY - r.top) / r.height;
    const x = L.xr[0] + fx * (L.xr[1] - L.xr[0]);
    const y = L.yr[1] - fy * (L.yr[1] - L.yr[0]);
    restart([x, y]);
  };

  const onPlotKey = (e: KeyboardEvent<SVGSVGElement>) => {
    const dx = (L.xr[1] - L.xr[0]) / 40;
    const dy = (L.yr[1] - L.yr[0]) / 40;
    const moves: Record<string, Vec> = {
      ArrowLeft: [-dx, 0],
      ArrowRight: [dx, 0],
      ArrowUp: [0, dy],
      ArrowDown: [0, -dy],
    };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    const clamp = (v: number, [a, b]: Vec) => Math.min(b, Math.max(a, v));
    restart([clamp(start[0] + m[0], L.xr), clamp(start[1] + m[1], L.yr)]);
  };

  // Path for drawing. Far-away points (divergence) are pulled back along their segment
  // into a box a few times the plot size, so the visible part keeps its true direction.
  const pathD = useMemo(() => {
    const lim = 3 * W;
    let d = '';
    let prev: Vec | null = null;
    for (const p of run.pts) {
      let q: Vec = [sx(p[0]), sy(p[1])];
      if (prev && (Math.abs(q[0]) > lim || Math.abs(q[1]) > lim)) {
        const dx = q[0] - prev[0];
        const dy = q[1] - prev[1];
        const t = Math.min(
          dx !== 0 ? (Math.sign(dx) * lim - prev[0]) / dx : 1,
          dy !== 0 ? (Math.sign(dy) * lim - prev[1]) / dy : 1,
          1,
        );
        q = [prev[0] + t * dx, prev[1] + t * dy];
        d += `L${q[0].toFixed(1)},${q[1].toFixed(1)}`;
        break;
      }
      d += `${prev ? 'L' : 'M'}${q[0].toFixed(1)},${q[1].toFixed(1)}`;
      prev = q;
    }
    return d;
  }, [run.pts, sx, sy]);

  const last = run.pts[run.pts.length - 1];
  const iter = run.pts.length - 1;
  const loss = L.f(last[0], last[1]);
  const inView = Math.abs(sx(last[0])) < 3 * W && Math.abs(sy(last[1])) < 3 * W;

  const statusText: Record<Status, string> = {
    ready: 'Ready. Press Step or Run.',
    running: 'Descending…',
    converged: `Converged after ${iter} steps.`,
    diverged: `Diverged after ${iter} steps: the learning rate is too large for this curvature.`,
    limit: `Stopped at ${MAX_ITERS} steps.`,
  };
  const status: Status = playing && run.status === 'ready' ? 'running' : run.status;
  const done = run.status === 'converged' || run.status === 'diverged' || run.status === 'limit';

  const label = { color: 'var(--ink-2)', flex: '0 0 6.75rem' } as const;
  const mono = { fontFamily: 'var(--font-mono)', color: 'var(--ink)' } as const;

  return (
    <div style={{ display: 'grid', gap: '0.8rem', padding: '1rem 1.1rem 1.1rem', fontFamily: 'var(--font-sans)', fontSize: 'var(--step--1)' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1rem', alignItems: 'center', justifyContent: 'space-between' }}>
        <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', color: 'var(--ink-2)' }}>
          Landscape
          <select
            value={li}
            onChange={(e) => chooseLandscape(Number(e.currentTarget.value))}
            style={{ ...btn, paddingRight: '0.5rem' }}
          >
            {LANDSCAPES.map((l, i) => (
              <option key={l.id} value={i}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <span style={{ ...mono, color: 'var(--ink-3)' }}>{L.formula}</span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        ref={svgRef}
        role="application"
        tabIndex={0}
        aria-label={`Contour plot of ${L.name}. Click or tap to choose a start point, or use the arrow keys to move it. Current point x ${fmt(last[0])}, y ${fmt(last[1])}.`}
        onClick={onPlotClick}
        onKeyDown={onPlotKey}
        style={{ width: '100%', height: 'auto', display: 'block', cursor: 'crosshair', background: 'var(--paper)', borderRadius: 'var(--radius-s)', border: '1px solid var(--rule)' }}
      >
        <defs>
          <clipPath id={`${uid}-clip`}>
            <rect x={0} y={0} width={W} height={H} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${uid}-clip)`}>
          {contours.map((d, k) => (
            <path key={k} d={d} fill="none" stroke="var(--ink-3)" strokeOpacity={0.35 + (0.3 * (N_LEVELS - k)) / N_LEVELS} strokeWidth={1} />
          ))}
          {L.minima.map((m) => (
            <path
              key={m.label}
              transform={`translate(${sx(m.p[0])},${sy(m.p[1])}) scale(${ui})`}
              d="M-6,-6L6,6M-6,6L6,-6"
              stroke="var(--teal)"
              strokeWidth={2}
              aria-hidden="true"
            />
          ))}
          <path d={pathD} fill="none" stroke="var(--accent)" strokeWidth={2.5 * Math.min(ui, 1.6)} strokeLinejoin="round" strokeLinecap="round" />
          {run.pts.slice(1, 80).map((p, k) => {
            const x = sx(p[0]);
            const y = sy(p[1]);
            if (Math.abs(x) > 3 * W || Math.abs(y) > 3 * W) return null;
            return <circle key={k} cx={x} cy={y} r={2.6 * ui} fill="var(--accent)" />;
          })}
          <circle cx={sx(start[0])} cy={sy(start[1])} r={6.5 * ui} fill="var(--paper)" stroke="var(--ink)" strokeWidth={2 * ui} />
          {inView && iter > 0 && <circle cx={sx(last[0])} cy={sy(last[1])} r={5.5 * ui} fill="var(--accent)" stroke="var(--paper)" strokeWidth={2 * ui} />}
          {L.minima.map((m) => (
            <text
              key={m.label}
              x={sx(m.p[0])}
              y={sy(m.p[1]) + 28 * ui}
              textAnchor="middle"
              fontSize={14 * ui}
              fill="var(--ink-2)"
              fontFamily="var(--font-sans)"
              stroke="var(--paper)"
              strokeWidth={4 * ui}
              strokeLinejoin="round"
              paintOrder="stroke"
              aria-hidden="true"
            >
              {m.label}
            </text>
          ))}
        </g>
      </svg>

      <div style={{ display: 'grid', gap: '0.55rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <label htmlFor={`${uid}-lr`} style={label}>
            Learning rate <i style={{ fontFamily: 'var(--font-serif)' }}>η</i>
          </label>
          <input
            id={`${uid}-lr`}
            type="range"
            min={0}
            max={1000}
            step={1}
            value={toSlider(lr, L.lrRange)}
            onChange={(e) => setLr(Number(toEta(Number(e.currentTarget.value), L.lrRange).toPrecision(2)))}
            aria-valuetext={`learning rate ${lr}`}
            style={{ flex: '1 1 3rem', minWidth: 0, accentColor: 'var(--accent)' }}
          />
          <output htmlFor={`${uid}-lr`} style={{ ...mono, minWidth: '6ch' }}>
            {lr}
          </output>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <label htmlFor={`${uid}-beta`} style={label}>
            Momentum <i style={{ fontFamily: 'var(--font-serif)' }}>β</i>
          </label>
          <input
            id={`${uid}-beta`}
            type="range"
            min={0}
            max={0.95}
            step={0.05}
            value={beta}
            onChange={(e) => setBeta(Number(e.currentTarget.value))}
            aria-valuetext={beta === 0 ? 'momentum 0, plain gradient descent' : `momentum ${beta.toFixed(2)}`}
            style={{ flex: '1 1 3rem', minWidth: 0, accentColor: 'var(--accent)' }}
          />
          <output htmlFor={`${uid}-beta`} style={{ ...mono, minWidth: '6ch' }}>
            {beta.toFixed(2)}
          </output>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
        <button type="button" style={btn} onClick={onStep} disabled={done}>
          Step
        </button>
        <button
          type="button"
          style={{ ...btn, background: 'var(--accent)', color: 'var(--accent-ink)', borderColor: 'var(--accent)' }}
          onClick={onRun}
          disabled={done}
          aria-pressed={playing}
        >
          {playing ? 'Pause' : 'Run'}
        </button>
        <button type="button" style={btn} onClick={() => restart(start)}>
          Reset path
        </button>
        <button type="button" style={btn} onClick={() => restart(L.start)}>
          Reset start point
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem 1.25rem', color: 'var(--ink-2)' }}>
        <span>
          step <span style={mono} data-testid="gd-iter">{iter}</span>
        </span>
        <span>
          loss <span style={mono} data-testid="gd-loss">{fmt(loss)}</span>
        </span>
        <span>
          (x, y) <span style={mono}>({fmt(last[0])}, {fmt(last[1])})</span>
        </span>
      </div>
      <p role="status" aria-live="polite" data-testid="gd-status" style={{ margin: 0, color: status === 'diverged' ? 'var(--ink)' : 'var(--ink-3)', fontWeight: status === 'diverged' ? 600 : 400 }}>
        {statusText[status]}
      </p>
    </div>
  );
}
