/**
 * One idea (the integral): to get the distance from a speed graph, cut time into thin slices,
 * pretend the speed is steady inside each slice (speed × time = a little distance), and add them up.
 * More slices, closer to the real answer.
 */
import { useState } from 'react';
import { Area, FunctionPlot, Label, Playground, Readout, Slider, Stage, colors, fmt, springs, useSpring, useStage } from '../../kit';
import { TRIP, dist, secs, speed } from './shared';

/** Left-edge slices: use the speed at the start of each slice. */
function sliceSum(n: number) {
  const w = TRIP / n;
  let s = 0;
  for (let i = 0; i < n; i++) s += speed(i * w) * w;
  return s;
}

function Slices({ n }: { n: number }) {
  const st = useStage();
  // n is a smooth (spring) value: slices glide from one count to the next.
  const w = TRIP / n;
  const count = Math.ceil(n - 1e-6);
  const rects = [];
  for (let i = 0; i < count; i++) {
    const x0 = i * w;
    const x1 = Math.min(TRIP, x0 + w);
    const h = speed(x0);
    const [px0, py] = st.toPx(x0, h);
    const [px1, py0] = st.toPx(x1, 0);
    const width = Math.max(0, px1 - px0);
    const height = Math.abs(py0 - py);
    if (h <= 1e-9) {
      // A slice that starts at speed 0 has no height. Draw it as an empty outline sitting on the
      // floor so it can still be seen and counted.
      rects.push(
        <rect
          key={i}
          x={px0 + 0.75}
          y={py0 - 8}
          width={Math.max(0, width - 1.5)}
          height={8}
          rx={2}
          fill={colors.canvas}
          stroke={colors.teal}
          strokeWidth={count > 40 ? 0.75 : 1.5}
        />,
      );
      continue;
    }
    rects.push(
      <rect
        key={i}
        x={px0}
        y={Math.min(py, py0)}
        width={width}
        height={height}
        fill={colors.teal}
        fillOpacity={i % 2 ? 0.34 : 0.22}
        stroke={colors.teal}
        strokeWidth={count > 40 ? 0.75 : 1.5}
      />,
    );
  }
  return <g aria-hidden="true">{rects}</g>;
}

export default function SliceAdder() {
  const [n, setN] = useState(4);
  const ns = useSpring(n, springs.gentle);
  const sum = sliceSum(n);
  const real = dist(TRIP);
  const w = TRIP / n;

  return (
    <Playground
      explain={
        <>
          <b>{n}</b> {n === 1 ? 'slice' : 'slices'}, each <b>{secs(w)} s</b> wide. Each slice is speed × time, a little piece of
          distance.{' '}
          {n === 1 ? <>It starts at speed 0, so it has no height at all. </> : null}Added up they make <b>{fmt(sum)} m</b>. The cart really drove <b>{fmt(real)} m</b>,{' '}
          {real - sum < 0.005 ? (
            <>so the slices are right to the nearest centimetre.</>
          ) : (
            <>
              so the slices are short by <b>{fmt(real - sum)} m</b>.
            </>
          )}
        </>
      }
      controls={<Slider label="Number of slices" value={n} onChange={(v) => setN(Math.round(v))} min={1} max={64} step={1} />}
      readouts={
        <>
          <Readout label="Slices add up to" value={sum} units="m" color={colors.teal} big />
          <Readout label="Real distance" value={real} units="m" color={colors.accent} />
        </>
      }
    >
      <Stage x={[-0.4, 8.6]} y={[-0.25, 1.85]} aspect={2.2} compactAspect={1.2} xStep={1} yStep={0.5} yLabel="speed (m/s)" label="The cart's speed over time, filled with thin rectangles">
        <Area f={speed} a={0} b={TRIP} color={colors.accent} opacity={0.12} />
        <Slices n={ns} />
        <FunctionPlot f={speed} domain={[0, TRIP]} color={colors.accent} width={3.25} />
        {/* Axis name drawn on top with a halo, so the curve never cuts through it. */}
        <Label at={{ x: 8.6, y: 0 }} offset={[-4, -12]} anchor="end" color={colors.ink3} size={14}>
          time (s)
        </Label>
      </Stage>
    </Playground>
  );
}
