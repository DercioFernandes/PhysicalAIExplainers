import { useId, useMemo, useState } from 'react';

/**
 * DemoSlider: a minimal live figure. y = sin(f·x) with a frequency slider.
 * Colors come from CSS custom properties, so it follows light/dark mode with no JS.
 * Use as: <DemoSlider client:visible />
 */
interface Props {
  /** Initial frequency. */
  initial?: number;
  min?: number;
  max?: number;
}

const W = 640;
const H = 240;
const PAD = 28;
const X_MAX = 2 * Math.PI;
const SAMPLES = 360;

export default function DemoSlider({ initial = 1.5, min = 0.5, max = 6 }: Props) {
  const [f, setF] = useState(initial);
  const id = useId();

  const path = useMemo(() => {
    const sx = (x: number) => PAD + (x / X_MAX) * (W - 2 * PAD);
    const sy = (y: number) => H / 2 - y * (H / 2 - PAD);
    let d = '';
    for (let i = 0; i <= SAMPLES; i++) {
      const x = (i / SAMPLES) * X_MAX;
      d += `${i === 0 ? 'M' : 'L'}${sx(x).toFixed(2)},${sy(Math.sin(f * x)).toFixed(2)}`;
    }
    return d;
  }, [f]);

  const ticks = [0, 0.5, 1, 1.5, 2].map((k) => ({
    x: PAD + (k / 2) * (W - 2 * PAD),
    label: k === 0 ? '0' : k === 1 ? 'π' : k === 2 ? '2π' : `${k}π`,
  }));

  return (
    <div style={{ display: 'grid', alignContent: 'center', gap: '0.75rem', padding: '1rem 1.1rem 1.1rem', fontFamily: 'var(--font-sans)' }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Plot of y equals sine of ${f.toFixed(1)} times x, for x from 0 to 2 pi`}
        style={{ width: '100%', height: 'auto' }}
      >
        <line x1={PAD} x2={W - PAD} y1={H / 2} y2={H / 2} stroke="var(--rule-strong)" strokeWidth={1} />
        {[-1, 1].map((v) => (
          <line
            key={v}
            x1={PAD}
            x2={W - PAD}
            y1={H / 2 - v * (H / 2 - PAD)}
            y2={H / 2 - v * (H / 2 - PAD)}
            stroke="var(--rule)"
            strokeDasharray="3 4"
          />
        ))}
        {ticks.map((t) => (
          <g key={t.label}>
            <line x1={t.x} x2={t.x} y1={H / 2 - 4} y2={H / 2 + 4} stroke="var(--ink-3)" />
            <text x={t.x} y={H - 6} textAnchor="middle" fontSize={14} fill="var(--ink-3)" fontFamily="var(--font-mono)">
              {t.label}
            </text>
          </g>
        ))}
        <path d={path} fill="none" stroke="var(--accent)" strokeWidth={2.25} strokeLinejoin="round" />
      </svg>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', flexWrap: 'wrap', fontSize: 'var(--step--1)' }}>
        <label htmlFor={id} style={{ color: 'var(--ink-2)' }}>
          Frequency <i style={{ fontFamily: 'var(--font-serif)' }}>f</i>
        </label>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={0.1}
          value={f}
          onChange={(e) => setF(Number(e.currentTarget.value))}
          aria-valuetext={`f = ${f.toFixed(1)}`}
          style={{ flex: '1 1 6rem', minWidth: 0, accentColor: 'var(--accent)' }}
        />
        <output htmlFor={id} style={{ fontFamily: 'var(--font-mono)', color: 'var(--ink)', minWidth: '3.5ch' }}>
          {f.toFixed(1)}
        </output>
      </div>
    </div>
  );
}
