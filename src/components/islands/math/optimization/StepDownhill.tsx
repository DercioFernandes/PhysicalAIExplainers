/**
 * One idea: gradient descent = "step size × slope, step the other way", over and over.
 * The step-size slider (learning rate) shows crawl, steady, perfect, bouncing and running away.
 * Numbers match the lesson text: from 0 with step size 0.1 → 0.6 → 1.08 → 1.46 → 1.77.
 */
import { useId, useMemo, useState } from 'react';
import { Button, FunctionPlot, Handle, Label, Playground, Slider, Stage, colors, fmt, useReducedMotion, useSpring } from '../../kit';
import { bowl1, bowl1d, descend1D } from './lib';
import { Num, PathBall, PlayIcon, nice, useTicker } from './parts';

const MAX_STEPS = 100;
const OFF = 30; // score above this: the ball has flown well off the chart
const arrivedAt = (w: number) => Math.abs(w - 3) < 0.005;

function Ball({ pts, k }: { pts: { x: number; y: number }[]; k: number }) {
  // Critically damped: each hop eases out and lands without wobble.
  const s = useSpring(k, { stiffness: 70, damping: 16.7, precision: 0.002 });
  return <PathBall pts={pts} s={s} hop hideAtStart />;
}

export default function StepDownhill() {
  const [w0, setW0] = useState(0);
  const [lr, setLr] = useState(0.1);
  const [k, setK] = useState(0);
  const [gen, setGen] = useState(0);
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  const pathId = useId();

  const ws = useMemo(() => descend1D(bowl1d, w0, lr, MAX_STEPS, 200), [w0, lr]);
  const pts = useMemo(() => ws.map((w) => ({ x: w, y: bowl1(w) })), [ws]);
  const last = ws.length - 1;
  // Where the run should stop: at the bottom, off the chart, or out of steps.
  const stopAt = useMemo(() => {
    for (let i = 0; i <= last; i++) if (arrivedAt(ws[i]) || bowl1(ws[i]) > OFF) return i;
    return last;
  }, [ws, last]);

  const w = ws[Math.min(k, last)];
  const loss = bowl1(w);
  const slope = bowl1d(w);
  const move = -lr * slope;
  const done = k >= stopAt;
  const q = 1 - 2 * lr;

  const reset = (next?: { w0?: number; lr?: number }) => {
    setPlaying(false);
    setK(0);
    setGen((g) => g + 1);
    if (next?.w0 !== undefined) setW0(next.w0);
    if (next?.lr !== undefined) setLr(next.lr);
  };
  const step = () => setK((v) => Math.min(stopAt, v + 1));
  useTicker(playing, k < 6 ? 650 : 240, () => {
    if (k >= stopAt) setPlaying(false);
    else step();
  });
  const run = () => {
    if (done) return;
    if (reduced) setK(stopAt);
    else setPlaying((p) => !p);
  };

  const regime =
    Math.abs(q) < 0.01
      ? 'This step size lands right on the bottom in one jump (that only happens on this perfect bowl).'
      : Math.abs(q + 1) < 0.01
        ? 'It bounces between the same two spots forever, never getting closer.'
        : q < -1
          ? 'Every jump lands higher than the one before: it is running away!'
          : q < 0
            ? 'Steps this big jump over the bottom every time, but each jump still gets a bit closer.'
            : lr <= 0.03
              ? 'Tiny steps: safe, but it takes ages.'
              : 'The steps shrink by themselves, because the ground gets flatter near the bottom.';

  let status: string;
  if (bowl1(w) > OFF) status = `After ${k} steps the ball has flown off the chart.`;
  else if (arrivedAt(w)) status = `It reached the bottom in ${k} ${k === 1 ? 'step' : 'steps'}.`;
  else if (k >= last) status = `After ${k} steps it is still on its way.`;
  else
    status = `Next step: ${nice(lr)} × slope ${nice(slope)} → move ${nice(Math.abs(move))} to the ${move >= 0 ? 'right' : 'left'}.`;

  const shown = ws.slice(0, k + 1);
  const chips = shown.length > 7 ? shown.slice(-6) : shown;

  return (
    <Playground
      layout="side"
      explain={
        <>
          {k === 0 ? (
            <>
              The ball sits at <b>{fmt(w0)}</b> with a score of <b>{fmt(loss)}</b>. {status} {regime}
            </>
          ) : (
            <>
              Step <b>{k}</b>: the ball is at <b>{nice(w)}</b>, score <b>{nice(loss)}</b>. {status} {k >= 2 && regime}
            </>
          )}
        </>
      }
      controls={
        <>
          <Slider label="Step size (learning rate)" value={lr} onChange={(v) => reset({ lr: v })} min={0.01} max={1.1} step={0.01} />
          <div className="opt-row">
            <Button onClick={step} disabled={done || playing}>
              Take a step
            </Button>
            <Button variant="quiet" onClick={run} disabled={done} icon={<PlayIcon playing={playing} />}>
              {playing ? 'Pause' : 'Run'}
            </Button>
            <Button variant="quiet" onClick={() => reset()} disabled={k === 0}>
              Reset
            </Button>
          </div>
        </>
      }
      readouts={
        <>
          <Num label="Steps taken" value={k} decimals={0} live={playing} />
          <Num label="Score" value={loss} color={colors.accent} big live={playing} />
          <div className="opt-path-wrap">
          <span className="kit-readout__label" id={pathId}>
            Where the ball has been
          </span>
          <ol className="opt-path" aria-labelledby={pathId}>
            {shown.length > 7 && <li>…</li>}
            {chips.map((v, i) => (
              <li key={`${gen}-${shown.length - chips.length + i}`}>{nice(v)}</li>
            ))}
          </ol>
          </div>
        </>
      }
    >
      <Stage x={[-1.5, 7.5]} y={[-0.8, 13]} aspect={16 / 10} ticks={false} xLabel="w" yLabel="score" label="A valley with a ball that steps downhill">
        <FunctionPlot f={bowl1} color={colors.ink} />
        <Label at={{ x: 3, y: 0 }} offset={[0, 13]} size={13} color={colors.ink3}>
          bottom (w = 3)
        </Label>
        <Ball key={gen} pts={pts} k={k} />
        <Handle
          value={pts[0]}
          onChange={(v) => reset({ w0: v.x })}
          constrain={(v) => {
            const x = Math.min(7, Math.max(-1, Math.round(v.x * 10) / 10));
            return { x, y: bowl1(x) };
          }}
          keyboard="x"
          step={0.1}
          bigStep={1}
          color={colors.ink2}
          hint={false}
          label="Starting spot"
          valueText={(v) => `starts at ${fmt(v.x, 1)}`}
        />
      </Stage>
    </Playground>
  );
}
