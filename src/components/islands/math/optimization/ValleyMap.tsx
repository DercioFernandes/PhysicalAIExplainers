/**
 * One idea: with two knobs, the score is a landscape. Seen from above it is a map of rings
 * (like a hiking map). Downhill always cuts straight across the rings. In a narrow valley plain
 * steps zig-zag; momentum (a rolling ball that keeps some speed) smooths it out.
 */
import { useMemo, useState } from 'react';
import { Button, Handle, Label, Playground, Point, Stage, Toggle, Vector, colors, fmt, springs, useReducedMotion, useSpring, useSpring2D } from '../../kit';
import { LANDSCAPES, contours, descend2D, settleStep } from './lib';
import type { P } from './lib';
import { Contours, Num, PathBall, PlayIcon, useTicker } from './parts';

const L = LANDSCAPES[0]; // ½(x² + 10y²): ten times steeper across than along
const LR = 0.18;
const BETA = 0.5;
const STEPS = 80;
const TOL = 0.02;
const ORIGIN = { x: 0, y: 0 };

function Ball({ pts, k }: { pts: P[]; k: number }) {
  const s = useSpring(k, { stiffness: 120, damping: 22, precision: 0.002 });
  return <PathBall pts={pts} s={s} hideAtStart />;
}

export default function ValleyMap() {
  const [start, setStart] = useState<P>({ x: -3.4, y: 1.6 });
  const [momentum, setMomentum] = useState(false);
  const [k, setK] = useState(0);
  const [gen, setGen] = useState(0);
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  const sStart = useSpring2D(start, springs.follow);

  const segs = useMemo(() => contours(L.f, L.xr, L.yr, 11), []);
  const run = useMemo(() => descend2D(L.grad, start, LR, momentum ? BETA : 0, STEPS), [start, momentum]);
  const plainSteps = useMemo(() => settleStep(descend2D(L.grad, start, LR, 0, 400).pts, ORIGIN, TOL), [start]);
  const ballSteps = useMemo(() => settleStep(descend2D(L.grad, start, LR, BETA, 400).pts, ORIGIN, TOL), [start]);
  const stopAt = Math.min(run.pts.length - 1, (momentum ? ballSteps : plainSteps) ?? STEPS);

  const p = run.pts[Math.min(k, run.pts.length - 1)];
  const loss = L.f(p.x, p.y);
  const g = L.grad(sStart.x, sStart.y);
  const gl = Math.hypot(g[0], g[1]) || 1;
  const arrow = { x: sStart.x - (1.1 * g[0]) / gl, y: sStart.y - (1.1 * g[1]) / gl };

  const reset = (next?: { start?: P; momentum?: boolean }) => {
    setPlaying(false);
    setK(0);
    setGen((n) => n + 1);
    if (next?.start) setStart(next.start);
    if (next?.momentum !== undefined) setMomentum(next.momentum);
  };
  useTicker(playing, 230, () => {
    if (k >= stopAt) setPlaying(false);
    else setK(k + 1);
  });
  const done = k >= stopAt;

  const steps = momentum ? ballSteps : plainSteps;
  const arrived = done && k > 0;

  return (
    <Playground
      layout="side"
      explain={
        <>
          {momentum ? (
            <>
              The rolling ball keeps half of its speed from one step to the next. That calms the zig-zag and keeps it moving along the floor:{' '}
              <b>{steps ?? 'over 400'}</b> steps to the bottom, versus <b>{plainSteps ?? 'over 400'}</b> for plain steps.
            </>
          ) : (
            <>
              The arrow points straight downhill, across the rings. Plain steps from here need <b>{steps ?? 'over 400'}</b> steps to reach the
              bottom, zig-zagging across the narrow valley.
            </>
          )}{' '}
          {arrived ? <>Arrived after <b>{k}</b> steps.</> : k === 0 ? 'Drag the start, then press Run.' : null}
        </>
      }
      controls={
        <>
          <Toggle label="Momentum (a rolling ball)" checked={momentum} onChange={(m) => reset({ momentum: m })} />
          <div className="opt-row">
            <Button
              onClick={() => (reduced ? setK(stopAt) : setPlaying((v) => !v))}
              disabled={done}
              icon={<PlayIcon playing={playing} />}
            >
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
          <Num label="Height (score)" value={loss} color={colors.accent} big live={playing} />
        </>
      }
    >
      <Stage x={L.xr} y={L.yr} aspect="equal" ticks={false} xLabel="knob 1" yLabel="knob 2" label="A map of a narrow valley seen from above, with rings of equal height">
        <Contours segs={segs} />
        <Label at={ORIGIN} offset={[0, 20]} color={colors.ink3} size={13}>
          bottom
        </Label>
        <Point at={ORIGIN} r={4} color={colors.ink3} />
        <Ball key={gen} pts={run.pts} k={k} />
        {k === 0 && <Vector from={sStart} to={arrow} animate={false} color={colors.teal} label="downhill" />}
        <Handle
          value={start}
          shown={sStart}
          onChange={(v) => reset({ start: v })}
          constrain={[
            [-3.8, 3.8],
            [-2.3, 2.3],
          ]}
          snap={0.1}
          label="Starting spot"
          valueText={(v) => `start at ${fmt(v.x, 1)}, ${fmt(v.y, 1)}`}
        />
      </Stage>
    </Playground>
  );
}
