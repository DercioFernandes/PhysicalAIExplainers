/**
 * One idea: average speed = distance moved ÷ time it took.
 * Drag the two dots along the trip graph to pick a time window; the "across" and "up" pieces show the two numbers.
 */
import { useState } from 'react';
import { FunctionPlot, Handle, Label, Line, Playground, Readout, Segment, Stage, colors, fmt, springs, useSpring } from '../../kit';
import type { Vec2 } from '../../kit';
import { TRIP, dist, secs } from './shared';

const onTrip = (v: Vec2): Vec2 => {
  const t = Math.min(TRIP, Math.max(0, v.x));
  return { x: t, y: dist(t) };
};

export default function AverageSpeed() {
  const [a, setA] = useState(2);
  const [b, setB] = useState(4);
  const as = useSpring(a, springs.follow);
  const bs = useSpring(b, springs.follow);

  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const dt = hi - lo;
  const dd = dist(hi) - dist(lo);
  const avg = dt > 0 ? dd / dt : null;

  // Smooth versions for drawing.
  const sLo = Math.min(as, bs);
  const sHi = Math.max(as, bs);
  const pLo = { x: sLo, y: dist(sLo) };
  const pHi = { x: sHi, y: dist(sHi) };
  const wide = sHi - sLo > 0.6;

  return (
    <Playground
      explain={
        avg === null ? (
          <>
            Both dots are on the same moment, so no time passes. You can't share a distance over zero seconds: pull the dots
            apart.
          </>
        ) : (
          <>
            Between <b>{secs(lo)} s</b> and <b>{secs(hi)} s</b> the cart moved <b>{fmt(dd)} m</b> in <b>{secs(dt)} s</b>. So on
            average it covered {fmt(dd)} ÷ {secs(dt)} = <b>{fmt(avg)} m</b> every second.
          </>
        )
      }
      readouts={
        <>
          <Readout label="Time it took" value={dt} units="s" color={colors.ink3} />
          <Readout label="Distance moved" value={dd} units="m" color={colors.accent} />
          <Readout label="Average speed" value={avg} units="m/s" color={colors.teal} big fallback="pull apart" />
        </>
      }
    >
      <Stage x={[-0.4, 8.6]} y={[-0.6, 8.8]} aspect={16 / 9} compactAspect={1.1} xStep={1} yStep={2} xLabel="time (s)" yLabel="distance (m)" label="The cart's distance-over-time graph with two draggable moments">
        <FunctionPlot f={dist} domain={[0, TRIP]} />
        {wide && <Line through={[pLo, pHi]} color={colors.teal} width={2} dashed opacity={0.85} />}
        {/* "across" = time passed, "up" = distance moved */}
        <Segment from={pLo} to={{ x: pHi.x, y: pLo.y }} color={colors.ink2} width={2.5} />
        <Segment from={{ x: pHi.x, y: pLo.y }} to={pHi} color={colors.accent} width={4} />
        {wide && (
          <Label at={{ x: (pLo.x + pHi.x) / 2, y: pLo.y }} offset={[0, 16]} color={colors.ink2} mono>
            {secs(dt)} s
          </Label>
        )}
        {pHi.y - pLo.y > 0.5 && (
          <Label at={{ x: pHi.x, y: (pLo.y + pHi.y) / 2 }} offset={[10, 0]} anchor="start" color={colors.accent} mono>
            {fmt(dd)} m
          </Label>
        )}
        <Handle value={onTrip({ x: a, y: 0 })} shown={{ x: as, y: dist(as) }} onChange={(v) => setA(v.x)} constrain={onTrip} snap={0.1} step={0.1} bigStep={1} keyboard="x" label="Start of the time window" valueText={(v) => `${fmt(v.x, 1)} seconds`} />
        <Handle value={onTrip({ x: b, y: 0 })} shown={{ x: bs, y: dist(bs) }} onChange={(v) => setB(v.x)} constrain={onTrip} snap={0.1} step={0.1} bigStep={1} keyboard="x" label="End of the time window" valueText={(v) => `${fmt(v.x, 1)} seconds`} />
      </Stage>
    </Playground>
  );
}
