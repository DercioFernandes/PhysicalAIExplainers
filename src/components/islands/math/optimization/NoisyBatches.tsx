/**
 * One idea: you don't have to look at all the data for every step. Look at a small random
 * handful (a mini-batch): each step is a rough guess of downhill, the path wobbles, but it still
 * gets there, for a fraction of the work. This is real mini-batch gradient descent on 40 dots.
 */
import { useMemo, useState } from 'react';
import { Button, Line, Playground, Point, Segmented, Stage, colors, useReducedMotion, useSpring, useStage } from '../../kit';
import { bestLine, contours, lineLoss, makeSpeedData, sgdLine } from './lib';
import type { P } from './lib';
import { Contours, Num, PathBall, PlayIcon, nice, useTicker } from './parts';

const DATA = makeSpeedData();
const N = DATA.length;
const BEST = bestLine(DATA);
const START: P = { x: -1, y: 2.5 }; // tilt w = −1, height b = 2.5: clearly wrong
const LR = 0.08;
const STEPS = 60;
const WR: [number, number] = [-1.5, 1.7];
const BR: [number, number] = [-0.6, 3];
const SEGS = contours((w, b) => lineLoss(DATA, w, b), WR, BR, 11, 70, 70);
const FULL = sgdLine(DATA, START, LR, N, STEPS, 1).path;

type Batch = 1 | 4 | 10 | 40;

/** The x-axis name, drawn under the axis (below the tick numbers) at its right end: above the axis is where the line passes. */
function BelowAxisName({ children }: { children: string }) {
  const st = useStage();
  return (
    <g className="kit-axis-name" aria-hidden="true">
      <text x={st.plot.right - 4} y={st.sy(0) + 34} textAnchor="end">
        {children}
      </text>
    </g>
  );
}

function Plain({ pts, color }: { pts: P[]; color: string }) {
  const st = useStage();
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${st.sx(p.x).toFixed(1)},${st.sy(p.y).toFixed(1)}`).join('');
  return <path d={d} clipPath={st.clip} fill="none" stroke={color} strokeWidth={2} strokeDasharray="5 5" strokeOpacity={0.7} aria-hidden="true" />;
}

export default function NoisyBatches() {
  const [batch, setBatch] = useState<Batch>(4);
  const [seed, setSeed] = useState(1);
  const [k, setK] = useState(0);
  const [gen, setGen] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [jump, setJump] = useState(false); // after a reset, snap back instead of rewinding
  const reduced = useReducedMotion();

  const { path, batches } = useMemo(() => sgdLine(DATA, START, LR, batch, STEPS, seed), [batch, seed]);
  const s = useSpring(k, { stiffness: 140, damping: 23.7, precision: 0.002, immediate: jump });
  // Smooth (w, b) for drawing the line on the data.
  const sc = Math.max(0, Math.min(STEPS, s));
  const i = Math.min(STEPS - 1, Math.floor(sc));
  const t = sc - i;
  const sw = path[i].x + (path[i + 1].x - path[i].x) * t;
  const sb = path[i].y + (path[i + 1].y - path[i].y) * t;

  const p = path[k];
  const loss = lineLoss(DATA, p.x, p.y);
  const fullLoss = lineLoss(DATA, FULL[k].x, FULL[k].y);
  const inBatch = new Set(k > 0 ? batches[k] : []);
  const done = k >= STEPS;

  const reset = (next?: { batch?: Batch; seed?: number }) => {
    setPlaying(false);
    setK(0);
    setGen((g) => g + 1);
    setJump(true);
    if (next?.batch) setBatch(next.batch);
    if (next?.seed) setSeed(next.seed);
  };
  useTicker(playing, 170, () => {
    if (k >= STEPS) setPlaying(false);
    else {
      setJump(false);
      setK(k + 1);
    }
  });

  const all = batch === N;
  return (
    <Playground
      explain={
        k === 0 ? (
          all ? (
            <>
              With all <b>{N}</b> dots, every step looks at the whole data set. Careful and smooth, but each step costs {N} dots' worth of work. Press Run.
            </>
          ) : (
            <>
              Each step will look at only <b>{batch}</b> random {batch === 1 ? 'dot' : 'dots'} out of <b>{N}</b>, so it is a quick, rough guess of downhill.
              Press Run and watch the path wobble.
            </>
          )
        ) : done ? (
          <>
            After <b>{STEPS}</b> steps the score is <b>{nice(loss, 3)}</b>
            {all ? (
              <>, as good as a straight line gets here ({nice(lineLoss(DATA, BEST.b, BEST.a), 3)}).</>
            ) : (
              <>
                . The careful walker, who looks at all {N} dots every step, reached <b>{nice(fullLoss, 3)}</b>, but did <b>{Math.round(N / batch)}×</b> more
                work.
              </>
            )}
          </>
        ) : (
          <>
            Step <b>{k}</b> of {STEPS}: this step only looked at the <b>{all ? N : batch}</b> bright {batch === 1 ? 'dot' : 'dots'}. Score on all {N} dots:{' '}
            <b>{nice(loss, 2)}</b>.
          </>
        )
      }
      controls={
        <>
          <Segmented<Batch>
            label="Dots per step (batch size)"
            value={batch}
            onChange={(b) => reset({ batch: b })}
            options={[
              { value: 1, label: '1' },
              { value: 4, label: '4' },
              { value: 10, label: '10' },
              { value: 40, label: 'All 40' },
            ]}
          />
          <div className="opt-row">
            <Button onClick={() => {
                setJump(reduced);
                if (reduced) setK(STEPS);
                else setPlaying((v) => !v);
              }} disabled={done} icon={<PlayIcon playing={playing} />}>
              {playing ? 'Pause' : 'Run'}
            </Button>
            <Button variant="quiet" onClick={() => reset({ seed: seed + 1 })} disabled={all}>
              New random picks
            </Button>
            <Button variant="quiet" onClick={() => reset()} disabled={k === 0}>
              Reset
            </Button>
          </div>
        </>
      }
      readouts={
        <>
          <Num label="Score on all 40 dots" value={loss} decimals={3} color={colors.accent} big live={playing} />
          <Num label="Careful walker's score" value={fullLoss} decimals={3} color={colors.ink3} live={playing} />
          <Num label="Dots looked at so far" value={k * batch} decimals={0} live={playing} />
        </>
      }
    >
      <div className="opt-two">
        <div>
          <Stage x={[-2.8, 2.8]} y={[-2.6, 3.4]} aspect={1} compactAspect={1.05} yLabel="sensor" label="Forty sensor readings and the line being fitted">
            <Line point={{ x: 0, y: sb }} slope={sw} color={colors.accent} width={3} />
            <BelowAxisName>true speed</BelowAxisName>
            {DATA.map((d, j) => (
              <Point key={j} at={d} r={inBatch.has(j) ? 6.5 : 4} color={inBatch.has(j) ? colors.accent : colors.ink3} />
            ))}
          </Stage>
          <p className="opt-two__cap">The line, and the dots this step looked at.</p>
        </div>
        <div>
          <Stage x={WR} y={BR} aspect={1} compactAspect={1.05} xLabel="tilt" yLabel="height" ticks={false} label="Map of the score for every tilt and height, with the path taken">
            <Contours segs={SEGS} />
            <Plain pts={FULL} color={colors.ink3} />
            <Point at={{ x: BEST.b, y: BEST.a }} r={4} color={colors.ink2} />
            <PathBall key={gen} pts={path} s={s} />
          </Stage>
          <p className="opt-two__cap">The same steps on the score map. Dashed: the careful walker.</p>
        </div>
      </div>
    </Playground>
  );
}
