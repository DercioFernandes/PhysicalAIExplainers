/**
 * One idea (the round trip, a.k.a. the fundamental theorem of calculus):
 *   the area under the speed graph up to time T = the distance graph's height at T,
 *   and the distance graph's steepness at T = the speed graph's height at T.
 * Drag the edge of the shaded area; both graphs answer together.
 */
import { useState } from 'react';
import { Area, FunctionPlot, Handle, Label, Line, Playground, Point, Readout, Segment, Segmented, Stage, colors, fmt, lerp, springs, useMorph, useSpring } from '../../kit';
import type { Vec2 } from '../../kit';
import { TRIP, dist, secs, speed } from './shared';

interface Plan {
  v: (t: number) => number;
  d: (t: number) => number;
}
const inTrip = (t: number) => Math.min(TRIP, Math.max(0, t));
const PLANS = {
  smooth: { label: 'Smooth trip', v: speed, d: dist },
  steady: { label: 'Steady', v: (t: number) => (t > 0 && t < TRIP ? 1 : 0), d: (t: number) => inTrip(t) },
  stopgo: {
    label: 'Stop and go',
    v: (t: number) => (t > 0 && t < TRIP ? 1.5 * Math.sin((Math.PI * t) / 4) ** 2 : 0),
    d: (t: number) => 1.5 * (inTrip(t) / 2 - Math.sin((Math.PI * inTrip(t)) / 2) / Math.PI),
  },
};
type Key = keyof typeof PLANS;
const mix = (a: Plan, b: Plan, t: number): Plan => ({ v: (x) => lerp(a.v(x), b.v(x), t), d: (x) => lerp(a.d(x), b.d(x), t) });
const onFloor = (v: Vec2): Vec2 => ({ x: Math.min(TRIP, Math.max(0, v.x)), y: 0 });

export default function RoundTrip() {
  const [key, setKey] = useState<Key>('smooth');
  const [T, setT] = useState(5);
  const Ts = useSpring(T, springs.follow);
  const plan = PLANS[key];
  const m = useMorph<Plan>(plan, { mix });
  const g = m.t >= 1 ? m.to : mix(m.from, m.to, m.t);

  const area = plan.d(T); // = the integral of v from 0 to T (exact for every plan)
  const v = plan.v(T);
  const pShown = { x: Ts, y: g.d(Ts) };

  return (
    <Playground
      explain={
        <>
          Up to <b>{secs(T)} s</b>, the shaded area under the speed graph is <b>{fmt(area)}</b>. The distance graph at {secs(T)} s
          is at <b>{fmt(area)} m</b>: the same number. And the distance graph's steepness there, <b>{fmt(v)}</b>, is exactly how
          high the speed graph is.
        </>
      }
      controls={<Segmented<Key> label="Speed plan" value={key} onChange={setKey} options={(Object.keys(PLANS) as Key[]).map((k) => ({ value: k, label: PLANS[k].label }))} />}
      readouts={
        <>
          <Readout label="Shaded area" value={area} color={colors.accent} />
          <Readout label="Distance so far" value={area} units="m" color={colors.accent} />
          <Readout label="Speed now" value={v} units="m/s" color={colors.teal} />
          <Readout label="Steepness of distance" value={v} color={colors.teal} />
        </>
      }
    >
      <Stage x={[-0.4, 8.6]} y={[-0.3, 1.85]} aspect={2.6} compactAspect={1.4} xStep={1} yStep={0.5} xLabel="time (s)" yLabel="speed (m/s)" label="Speed over time with the area up to a draggable time shaded">
        <Area f={g.v} a={0} b={Ts} color={colors.accent} opacity={0.28} samples={200} />
        <FunctionPlot f={g.v} domain={[0, TRIP]} color={colors.ink} width={3} samples={300} />
        <Segment from={{ x: Ts, y: 0 }} to={{ x: Ts, y: g.v(Ts) }} color={colors.teal} width={3.5} />
        {Ts > 1.2 && (
          <Label at={{ x: Ts / 2, y: 0.25 }} color={colors.accent} mono>
            {fmt(g.d(Ts), 2)}
          </Label>
        )}
        <Handle value={{ x: T, y: 0 }} shown={{ x: Ts, y: 0 }} onChange={(p) => setT(p.x)} constrain={onFloor} snap={0.1} step={0.1} bigStep={1} keyboard="x" label="Where the shading stops" valueText={(p) => `${fmt(p.x, 1)} seconds`} />
      </Stage>
      <div style={{ height: 10 }} />
      <Stage x={[-0.4, 8.6]} y={[-0.6, 8.8]} aspect={2.6} compactAspect={1.4} xStep={1} yStep={2} xLabel="time (s)" yLabel="distance (m)" label="Distance over time, drawn up to the same time">
        <FunctionPlot f={g.d} domain={[0, TRIP]} color={colors.ink3} width={1.5} dashed="2 6" />
        {Ts > 0.02 && <FunctionPlot f={g.d} domain={[0, Ts]} color={colors.accent} width={3.5} samples={200} />}
        <Line point={pShown} slope={g.v(Ts)} color={colors.teal} width={2.25} dashed />
        <Segment from={{ x: Ts, y: 0 }} to={pShown} color={colors.ink3} width={1.5} dashed />
        <Point at={pShown} color={colors.accent} r={6.5} />
      </Stage>
    </Playground>
  );
}
