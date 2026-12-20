/**
 * One idea: a ball that only rolls downhill stops in the nearest valley, not necessarily the
 * deepest one. Where you start decides where you end.
 */
import { useMemo, useState } from 'react';
import { Area, Button, FunctionPlot, Handle, Label, Playground, Point, Stage, Toggle, colors, fmt, useReducedMotion, useSpring } from '../../kit';
import { VALLEY_LEFT, descend1D, twoValleys, twoValleysD } from './lib';
import { Num, PlayIcon, useTicker } from './parts';

const LR = 0.05;
const X: [number, number] = [-1.9, 1.9];
const settled = (ws: number[]) => {
  for (let i = 1; i < ws.length; i++) if (Math.abs(ws[i] - ws[i - 1]) < 2e-4) return i;
  return ws.length - 1;
};
const endOf = (x0: number) => {
  const ws = descend1D(twoValleysD, x0, LR, 300);
  return ws[ws.length - 1];
};

/** Where the "which valley" border is for this step size (found by trying starts). */
const BORDER = (() => {
  let prev = endOf(X[0]);
  for (let x = X[0]; x <= X[1]; x += 0.002) {
    const e = endOf(x);
    if (Math.sign(e) !== Math.sign(prev)) return x;
    prev = e;
  }
  return 0;
})();

function Roller({ ws, k }: { ws: number[]; k: number }) {
  const s = useSpring(k, { stiffness: 150, damping: 24.5, precision: 0.002 });
  const n = ws.length - 1;
  const sc = Math.max(0, Math.min(n, s));
  const i = Math.min(Math.max(0, n - 1), Math.floor(sc));
  const x = n === 0 ? ws[0] : ws[i] + (ws[i + 1] - ws[i]) * (sc - i);
  const lo = Math.min(ws[0], x);
  const hi = Math.max(ws[0], x);
  return (
    <>
      {hi - lo > 0.01 && <FunctionPlot f={twoValleys} domain={[lo, hi]} color={colors.accent} width={5} opacity={0.35} />}
      {sc > 0.02 && <Point at={{ x, y: twoValleys(x) }} r={9} color={colors.accent} />}
    </>
  );
}

export default function TwoValleys() {
  const [x0, setX0] = useState(0.4);
  const [k, setK] = useState(0);
  const [gen, setGen] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [basins, setBasins] = useState(false);
  const reduced = useReducedMotion();

  const ws = useMemo(() => descend1D(twoValleysD, x0, LR, 300), [x0]);
  const stopAt = useMemo(() => settled(ws), [ws]);
  const end = ws[stopAt];
  const deep = end < 0;
  const done = k >= stopAt;

  useTicker(playing, 70, () => {
    if (k >= stopAt) setPlaying(false);
    else setK(k + 1);
  });
  const restart = (x: number) => {
    setPlaying(false);
    setK(0);
    setGen((g) => g + 1);
    setX0(x);
  };

  const here = ws[Math.min(k, stopAt)];

  return (
    <Playground
      layout="side"
      explain={
        !done ? (
          <>
            The ball starts at <b>{fmt(x0, 1)}</b>. {k === 0 ? 'Press Let it roll, or drag it somewhere else first.' : 'Rolling…'}
          </>
        ) : deep ? (
          <>
            It rolled into the <b>deepest valley</b>, at <b>{fmt(end)}</b> with a score of <b>{fmt(twoValleys(end))}</b>. Lucky start! Now try starting
            just right of the hump.
          </>
        ) : (
          <>
            It stopped at <b>{fmt(end)}</b> with a score of <b>{fmt(twoValleys(end))}</b>. Stuck! The deepest spot is at <b>{fmt(VALLEY_LEFT)}</b> (score{' '}
            <b>{fmt(twoValleys(VALLEY_LEFT))}</b>), but getting there means climbing the hump first, and the ball only ever goes downhill.
          </>
        )
      }
      controls={
        <>
          <div className="opt-row">
            <Button onClick={() => (reduced ? setK(stopAt) : setPlaying(true))} disabled={done || playing} icon={<PlayIcon playing={false} />}>
              Let it roll
            </Button>
            <Button variant="quiet" onClick={() => restart(x0)} disabled={k === 0}>
              Reset
            </Button>
          </div>
          <Toggle label="Show where each start ends up" checked={basins} onChange={setBasins} />
        </>
      }
      readouts={
        <>
          <Num label="Ball at" value={here} live={playing} />
          <Num label="Score" value={twoValleys(here)} color={colors.accent} big live={playing} />
        </>
      }
    >
      <Stage x={X} y={[-0.48, 2.6]} aspect={16 / 10} ticks={false} grid={false} axes={false} label="A curve with a deep valley on the left and a shallow one on the right">
        {basins && (
          <>
            <Area f={() => -0.08} base={-0.2} a={X[0]} b={BORDER} color={colors.accent} opacity={0.35} />
            <Area f={() => -0.08} base={-0.2} a={BORDER} b={X[1]} color={colors.teal} opacity={0.35} />
            <Label at={{ x: (X[0] + BORDER) / 2, y: -0.34 }} size={13} color={colors.ink2}>
              ends in the deep valley
            </Label>
            <Label at={{ x: (BORDER + X[1]) / 2, y: -0.34 }} size={13} color={colors.ink2}>
              gets stuck in the shallow one
            </Label>
          </>
        )}
        <FunctionPlot f={twoValleys} color={colors.ink} />
        {/* Names float in the open mouth of each valley (well above the floor, clear of both walls). */}
        <Label at={{ x: -0.94, y: 0.9 }} size={13} color={colors.ink2}>
          deepest
        </Label>
        <Label at={{ x: 0.95, y: 1.32 }} size={13} color={colors.ink2}>
          shallow
        </Label>
        <Roller key={gen} ws={ws.slice(0, stopAt + 1)} k={k} />
        <Handle
          value={{ x: x0, y: twoValleys(x0) }}
          onChange={(v) => restart(v.x)}
          constrain={(v) => {
            const x = Math.min(1.75, Math.max(-1.75, Math.round(v.x * 20) / 20));
            return { x, y: twoValleys(x) };
          }}
          keyboard="x"
          step={0.05}
          bigStep={0.5}
          color={k > 0 ? colors.ink3 : colors.accent}
          label="Starting spot of the ball"
          valueText={(v) => `starts at ${fmt(v.x)}`}
        />
      </Stage>
    </Playground>
  );
}
