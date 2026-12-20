/**
 * One idea: a neural network is the same recipe with many more knobs. Here a wiggly curve has
 * 9 knobs (a height for each of 8 soft bumps, plus one to lift the whole curve). Gradient descent
 * turns all of them at once, live. Drag any dot and the knobs re-tune.
 */
import { useRef, useState } from 'react';
import { Button, FunctionPlot, Handle, Playground, Stage, Toggle, colors, fmt, useReducedMotion } from '../../kit';
import { BUMPS, bump, bumpy, bumpyGrad, bumpyLoss } from './lib';
import type { P } from './lib';
import { Num, useFrameLoop } from './parts';

const LR = 0.25;
const BETA = 0.9;
const START_DOTS: P[] = [
  { x: -3, y: -0.8 },
  { x: -2, y: 0.6 },
  { x: -1, y: 1.4 },
  { x: 0, y: 0.3 },
  { x: 1, y: -1 },
  { x: 2, y: -0.4 },
  { x: 3, y: 1.2 },
];
const ZERO = () => new Array(BUMPS.length + 1).fill(0) as number[];

function KnobStrip({ k }: { k: number[] }) {
  const W = 360;
  const H = 66;
  const bw = W / k.length;
  const mid = 33;
  return (
    <div className="opt-knobs">
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`The 9 knobs: ${k.map((v) => fmt(v, 1)).join(', ')}`}>
      <line x1={8} x2={W - 8} y1={mid} y2={mid} stroke="var(--ink-3)" strokeOpacity={0.4} />
      {k.map((v, i) => {
        const h = Math.max(-28, Math.min(28, v * 12));
        return (
          <rect
            key={i}
            x={i * bw + bw * 0.28}
            width={bw * 0.44}
            y={h > 0 ? mid - h : mid}
            height={Math.max(1.5, Math.abs(h))}
            rx={3}
            fill={i === 0 ? 'var(--teal)' : 'var(--accent)'}
            fillOpacity={0.85}
          />
        );
      })}
    </svg>
      {/* Names in HTML (not SVG text), so they stay a readable size however small the strip is drawn. */}
      <div className="opt-knobs__names" aria-hidden="true">
        {k.map((_, i) => (i === 0 ? <span key={i}>lift</span> : <span key={i} className="kit-num">{i}</span>))}
      </div>
    </div>
  );
}

export default function ManyKnobs() {
  const [dots, setDots] = useState<P[]>(START_DOTS);
  const [k, setK] = useState<number[]>(ZERO);
  const [train, setTrain] = useState(true);
  const [steps, setSteps] = useState(0);
  const [settled, setSettled] = useState(false);
  const [bumps, setBumps] = useState(false);
  const reduced = useReducedMotion();
  const st = useRef({ k: ZERO(), v: ZERO(), acc: 0, steps: 0 });

  useFrameLoop(train && !settled, (dt) => {
    const s = st.current;
    s.acc += dt * 40; // 40 steps per second: slow enough to watch the curve settle
    let n = Math.floor(s.acc);
    s.acc -= n;
    if (reduced) n *= 40;
    if (n <= 0) return;
    const before = bumpyLoss(s.k, dots);
    for (let i = 0; i < n; i++) {
      const g = bumpyGrad(s.k, dots);
      s.v = s.v.map((vi, j) => BETA * vi + g[j]);
      s.k = s.k.map((ki, j) => ki - LR * s.v[j]);
    }
    s.steps += n;
    setK(s.k);
    setSteps(s.steps);
    const after = bumpyLoss(s.k, dots);
    if (after < 1e-5 || (Math.abs(before - after) < 1e-7 && s.v.every((vi) => Math.abs(vi) < 1e-4))) setSettled(true);
  });

  const wake = () => setSettled(false);
  const loss = bumpyLoss(k, dots);
  const f = (x: number) => bumpy(k, x);

  return (
    <Playground
      layout="side"
      explain={
        <>
          <b>9 knobs</b>, all turned at once by the same rule: a small step downhill. After <b>{steps.toLocaleString('en-US')}</b> steps the score is{' '}
          <b>{fmt(loss, 3)}</b>. {settled ? 'Settled. ' : ''}Drag any dot and watch every knob re-tune.
        </>
      }
      controls={
        <>
          <Toggle
            label="Train"
            checked={train}
            onChange={(v) => {
              setTrain(v);
              wake();
            }}
          />
          <Toggle label="Show the 8 bumps" checked={bumps} onChange={setBumps} color={colors.ink3} />
          <Button
            variant="quiet"
            onClick={() => {
              const s = st.current;
              s.k = s.k.map(() => (Math.random() * 2 - 1) * 2);
              s.v = ZERO();
              s.steps = 0;
              setK(s.k);
              setSteps(0);
              wake();
            }}
          >
            Scramble the knobs
          </Button>
        </>
      }
      readouts={
        <>
          <Num label="Score" value={loss} decimals={3} color={colors.accent} big live={train && !settled} />
          <KnobStrip k={k} />
        </>
      }
    >
      <Stage x={[-4, 4]} y={[-2.6, 2.6]} aspect={16 / 10} ticks={false} label="A wiggly curve that learns to pass through seven draggable dots">
        {bumps && BUMPS.map((c, i) => <FunctionPlot key={i} f={(x) => k[0] + k[i + 1] * bump(x, c)} color={colors.ink3} width={1.5} opacity={0.6} samples={120} />)}
        <FunctionPlot f={f} color={colors.accent} width={3.25} />
        {dots.map((d, i) => (
          <Handle
            key={i}
            value={d}
            onChange={(v) => {
              setDots((ds) => ds.map((o, j) => (j === i ? v : o)));
              wake();
            }}
            constrain={[
              [d.x, d.x],
              [-2.3, 2.3],
            ]}
            snap={0.05}
            keyboard="y"
            color={colors.ink}
            hint={i === 2}
            label={`Dot ${i + 1}`}
            valueText={(v) => `height ${fmt(v.y)}`}
          />
        ))}
      </Stage>
    </Playground>
  );
}
