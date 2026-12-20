import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';

/**
 * DerivativeExplorer: a curve, a point you move along it, the tangent line at that point,
 * and an optional secant line to a second point h away. Shrinking h makes the secant
 * slope converge to the tangent slope, which is the limit definition of the derivative.
 *
 * Colours come from CSS custom properties, so it follows light/dark mode.
 * Keyboard: every control is a labelled native input. Dragging the point is a bonus on top.
 * Use as: <DerivativeExplorer client:visible />
 */

interface Fn {
  key: string;
  label: string;
  f: (x: number) => number;
  /** Exact derivative. Returns null where it does not exist (the ReLU kink). */
  df: (x: number) => number | null;
  yMin: number;
  yMax: number;
}

const FNS: Fn[] = [
  {
    key: 'wave',
    label: 'sin(x) + 0.3x',
    f: (x) => Math.sin(x) + 0.3 * x,
    df: (x) => Math.cos(x) + 0.3,
    yMin: -2.6,
    yMax: 2.6,
  },
  {
    key: 'cubic',
    label: 'x³/10 − x',
    f: (x) => (x * x * x) / 10 - x,
    df: (x) => (3 * x * x) / 10 - 1,
    yMin: -2.6,
    yMax: 2.6,
  },
  {
    key: 'relu',
    label: 'ReLU(x) = max(0, x)',
    f: (x) => Math.max(0, x),
    df: (x) => (Math.abs(x) < 1e-9 ? null : x > 0 ? 1 : 0),
    yMin: -1.2,
    yMax: 4,
  },
];

/** Plot size in viewBox units. A narrower, squarer box on small screens keeps labels legible. */
const SIZE = { wide: { W: 600, H: 340 }, compact: { W: 380, H: 330 } };
const PAD_L = 34;
const PAD_R = 14;
const PAD_T = 14;
const PAD_B = 28;
const X_MIN = -4;
const X_MAX = 4;
const SAMPLES = 400;

/** Slider position s in [0, 1] maps to h on a log scale: s = 0 gives h = 2, s = 1 gives h = 0.01. */
const H_MAX = 2;
const H_DECADES = Math.log10(H_MAX / 0.01);
const sToH = (s: number) => H_MAX * Math.pow(10, -H_DECADES * s);

const fmt = (v: number, d = 3) => {
  const r = v.toFixed(d);
  return r === `-${(0).toFixed(d)}` ? (0).toFixed(d) : r;
};

export default function DerivativeExplorer() {
  const uid = useId();
  const [fnKey, setFnKey] = useState('wave');
  const [x0, setX0] = useState(1);
  const [secant, setSecant] = useState(true);
  const [s, setS] = useState(0.2);
  const [showDeriv, setShowDeriv] = useState(false);
  const [dragging, setDragging] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const { W, H } = compact ? SIZE.compact : SIZE.wide;

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width < 520));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const animRef = useRef<number | null>(null);

  const fn = FNS.find((d) => d.key === fnKey) ?? FNS[0];
  const h = sToH(s);

  const sx = (x: number) => PAD_L + ((x - X_MIN) / (X_MAX - X_MIN)) * (W - PAD_L - PAD_R);
  const sy = (y: number) => PAD_T + ((fn.yMax - y) / (fn.yMax - fn.yMin)) * (H - PAD_T - PAD_B);

  const curve = useMemo(() => {
    let d = '';
    for (let i = 0; i <= SAMPLES; i++) {
      const x = X_MIN + (i / SAMPLES) * (X_MAX - X_MIN);
      d += `${i === 0 ? 'M' : 'L'}${sx(x).toFixed(2)},${sy(fn.f(x)).toFixed(2)}`;
    }
    return d;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fnKey, compact]);

  const derivCurve = useMemo(() => {
    let d = '';
    let pen = false;
    for (let i = 0; i <= SAMPLES; i++) {
      const x = X_MIN + (i / SAMPLES) * (X_MAX - X_MIN);
      const v = fn.df(x);
      if (v === null) {
        pen = false;
        continue;
      }
      d += `${pen ? 'L' : 'M'}${sx(x).toFixed(2)},${sy(v).toFixed(2)}`;
      pen = true;
    }
    return d;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fnKey, compact]);

  const y0 = fn.f(x0);
  const slope = fn.df(x0);
  const x1 = x0 + h;
  const y1 = fn.f(x1);
  const secSlope = (y1 - y0) / h;

  /** A line through (px, py) with slope m, drawn across the whole plot (the clip path trims it). */
  const lineThrough = (px: number, py: number, m: number) => ({
    x1: sx(X_MIN - 1),
    y1: sy(py + m * (X_MIN - 1 - px)),
    x2: sx(X_MAX + 1),
    y2: sy(py + m * (X_MAX + 1 - px)),
  });

  // Stop any running animation on unmount.
  useEffect(() => () => {
    if (animRef.current !== null) cancelAnimationFrame(animRef.current);
  }, []);

  const shrinkH = () => {
    if (animRef.current !== null) cancelAnimationFrame(animRef.current);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setS(1);
      return;
    }
    const start = performance.now();
    const from = s;
    const dur = 2200;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 2);
      setS(from + (1 - from) * eased);
      animRef.current = t < 1 ? requestAnimationFrame(step) : null;
    };
    animRef.current = requestAnimationFrame(step);
  };

  const xFromPointer = (e: ReactPointerEvent<SVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return x0;
    const r = svg.getBoundingClientRect();
    const vx = ((e.clientX - r.left) / r.width) * W;
    const x = X_MIN + ((vx - PAD_L) / (W - PAD_L - PAD_R)) * (X_MAX - X_MIN);
    return Math.round(Math.min(3.5, Math.max(-3.5, x)) * 20) / 20;
  };

  const onDown = (e: ReactPointerEvent<SVGElement>) => {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setDragging(true);
    setX0(xFromPointer(e));
  };
  const onMove = (e: ReactPointerEvent<SVGElement>) => {
    if (dragging) setX0(xFromPointer(e));
  };
  const onUp = () => setDragging(false);

  const ticks = compact ? [-4, -2, 0, 2, 4] : [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  const clipId = `${uid.replace(/:/g, '')}-clip`;
  const tan = slope !== null ? lineThrough(x0, y0, slope) : null;
  const sec = lineThrough(x0, y0, secSlope);

  const row: CSSProperties = { display: 'flex', alignItems: 'center', gap: '0.5rem 1rem', flexWrap: 'wrap' };
  const sliderRow: CSSProperties = { display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', alignItems: 'center', gap: '0.75rem' };
  const label: CSSProperties = { color: 'var(--ink-2)' };
  const mono: CSSProperties = { fontFamily: 'var(--font-mono)', color: 'var(--ink)' };
  const swatch = (c: string, dashed = false): CSSProperties => ({
    display: 'inline-block',
    width: '1.4em',
    height: 0,
    borderTop: `3px ${dashed ? 'dashed' : 'solid'} ${c}`,
    verticalAlign: 'middle',
    marginRight: '0.4em',
  });

  const ariaPlot =
    `Plot of f(x) = ${fn.label}. Point at x = ${fmt(x0, 2)}, f(x) = ${fmt(y0, 3)}. ` +
    (slope === null ? 'The tangent slope is undefined here (a kink). ' : `Tangent slope ${fmt(slope, 3)}. `) +
    (secant ? `Secant with h = ${fmt(h, 3)} has slope ${fmt(secSlope, 3)}.` : '');

  return (
    <div ref={rootRef} style={{ display: 'grid', gap: '0.8rem', padding: '1rem 1.1rem 1.1rem', fontFamily: 'var(--font-sans)', fontSize: 'var(--step--1)' }}>
      <fieldset style={{ border: 0, padding: 0, margin: 0, ...row }}>
        <legend style={{ ...label, padding: 0, marginBottom: '0.35rem' }}>Function</legend>
        {FNS.map((d) => (
          <label key={d.key} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer', color: 'var(--ink)' }}>
            <input
              type="radio"
              name={`${uid}-fn`}
              value={d.key}
              checked={fnKey === d.key}
              onChange={() => setFnKey(d.key)}
              style={{ accentColor: 'var(--accent)' }}
            />
            <span style={{ fontFamily: 'var(--font-mono)' }}>{d.label}</span>
          </label>
        ))}
      </fieldset>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={ariaPlot}
        style={{ width: '100%', height: 'auto', userSelect: 'none', cursor: dragging ? 'grabbing' : 'crosshair' }}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={PAD_L} y={PAD_T} width={W - PAD_L - PAD_R} height={H - PAD_T - PAD_B} />
          </clipPath>
        </defs>
        {/* grid and axes */}
        {ticks.map((t) => (
          <line key={`g${t}`} x1={sx(t)} x2={sx(t)} y1={PAD_T} y2={H - PAD_B} stroke="var(--rule)" strokeWidth={1} />
        ))}
        {fn.yMin < 0 && fn.yMax > 0 && (
          <line x1={PAD_L} x2={W - PAD_R} y1={sy(0)} y2={sy(0)} stroke="var(--rule-strong)" strokeWidth={1.25} />
        )}
        <line x1={sx(0)} x2={sx(0)} y1={PAD_T} y2={H - PAD_B} stroke="var(--rule-strong)" strokeWidth={1.25} />
        {ticks.map((t) => (
          <text key={`t${t}`} x={sx(t)} y={H - 8} textAnchor="middle" fontSize={15} fill="var(--ink-3)" fontFamily="var(--font-mono)">
            {t}
          </text>
        ))}
        {[Math.ceil(fn.yMin), Math.floor(fn.yMax)].map((v) =>
          v === 0 ? null : (
            <text key={`y${v}`} x={PAD_L - 6} y={sy(v) + 5} textAnchor="end" fontSize={15} fill="var(--ink-3)" fontFamily="var(--font-mono)">
              {v}
            </text>
          ),
        )}

        <g clipPath={`url(#${clipId})`}>
          {showDeriv && (
            <>
              <path d={derivCurve} fill="none" stroke="var(--teal)" strokeWidth={3} strokeLinecap="round" strokeDasharray="0.1 7" />
              {slope !== null && <rect x={sx(x0) - 5} y={sy(slope) - 5} width={10} height={10} fill="var(--teal)" />}
            </>
          )}
          <path d={curve} fill="none" stroke="var(--ink)" strokeWidth={2.5} strokeLinejoin="round" />
          {tan && <line {...tan} stroke="var(--accent)" strokeWidth={2.5} />}
          {secant && (
            <>
              <line {...sec} stroke="var(--ink-2)" strokeWidth={1.75} strokeDasharray="9 6" />
              <line x1={sx(x1)} x2={sx(x1)} y1={sy(y1)} y2={H - PAD_B} stroke="var(--rule-strong)" strokeDasharray="2 4" />
              <circle cx={sx(x1)} cy={sy(y1)} r={5} fill="var(--paper)" stroke="var(--ink-3)" strokeWidth={2} />
            </>
          )}
          <line x1={sx(x0)} x2={sx(x0)} y1={sy(y0)} y2={H - PAD_B} stroke="var(--rule-strong)" strokeDasharray="2 4" />
        </g>
        {/* the draggable point: a large transparent hit area on top of the visible dot */}
        <circle cx={sx(x0)} cy={sy(y0)} r={7} fill="var(--accent)" stroke="var(--paper)" strokeWidth={2} />
        <circle
          cx={sx(x0)}
          cy={sy(y0)}
          r={24}
          fill="transparent"
          style={{ cursor: dragging ? 'grabbing' : 'grab', touchAction: 'none' }}
          onPointerDown={onDown}
          aria-hidden="true"
        />
      </svg>

      <div style={{ display: 'flex', gap: '1.1rem', flexWrap: 'wrap', color: 'var(--ink-2)' }} aria-hidden="true">
        <span><span style={swatch('var(--ink)')} />f(x)</span>
        <span><span style={swatch('var(--accent)')} />tangent at x</span>
        {secant && <span><span style={swatch('var(--ink-2)', true)} />secant to x + h</span>}
        {showDeriv && <span><span style={{ ...swatch('var(--teal)'), borderTopStyle: 'dotted' }} />f′(x), square marker</span>}
      </div>

      <div style={sliderRow}>
        <label htmlFor={`${uid}-x`} style={label}>Point <i style={{ fontFamily: 'var(--font-serif)' }}>x</i></label>
        <input
          id={`${uid}-x`}
          type="range"
          min={-3.5}
          max={3.5}
          step={0.05}
          value={x0}
          onChange={(e) => setX0(Number(e.currentTarget.value))}
          aria-valuetext={`x = ${fmt(x0, 2)}`}
          style={{ width: '100%', minWidth: 0, accentColor: 'var(--accent)' }}
        />
        <output htmlFor={`${uid}-x`} style={{ ...mono, minWidth: '5ch', textAlign: 'right' }}>{fmt(x0, 2)}</output>
      </div>

      <div style={row}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: 'var(--ink)', cursor: 'pointer' }}>
          <input type="checkbox" checked={secant} onChange={(e) => setSecant(e.currentTarget.checked)} style={{ accentColor: 'var(--accent)' }} />
          Show secant
        </label>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: 'var(--ink)', cursor: 'pointer' }}>
          <input type="checkbox" checked={showDeriv} onChange={(e) => setShowDeriv(e.currentTarget.checked)} style={{ accentColor: 'var(--teal)' }} />
          Plot the derivative f′(x)
        </label>
        {secant && (
        <button
          type="button"
          onClick={shrinkH}
          style={{
            font: 'inherit',
            color: 'var(--ink)',
            background: 'var(--paper-2)',
            border: '1px solid var(--rule-strong)',
            borderRadius: 'var(--radius-s)',
            padding: '0.3rem 0.7rem',
            cursor: 'pointer',
          }}
        >
          Shrink h
        </button>
        )}
      </div>

      {secant && (
        <div style={sliderRow}>
          <label htmlFor={`${uid}-h`} style={label}>Gap <i style={{ fontFamily: 'var(--font-serif)' }}>h</i></label>
          <input
            id={`${uid}-h`}
            type="range"
            min={0}
            max={1}
            step={0.005}
            value={s}
            onChange={(e) => {
              if (animRef.current !== null) cancelAnimationFrame(animRef.current);
              animRef.current = null;
              setS(Number(e.currentTarget.value));
            }}
            aria-valuetext={`h = ${fmt(h, 3)}`}
            style={{ width: '100%', minWidth: 0, accentColor: 'var(--ink-3)' }}
          />
          <output htmlFor={`${uid}-h`} style={{ ...mono, minWidth: '5ch', textAlign: 'right' }}>{fmt(h, 3)}</output>
        </div>
      )}

      <dl
        aria-live="polite"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(9.5rem, 1fr))',
          gap: '0.5rem 1rem',
          margin: 0,
          padding: '0.7rem 0.85rem',
          background: 'var(--paper-2)',
          borderRadius: 'var(--radius-s)',
        }}
      >
        <div>
          <dt style={{ color: 'var(--ink-3)' }}>f(x)</dt>
          <dd style={{ ...mono, margin: 0 }}>{fmt(y0)}</dd>
        </div>
        <div>
          <dt style={{ color: 'var(--accent)' }}>tangent slope f′(x)</dt>
          <dd style={{ ...mono, margin: 0 }}>{slope === null ? 'undefined (kink)' : fmt(slope)}</dd>
        </div>
        {secant && (
          <>
            <div>
              <dt style={{ color: 'var(--ink-3)' }}>secant slope</dt>
              <dd style={{ ...mono, margin: 0 }}>{fmt(secSlope)}</dd>
            </div>
            <div>
              <dt style={{ color: 'var(--ink-3)' }}>gap to tangent</dt>
              <dd style={{ ...mono, margin: 0 }}>{slope === null ? 'no single tangent' : fmt(Math.abs(secSlope - slope), 4)}</dd>
            </div>
          </>
        )}
      </dl>
      {slope === null && (
        <p style={{ margin: 0, color: 'var(--ink-2)' }}>
          At the kink the slope is 0 from the left and 1 from the right. The secant (which looks to the right) settles on 1, but a
          secant looking left would settle on 0, so there is no single tangent here.
        </p>
      )}
    </div>
  );
}
