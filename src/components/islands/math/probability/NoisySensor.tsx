/**
 * One idea: one reading is noisy, but the average of many readings lands much closer to the truth.
 * Top row: one robot's readings and their average. Bottom row: 40 robots doing the same thing;
 * their averages bunch up tighter as each robot averages more readings (spread ≈ 30 cm ÷ √n).
 */
import { useMemo, useState } from 'react';
import { Button, Handle, Label, Playground, Readout, Segment, Slider, Stage, clamp, colors, fmt, springs, useSpring, useSpringArray, useStage } from '../../kit';
import { gauss, mulberry32 } from './lib';

const NS = [1, 2, 4, 8, 16, 32, 64];
const NMAX = 64;
const ROBOTS = 40;
const SIGMA = 0.3; // metres: each reading is typically 30 cm off
const ROW1 = 2.3;
const ROW2 = 0.75;

function noise(seed: number) {
  const rng = mulberry32(seed);
  return Array.from({ length: ROBOTS }, () => Array.from({ length: NMAX }, () => gauss(rng)));
}

function Robot() {
  const st = useStage();
  const [x, y] = st.toPx(0.25, ROW1);
  const s = st.compact ? 0.8 : 1;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-14} y={-14} width={28} height={28} rx={8} fill={colors.ink} fillOpacity={0.85} />
      <circle cx={6} cy={-3} r={3.4} fill={colors.canvas} />
      <path d="M14,-3 l10,0" stroke={colors.ink} strokeWidth={2.5} strokeLinecap="round" />
    </g>
  );
}

function Wall({ x }: { x: number }) {
  const st = useStage();
  const [px, top] = st.toPx(x, 3.2);
  const [, bot] = st.toPx(x, 0.15);
  return <rect x={px} y={top} width={10} height={bot - top} rx={4} fill={colors.ink3} fillOpacity={0.55} />;
}

export default function NoisySensor() {
  const [ni, setNi] = useState(2);
  const [wall, setWall] = useState(4);
  const [seed, setSeed] = useState(5);
  const z = useMemo(() => noise(seed), [seed]);
  const n = NS[ni];

  // Readings are measured to the wall's face; draw them as dots along the row.
  const reads = z[0].map((v) => wall + SIGMA * v);
  const avgOf = (r: number) => wall + (SIGMA * z[r].slice(0, n).reduce((a, b) => a + b, 0)) / n;
  const avgs = Array.from({ length: ROBOTS }, (_, r) => avgOf(r));
  const mine = avgs[0];
  const miss = Math.abs(mine - wall);
  const typical = SIGMA / Math.sqrt(n);

  const readsS = useSpringArray(reads, springs.gentle);
  const avgsS = useSpringArray(avgs, springs.gentle);
  const wallS = useSpring(wall, springs.follow);
  const showN = useSpringArray(Array.from({ length: NMAX }, (_, i) => (i < n ? 1 : 0)), springs.gentle);

  return (
    <Playground
      explain={
        <>
          Each single reading is typically about <b>30 cm</b> off. {n === 1 ? 'With just 1 reading, the guess is that reading' : <>Averaging <b>{n}</b> readings</>}, this robot is off by{' '}
          <b>{Math.round(miss * 100)} cm</b>. Across many robots, an average of {n} misses by about <b>{Math.round(typical * 100)} cm</b>
          {n > 1 && <> (30 ÷ √{n})</>}. {n >= 16 ? 'The bottom row has squeezed in tight around the wall.' : 'Average more and watch the bottom row squeeze together.'}
        </>
      }
      controls={
        <>
          <Slider label="Readings to average" value={ni} onChange={setNi} min={0} max={NS.length - 1} step={1} format={(v) => String(NS[Math.round(v)])} valueText={(v) => `${NS[Math.round(v)]} readings`} />
          <Button variant="quiet" onClick={() => setSeed((s) => s + 1)}>
            New readings
          </Button>
        </>
      }
      readouts={
        <>
          <Readout label="This robot is off by" value={miss * 100} decimals={0} units="cm" color={colors.accent} />
          <Readout label="Typical miss" value={typical * 100} decimals={0} units="cm" color={colors.teal} />
        </>
      }
    >
      <Stage x={[0, 6]} y={[0, 3.4]} aspect={16 / 7} compactAspect={1.25} grid={false} axes={false} ticks={false} label={`Readings of a wall ${fmt(wall, 1)} metres away, averaging ${n}`}>
        {(api) => (
          <>
            <Segment from={{ x: 0.1, y: ROW1 }} to={{ x: 6, y: ROW1 }} color={colors.rule} width={2} />
            <Segment from={{ x: 0.1, y: ROW2 }} to={{ x: 6, y: ROW2 }} color={colors.rule} width={2} />
            <Wall x={wallS} />
            <Robot />
            <Label at={{ x: 0.1, y: ROW1 + 0.62 }} anchor="start" color={colors.ink2} size={api.compact ? 13 : 14}>
              one robot's readings
            </Label>
            <Label at={{ x: 0.1, y: ROW2 + 0.62 }} anchor="start" color={colors.ink2} size={api.compact ? 13 : 14}>
              the averages of 40 robots
            </Label>
            {readsS.map((x, i) =>
              showN[i] > 0.02 ? (
                <circle key={i} cx={api.sx(clamp(x, 0.7, 5.95))} cy={api.sy(ROW1) + ((i % 5) - 2) * 3} r={4 * showN[i]} fill={colors.teal} fillOpacity={0.55} />
              ) : null,
            )}
            <Segment from={{ x: avgsS[0], y: ROW1 - 0.32 }} to={{ x: avgsS[0], y: ROW1 + 0.32 }} color={colors.accent} width={4} />
            {avgsS.map((x, r) => (
              <circle key={`a${r}`} cx={api.sx(clamp(x, 0.7, 5.95))} cy={api.sy(ROW2) + ((r % 5) - 2) * 3.5} r={4} fill={r === 0 ? colors.accent : colors.teal} fillOpacity={r === 0 ? 1 : 0.5} />
            ))}
            <Handle
              value={{ x: wall, y: 2.95 }}
              shown={{ x: wallS, y: 2.95 }}
              onChange={(v) => setWall(v.x)}
              constrain={(v) => ({ x: clamp(Math.round(v.x * 10) / 10, 2.5, 5), y: 2.95 })}
              keyboard="x"
              step={0.1}
              color={colors.ink3}
              label="The wall"
              valueText={(v) => `${fmt(v.x, 1)} metres away`}
              hint={false}
            />
          </>
        )}
      </Stage>
    </Playground>
  );
}
