/**
 * The "put it all together" playground: plan a robot cart's speed, then drive it.
 *  - Drag four dots to shape the speed plan (the cart starts and ends at rest).
 *  - The distance graph is the running area under the speed graph (integral).
 *  - The speed graph is the steepness of the distance graph (derivative); its own steepness is the acceleration.
 *  - Press Drive: the cart, the odometer and the speedometer all follow the plan.
 */
import { useMemo, useState } from 'react';
import { Area, Button, FunctionPlot, Handle, Label, Line, Playground, Point, Readout, Segment, Slider, Stage, colors, fmt, springs, useSpring, useSpringArray } from '../../kit';
import { Cart, PauseIcon, PlayIcon, TRIP, TrackMarks, secs, usePlayClock } from './shared';

const KNOT_T = [1.6, 3.2, 4.8, 6.4];
const V_MAX = 2;
const PRESETS: Record<string, { label: string; v: number[] }> = {
  gentle: { label: 'Gentle', v: [0.6, 1.2, 1.2, 0.6] },
  sprint: { label: 'Sprint', v: [1.9, 1.9, 1.6, 0.8] },
  stopgo: { label: 'Stop and go', v: [1.5, 0, 1.5, 0] },
};

/** A smooth curve through the points that never overshoots (monotone cubic, Fritsch–Carlson). */
function makeSpeed(knots: number[]) {
  const xs = [0, ...KNOT_T, TRIP];
  const ys = [0, ...knots, 0];
  const n = xs.length;
  const h = xs.slice(1).map((x, i) => x - xs[i]);
  const d = h.map((hi, i) => (ys[i + 1] - ys[i]) / hi);
  const m = ys.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return (t: number) => {
    if (t <= 0 || t >= TRIP) return 0;
    let i = 0;
    while (i < n - 2 && t > xs[i + 1]) i++;
    const u = (t - xs[i]) / h[i];
    const u2 = u * u;
    const u3 = u2 * u;
    return Math.max(0, (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h[i] * m[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h[i] * m[i + 1]);
  };
}

const N = 800;
/** Running total of the speed (trapezoids on a fine grid): the odometer for every moment. */
function makeDistance(v: (t: number) => number) {
  const table = new Float64Array(N + 1);
  const dt = TRIP / N;
  for (let i = 1; i <= N; i++) table[i] = table[i - 1] + ((v((i - 1) * dt) + v(i * dt)) / 2) * dt;
  return (t: number) => {
    const x = (Math.min(TRIP, Math.max(0, t)) / TRIP) * N;
    const i = Math.min(N - 1, Math.floor(x));
    return table[i] + (table[i + 1] - table[i]) * (x - i);
  };
}

export default function SpeedPlanner() {
  const [knots, setKnots] = useState<number[]>(PRESETS.gentle.v);
  const [t, setT] = useState(2);
  const clock = usePlayClock(t, setT, TRIP);
  const shownKnots = useSpringArray(knots, springs.follow);

  // Exact (for numbers) and smooth (for drawing).
  const v = useMemo(() => makeSpeed(knots), [knots]);
  const d = useMemo(() => makeDistance(v), [v]);
  const vS = makeSpeed(shownKnots);
  const dS = makeDistance(vS);

  const total = d(TRIP);
  const dMax = useSpring(Math.max(8, Math.ceil(total * 1.1)), springs.gentle);
  const slopeAt = (f: (x: number) => number, x: number) => {
    const a = Math.max(0, x - 0.01);
    const b = Math.min(TRIP, x + 0.01);
    return (f(b) - f(a)) / (b - a);
  };
  const accel = slopeAt(v, t);

  const setKnot = (i: number, y: number) => setKnots((k) => k.map((old, j) => (j === i ? y : old)));
  const feel = Math.abs(accel) < 0.05 ? <>holding its speed steady</> : accel > 0 ? <>speeding up by <b>{fmt(accel)} m/s</b> every second</> : <>slowing down by <b>{fmt(-accel)} m/s</b> every second</>;

  return (
    <Playground
      explain={
        <>
          At <b>{secs(t)} s</b> the cart is doing <b>{fmt(v(t))} m/s</b> and has driven <b>{fmt(d(t))} m</b>. It is {feel}. With this
          plan the whole trip covers <b>{fmt(total)} m</b>.
        </>
      }
      controls={
        <>
          <Button variant="primary" icon={clock.playing ? <PauseIcon /> : <PlayIcon />} onClick={clock.toggle}>
            {clock.playing ? 'Pause' : t >= TRIP ? 'Drive again' : 'Drive'}
          </Button>
          <Slider
            label="Time"
            value={t}
            onChange={(x) => {
              clock.stop();
              setT(x);
            }}
            min={0}
            max={TRIP}
            step={0.1}
            units="s"
          />
          {Object.entries(PRESETS).map(([k, p]) => (
            <Button key={k} variant="quiet" onClick={() => setKnots(p.v)}>
              {p.label}
            </Button>
          ))}
        </>
      }
      readouts={
        <>
          <Readout label="Speedometer" value={v(t)} units="m/s" color={colors.teal} big />
          <Readout label="Odometer" value={d(t)} units="m" color={colors.accent} big />
          <Readout label="Acceleration" value={accel} units="m/s²" color={colors.ink3} />
        </>
      }
    >
      <Stage x={[-0.4, dMax + 0.6]} y={[-0.35, 1]} aspect={6.5} compactAspect={3.2} grid={false} axes={false} ticks={false} label="The cart on its track">
        <Segment from={{ x: -0.4, y: 0.06 }} to={{ x: dMax + 0.6, y: 0.06 }} color={colors.ink3} width={2} />
        <Segment from={{ x: 0, y: 0.06 }} to={{ x: d(t), y: 0.06 }} color={colors.accent} width={5} />
        <Segment from={{ x: total, y: 0.0 }} to={{ x: total, y: 0.5 }} color={colors.ink2} width={2} />
        <Label at={{ x: total, y: 0.5 }} offset={[0, -10]} color={colors.ink2} size={13}>
          finish
        </Label>
        <TrackMarks upTo={Math.floor(dMax)} />
        <Cart x={d(t)} y={0.06} />
      </Stage>
      <div style={{ height: 10 }} />
      <Stage x={[-0.4, 8.6]} y={[-0.3, 2.25]} aspect={2.7} compactAspect={1.35} xStep={1} yStep={0.5} xLabel="time (s)" yLabel="speed (m/s)" label="The speed plan: drag the four dots">
        <Area f={vS} a={0} b={t} color={colors.accent} opacity={0.22} samples={200} />
        <FunctionPlot f={vS} domain={[0, TRIP]} color={colors.ink} width={3} samples={320} />
        <Line point={{ x: t, y: vS(t) }} slope={slopeAt(vS, t)} color={colors.ink3} width={1.75} dashed />
        <Segment from={{ x: t, y: 0 }} to={{ x: t, y: vS(t) }} color={colors.teal} width={3.5} />
        {KNOT_T.map((kt, i) => (
          <Handle
            key={kt}
            value={{ x: kt, y: knots[i] }}
            shown={{ x: kt, y: shownKnots[i] }}
            onChange={(p) => setKnot(i, p.y)}
            constrain={(p) => ({ x: kt, y: Math.min(V_MAX, Math.max(0, p.y)) })}
            snap={0.05}
            step={0.1}
            bigStep={0.5}
            keyboard="y"
            hint={i === 1}
            label={`Planned speed at ${secs(kt)} seconds`}
            valueText={(p) => `${fmt(p.y)} metres per second`}
          />
        ))}
      </Stage>
      <div style={{ height: 10 }} />
      <Stage x={[-0.4, 8.6]} y={[-0.06 * dMax, dMax * 1.05]} aspect={2.7} compactAspect={1.35} xStep={1} xLabel="time (s)" yLabel="distance (m)" label="Distance driven over time">
        <FunctionPlot f={dS} domain={[0, TRIP]} color={colors.ink3} width={1.5} dashed="2 6" samples={240} />
        {t > 0.02 && <FunctionPlot f={dS} domain={[0, t]} color={colors.accent} width={3.5} samples={200} />}
        <Line point={{ x: t, y: dS(t) }} slope={vS(t)} color={colors.teal} width={2} dashed />
        <Point at={{ x: t, y: dS(t) }} color={colors.accent} r={6.5} />
      </Stage>
    </Playground>
  );
}
