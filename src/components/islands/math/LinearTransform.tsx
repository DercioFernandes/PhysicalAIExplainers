import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';

/**
 * LinearTransform: a 2x2 matrix playground.
 * The matrix [[a, b], [c, d]] maps the plane; its first column (a, c) is where the x unit vector lands,
 * its second column (b, d) is where the y unit vector lands. The reader edits the entries with sliders,
 * picks presets, or drags the two arrow tips. The transformed grid, unit square, determinant and
 * (real) eigenvector directions update live. Colours come from CSS variables, so it follows the theme.
 * Use as: <LinearTransform client:visible />
 */

type M = [number, number, number, number]; // a, b, c, d (row-major)

const SIZE = 420;
const C = SIZE / 2; // origin in SVG px
const U = 52; // px per unit
const RANGE = 2.5; // slider range for each entry
const GRID = 8; // grid lines drawn from -GRID..GRID

const PRESETS: { name: string; m: M }[] = [
  { name: 'Identity', m: [1, 0, 0, 1] },
  { name: 'Scale ×2', m: [2, 0, 0, 2] },
  { name: 'Shear', m: [1, 1, 0, 1] },
  { name: 'Stretch + shear', m: [2, 1, 0, 1] },
  { name: 'Reflect', m: [-1, 0, 0, 1] },
  { name: 'Squash (det 0)', m: [1, 2, 0.5, 1] },
];

const round = (x: number, k = 100) => Math.round(x * k) / k;
const fmt = (x: number) => {
  const r = round(x);
  const s = (Object.is(r, -0) ? 0 : r).toFixed(2);
  return s.startsWith('-') ? `\u2212${s.slice(1)}` : s;
};

/** Wrap negatives in parentheses inside a formula. */
const fmtP = (x: number) => (round(x) < 0 ? `(${fmt(x)})` : fmt(x));

/** math coords -> svg px */
const sx = (x: number) => C + x * U;
const sy = (y: number) => C - y * U;

function eigen(m: M): { lambda: number; v: [number, number] }[] {
  const [a, b, c, d] = m;
  const tr = a + d;
  const det = a * d - b * c;
  const disc = (tr * tr) / 4 - det;
  if (disc < -1e-9) return []; // complex eigenvalues: no real invariant direction (e.g. a rotation)
  const s = Math.sqrt(Math.max(0, disc));
  const lams = s < 1e-9 ? [tr / 2] : [tr / 2 + s, tr / 2 - s];
  const out: { lambda: number; v: [number, number] }[] = [];
  for (const l of lams) {
    let v: [number, number];
    if (Math.abs(b) > 1e-9) v = [b, l - a];
    else if (Math.abs(c) > 1e-9) v = [l - d, c];
    else {
      // diagonal matrix: the axes are the eigenvectors
      if (Math.abs(a - d) < 1e-9) {
        out.push({ lambda: l, v: [1, 0] }, { lambda: l, v: [0, 1] });
        continue;
      }
      v = Math.abs(l - a) < 1e-9 ? [1, 0] : [0, 1];
    }
    const n = Math.hypot(v[0], v[1]);
    if (n > 1e-9) out.push({ lambda: l, v: [v[0] / n, v[1] / n] });
  }
  return out;
}

function Arrow({ x, y, color, label, labelDx = 8, labelDy = -8 }: { x: number; y: number; color: string; label: string; labelDx?: number; labelDy?: number }) {
  const x1 = sx(0), y1 = sy(0), x2 = sx(x), y2 = sy(y);
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ux = len > 0 ? (x2 - x1) / len : 1;
  const uy = len > 0 ? (y2 - y1) / len : 0;
  const head = Math.min(13, len * 0.6);
  const bx = x2 - ux * head, by = y2 - uy * head;
  const px = -uy * head * 0.45, py = ux * head * 0.45;
  return (
    <g>
      <line x1={x1} y1={y1} x2={bx} y2={by} stroke={color} strokeWidth={3} strokeLinecap="round" />
      {len > 1 && <path d={`M${x2},${y2} L${bx + px},${by + py} L${bx - px},${by - py} Z`} fill={color} />}
      <text x={x2 + labelDx} y={y2 + labelDy} fill={color} fontSize={17} fontFamily="var(--font-serif)" fontStyle="italic" fontWeight={600}>
        {label}
      </text>
    </g>
  );
}

export default function LinearTransform() {
  const [m, setM] = useState<M>([2, 1, 0, 1]);
  const [showEigen, setShowEigen] = useState(true);
  const [angle, setAngle] = useState(30);
  const [drag, setDrag] = useState<null | 0 | 1>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const anim = useRef<number | null>(null);
  const baseId = useId();

  const reduced = useRef(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reduced.current = mq.matches;
    const on = () => (reduced.current = mq.matches);
    mq.addEventListener('change', on);
    return () => {
      mq.removeEventListener('change', on);
      if (anim.current) cancelAnimationFrame(anim.current);
    };
  }, []);

  /** Jump to a matrix; animated unless the reader prefers reduced motion. */
  const goTo = useCallback(
    (target: M) => {
      if (anim.current) cancelAnimationFrame(anim.current);
      if (reduced.current) {
        setM(target);
        return;
      }
      const from = m;
      const t0 = performance.now();
      const dur = 450;
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / dur);
        const e = 1 - Math.pow(1 - k, 3);
        setM(from.map((f, i) => f + (target[i] - f) * e) as M);
        if (k < 1) anim.current = requestAnimationFrame(step);
        else anim.current = null;
      };
      anim.current = requestAnimationFrame(step);
    },
    [m],
  );

  const setEntry = (i: number, v: number) => {
    if (anim.current) cancelAnimationFrame(anim.current);
    setM((prev) => {
      const next = [...prev] as M;
      next[i] = v;
      return next;
    });
  };

  const rotate = (deg: number) => {
    const t = (deg * Math.PI) / 180;
    return [Math.cos(t), -Math.sin(t), Math.sin(t), Math.cos(t)] as M;
  };

  // Dragging a basis-vector tip
  const toMath = (e: ReactPointerEvent) => {
    const svg = svgRef.current!;
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * SIZE;
    const py = ((e.clientY - r.top) / r.height) * SIZE;
    const clamp = (v: number) => Math.max(-RANGE, Math.min(RANGE, round(v, 10)));
    return [clamp((px - C) / U), clamp((C - py) / U)] as const;
  };
  const onDown = (which: 0 | 1) => (e: ReactPointerEvent<SVGCircleElement>) => {
    if (anim.current) cancelAnimationFrame(anim.current);
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setDrag(which);
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (drag === null) return;
    const [x, y] = toMath(e);
    setM((prev) => (drag === 0 ? [x, prev[1], y, prev[3]] : [prev[0], x, prev[2], y]));
  };
  const onUp = () => setDrag(null);

  const [a, b, c, d] = m;
  const det = a * d - b * c;
  const eig = useMemo(() => (showEigen ? eigen(m) : []), [m, showEigen]);

  // SVG matrix(): screen = origin + U * (M * p), with y flipped. Element coords are math coords.
  // A singular SVG transform hides the element entirely, so nudge it by a hair for drawing only.
  const eps = Math.abs(det) < 1e-4 ? 1e-3 : 0;
  const gridTransform = `matrix(${U * (a + eps)} ${-U * c} ${U * b} ${-U * (d + eps)} ${C} ${C})`;
  const lines = [];
  for (let k = -GRID; k <= GRID; k++) {
    lines.push(<line key={`v${k}`} x1={k} y1={-GRID} x2={k} y2={GRID} vectorEffect="non-scaling-stroke" />);
    lines.push(<line key={`h${k}`} x1={-GRID} y1={k} x2={GRID} y2={k} vectorEffect="non-scaling-stroke" />);
  }

  let detNote = 'Areas are scaled by this factor.';
  if (Math.abs(det) < 0.02) detNote = 'The plane is squashed onto a line (or a point): this matrix has no inverse.';
  else if (det < 0) detNote = 'Negative: areas scale by |det| and the plane is flipped (mirror image).';

  const entryNames = ['a', 'b', 'c', 'd'];
  const entryHelp = ['x of where î lands', 'x of where ĵ lands', 'y of where î lands', 'y of where ĵ lands'];

  const btn: CSSProperties = {
    font: 'inherit',
    fontSize: 'var(--step--1)',
    padding: '0.3rem 0.65rem',
    borderRadius: '999px',
    border: '1px solid var(--rule-strong)',
    background: 'var(--paper)',
    color: 'var(--ink)',
    cursor: 'pointer',
  };

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '1rem 1.5rem',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '1rem 1.1rem 1.1rem',
        fontFamily: 'var(--font-sans)',
        color: 'var(--ink)',
      }}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={`The plane transformed by the matrix with rows ${fmt(a)}, ${fmt(b)} and ${fmt(c)}, ${fmt(d)}. The unit square becomes a parallelogram with signed area ${fmt(det)}.`}
        style={{ flex: '1 1 260px', maxWidth: 420, width: '100%', height: 'auto', touchAction: drag === null ? 'auto' : 'none', userSelect: 'none' }}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <defs>
          <clipPath id={`${baseId}-clip`}>
            <rect x={0} y={0} width={SIZE} height={SIZE} rx={8} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${baseId}-clip)`}>
          {/* original grid, faint */}
          <g transform={`matrix(${U} 0 0 ${-U} ${C} ${C})`} stroke="var(--rule)" strokeWidth={1}>
            {lines}
          </g>
          {/* transformed grid */}
          <g transform={gridTransform} stroke="var(--rule-strong)" strokeWidth={1.25}>
            {lines}
            <polygon points="0,0 1,0 1,1 0,1" fill="var(--accent)" fillOpacity={0.18} stroke="var(--accent)" strokeOpacity={0.6} vectorEffect="non-scaling-stroke" />
          </g>
          {/* original axes */}
          <line x1={0} y1={C} x2={SIZE} y2={C} stroke="var(--ink-3)" strokeWidth={1} opacity={0.6} />
          <line x1={C} y1={0} x2={C} y2={SIZE} stroke="var(--ink-3)" strokeWidth={1} opacity={0.6} />
          {/* eigenvector lines */}
          {eig.map((e, i) => (
            <g key={i}>
              <line
                x1={sx(-10 * e.v[0])}
                y1={sy(-10 * e.v[1])}
                x2={sx(10 * e.v[0])}
                y2={sy(10 * e.v[1])}
                stroke="var(--ink)"
                strokeWidth={1.5}
                strokeDasharray="6 5"
                opacity={0.75}
              />
            </g>
          ))}
          <Arrow x={a} y={c} color="var(--accent)" label="î" labelDx={16} labelDy={-16} />
          <Arrow x={b} y={d} color="var(--teal)" label="ĵ" labelDx={-30} labelDy={-14} />
          {/* drag handles */}
          {([0, 1] as const).map((w) => (
            <circle
              key={w}
              cx={sx(w === 0 ? a : b)}
              cy={sy(w === 0 ? c : d)}
              r={16}
              fill={w === 0 ? 'var(--accent)' : 'var(--teal)'}
              fillOpacity={drag === w ? 0.3 : 0.12}
              stroke={w === 0 ? 'var(--accent)' : 'var(--teal)'}
              strokeOpacity={0.5}
              style={{ cursor: drag === w ? 'grabbing' : 'grab', touchAction: 'none' }}
              onPointerDown={onDown(w)}
              aria-hidden="true"
            />
          ))}
        </g>
      </svg>

      <div style={{ flex: '1 1 240px', maxWidth: 360, display: 'grid', gap: '0.85rem', fontSize: 'var(--step--1)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flexWrap: 'wrap' }}>
          <div
            aria-label={`Matrix: first row ${fmt(a)}, ${fmt(b)}; second row ${fmt(c)}, ${fmt(d)}`}
            role="group"
            style={{ display: 'flex', alignItems: 'stretch', fontFamily: 'var(--font-mono)', fontSize: '1.05rem' }}
          >
            <span aria-hidden="true" style={{ width: 7, borderLeft: '2px solid var(--ink)', borderTop: '2px solid var(--ink)', borderBottom: '2px solid var(--ink)' }} />
            <div style={{ display: 'grid', gridTemplateColumns: 'auto auto', gap: '0.2rem 0.9rem', padding: '0.3rem 0.4rem' }} aria-hidden="true">
              <span style={{ color: 'var(--accent)', textAlign: 'right' }}>{fmt(a)}</span>
              <span style={{ color: 'var(--teal)', textAlign: 'right' }}>{fmt(b)}</span>
              <span style={{ color: 'var(--accent)', textAlign: 'right' }}>{fmt(c)}</span>
              <span style={{ color: 'var(--teal)', textAlign: 'right' }}>{fmt(d)}</span>
            </div>
            <span aria-hidden="true" style={{ width: 7, borderRight: '2px solid var(--ink)', borderTop: '2px solid var(--ink)', borderBottom: '2px solid var(--ink)' }} />
          </div>
          <div aria-live="polite">
            <div style={{ fontFamily: 'var(--font-mono)' }}>
              det = {fmtP(a)}·{fmtP(d)} − {fmtP(b)}·{fmtP(c)} = <strong>{fmt(det)}</strong>
            </div>
            <div style={{ color: 'var(--ink-2)', marginTop: '0.2rem' }}>{detNote}</div>
          </div>
        </div>

        <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: '0.45rem' }}>
          <legend style={{ color: 'var(--ink-2)', marginBottom: '0.3rem' }}>Matrix entries (columns: <span style={{ color: 'var(--accent)' }}>î</span> lands at (a, c), <span style={{ color: 'var(--teal)' }}>ĵ</span> lands at (b, d))</legend>
          {m.map((v, i) => {
            const id = `${baseId}-e${i}`;
            return (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <label htmlFor={id} style={{ fontFamily: 'var(--font-serif)', fontStyle: 'italic', width: '1.2ch', color: i % 2 === 0 ? 'var(--accent)' : 'var(--teal)' }}>
                  {entryNames[i]}
                </label>
                <input
                  id={id}
                  type="range"
                  min={-RANGE}
                  max={RANGE}
                  step={0.05}
                  value={v}
                  onChange={(e) => setEntry(i, Number(e.currentTarget.value))}
                  aria-valuetext={`${entryNames[i]} = ${fmt(v)}, ${entryHelp[i]}`}
                  style={{ flex: '1 1 6rem', minWidth: 0, accentColor: i % 2 === 0 ? 'var(--accent)' : 'var(--teal)' }}
                />
                <output htmlFor={id} style={{ fontFamily: 'var(--font-mono)', minWidth: '5ch', textAlign: 'right' }}>
                  {fmt(v)}
                </output>
              </div>
            );
          })}
        </fieldset>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <label htmlFor={`${baseId}-rot`} style={{ color: 'var(--ink-2)' }}>
            Rotation θ
          </label>
          <input
            id={`${baseId}-rot`}
            type="range"
            min={-180}
            max={180}
            step={5}
            value={angle}
            onChange={(e) => {
              const deg = Number(e.currentTarget.value);
              setAngle(deg);
              if (anim.current) cancelAnimationFrame(anim.current);
              setM(rotate(deg));
            }}
            aria-valuetext={`${angle} degrees`}
            style={{ flex: '1 1 6rem', minWidth: 0, accentColor: 'var(--accent)' }}
          />
          <output htmlFor={`${baseId}-rot`} style={{ fontFamily: 'var(--font-mono)', minWidth: '5ch', textAlign: 'right' }}>
            {angle}°
          </output>
        </div>

        <div role="group" aria-label="Preset matrices" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
          {PRESETS.map((p) => (
            <button key={p.name} type="button" style={btn} onClick={() => goTo(p.m)}>
              {p.name}
            </button>
          ))}
          <button type="button" style={btn} onClick={() => goTo(rotate(angle))}>
            Rotate {angle}°
          </button>
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--ink-2)' }}>
          <input type="checkbox" checked={showEigen} onChange={(e) => setShowEigen(e.currentTarget.checked)} style={{ accentColor: 'var(--accent)' }} />
          Show eigenvector directions (dashed)
        </label>
        {showEigen && (
          <div aria-live="polite" style={{ color: 'var(--ink-2)', fontFamily: 'var(--font-mono)', fontSize: '0.92em' }}>
            {eig.length === 0
              ? 'No real eigenvectors: every direction gets turned.'
              : `λ = ${Array.from(new Set(eig.map((e) => fmt(e.lambda)))).join(', ')}`}
          </div>
        )}
      </div>
    </div>
  );
}
