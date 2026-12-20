/**
 * Put it all together: gradient descent (with optional momentum) on three 2-D landscapes.
 * Drag the start, pick a step size and how much speed the ball keeps, then run.
 * Update rule (PyTorch-style heavy ball):  v ← β·v + gradient,  position ← position − step·v.
 */
import { useMemo, useState } from 'react';
import { Button, Handle, Label, Playground, Point, Segmented, Slider, Stage, colors, fmt, springs, useReducedMotion, useSpring, useSpring2D } from '../../kit';
import { LANDSCAPES, contours, descend2D, settleStep } from './lib';
import type { P } from './lib';
import { Contours, Num, PathBall, PlayIcon, nice, useTicker } from './parts';

const MAX = 3000;
type Id = 'narrow' | 'two' | 'banana';

/** Log-scale slider: s ∈ [0, 1] ↔ step size in [lo, hi]. */
const toLr = (s: number, [lo, hi]: [number, number]) => lo * Math.pow(hi / lo, s);
const toS = (lr: number, [lo, hi]: [number, number]) => Math.log(lr / lo) / Math.log(hi / lo);

function Ball({ pts, k, jump }: { pts: P[]; k: number; jump: boolean }) {
  const s = useSpring(k, { stiffness: 110, damping: 21, precision: 0.002, immediate: jump });
  return <PathBall pts={pts} s={s} dots={pts.length < 120} hideAtStart />;
}

export default function Explorer() {
  const [id, setId] = useState<Id>('narrow');
  const L = LANDSCAPES.find((l) => l.id === id)!;
  const [sLr, setSLr] = useState(toS(L.lr, L.lrRange));
  const [beta, setBeta] = useState(0);
  const [start, setStart] = useState<P>(L.start);
  const [k, setK] = useState(0);
  const [gen, setGen] = useState(0);
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  const sStart = useSpring2D(start, springs.follow);

  const lr = Number(toLr(sLr, L.lrRange).toPrecision(2));
  const segs = useMemo(() => contours(L.f, L.xr, L.yr, 13, 110, 70), [L]);
  const run = useMemo(() => descend2D(L.grad, start, lr, beta, MAX), [L, start, lr, beta]);
  const end = run.pts[run.pts.length - 1];
  const g = L.grad(end.x, end.y);
  const atRest = !run.escaped && Math.hypot(g[0], g[1]) < 1e-3;
  const settle = atRest ? settleStep(run.pts, end, 0.02) : null;
  const stopAt = run.escaped ? run.pts.length - 1 : (settle ?? run.pts.length - 1);
  const done = k >= stopAt;
  const p = run.pts[Math.min(k, run.pts.length - 1)];
  const nearest = L.minima.reduce((a, m) => (Math.hypot(m.p.x - end.x, m.p.y - end.y) < Math.hypot(a.p.x - end.x, a.p.y - end.y) ? m : a));

  const reset = (next?: Partial<{ start: P; sLr: number; beta: number }>) => {
    setPlaying(false);
    setK(0);
    setGen((n) => n + 1);
    if (next?.start) setStart(next.start);
    if (next?.sLr !== undefined) setSLr(next.sLr);
    if (next?.beta !== undefined) setBeta(next.beta);
  };
  const choose = (nid: Id) => {
    const n = LANDSCAPES.find((l) => l.id === nid)!;
    setId(nid);
    reset({ start: n.start, sLr: toS(n.lr, n.lrRange), beta: 0 });
  };
  // Starts slow so you can follow the first steps, then speeds up for long runs.
  useTicker(playing, 40, () => {
    if (k >= stopAt) setPlaying(false);
    else setK(Math.min(stopAt, k + Math.max(1, Math.floor(k / 25))));
  });

  let sentence;
  if (k === 0) sentence = <>Drag the start, choose a step size and how much speed the ball keeps, then press Run.</>;
  else if (!done) sentence = <>Step <b>{k}</b>: height <b>{nice(L.f(p.x, p.y), 3)}</b>.</>;
  else if (run.escaped)
    sentence = (
      <>
        It <b>ran away</b> after {k} steps: this step size is too big for how steep the valley walls are. Try a smaller one.
      </>
    );
  else if (atRest)
    sentence = (
      <>
        Arrived at {nearest.label === 'bottom' ? <>the <b>bottom</b></> : <>the <b>{nearest.label} valley</b></>} after <b>{k}</b> steps{L.minima.length > 1 ? ` (it started at ${fmt(start.x, 1)}, ${fmt(start.y, 1)})` : ''}.
      </>
    );
  else sentence = <>After <b>{k}</b> steps it still has not settled. The steps are too small, or it keeps bouncing.</>;

  return (
    <Playground
      layout="side"
      explain={sentence}
      controls={
        <>
          <Segmented<Id> label="Landscape" value={id} onChange={choose} options={LANDSCAPES.map((l) => ({ value: l.id as Id, label: l.name }))} />
          <Slider label="Step size" value={sLr} onChange={(v) => reset({ sLr: v })} min={0} max={1} step={0.002} format={() => String(lr)} valueText={() => `step size ${lr}`} />
          <Slider label="Momentum (speed kept)" value={beta} onChange={(v) => reset({ beta: v })} min={0} max={0.95} step={0.05} color={colors.teal} />
          <div className="opt-row">
            <Button onClick={() => (reduced ? setK(stopAt) : setPlaying((v) => !v))} disabled={done} icon={<PlayIcon playing={playing} />}>
              {playing ? 'Pause' : 'Run'}
            </Button>
            <Button variant="quiet" onClick={() => setK((v) => Math.min(stopAt, v + 1))} disabled={done || playing}>
              One step
            </Button>
            <Button variant="quiet" onClick={() => reset()} disabled={k === 0}>
              Reset
            </Button>
          </div>
        </>
      }
      readouts={
        <>
          <Num label="Steps" value={k} decimals={0} live={playing} />
          <Num label="Height" value={L.f(p.x, p.y)} decimals={3} color={colors.accent} live={playing} />
        </>
      }
    >
      <Stage key={id} x={L.xr} y={L.yr} aspect="equal" ticks={false} label={`Contour map of the ${L.name.toLowerCase()} landscape with a ball descending`}>
        <Contours segs={segs} />
        {L.minima.map((m) => (
          <g key={m.label}>
            <Point at={m.p} r={4} color={colors.ink3} />
            <Label at={m.p} offset={[0, 18]} size={13} color={colors.ink3}>
              {m.label}
            </Label>
          </g>
        ))}
        <Ball key={gen} pts={run.pts.slice(0, stopAt + 1)} k={k} jump={reduced} />
        <Handle
          value={start}
          shown={sStart}
          onChange={(v) => reset({ start: v })}
          constrain={[
            [L.xr[0] + 0.1, L.xr[1] - 0.1],
            [L.yr[0] + 0.1, L.yr[1] - 0.1],
          ]}
          snap={0.05}
          label="Starting spot"
          valueText={(v) => `start at ${fmt(v.x)}, ${fmt(v.y)}`}
        />
      </Stage>
    </Playground>
  );
}
