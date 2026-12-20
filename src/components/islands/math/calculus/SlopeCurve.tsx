/**
 * One idea: the slope at every point makes a brand-new curve (the derivative).
 * Drag the dot along the road on top; underneath, its steepness is drawn as you go.
 */
import { useState } from 'react';
import { FunctionPlot, Handle, Label, Line, Playground, Point, Readout, Segment, Segmented, Stage, Toggle, clamp, colors, fmt, lerp, springs, useMorph, useSpring } from '../../kit';
import type { Vec2 } from '../../kit';

interface Fn {
  f: (x: number) => number;
  df: (x: number) => number;
}
const FNS = {
  hills: { label: 'Hills', f: (x: number) => 1.4 * Math.sin(1.1 * x), df: (x: number) => 1.54 * Math.cos(1.1 * x) },
  bowl: { label: 'Bowl', f: (x: number) => 0.25 * x * x - 1.4, df: (x: number) => 0.5 * x },
  ramp: { label: 'Ramp', f: (x: number) => 0.5 * x, df: () => 0.5 },
};
type Key = keyof typeof FNS;
const mix = (a: Fn, b: Fn, t: number): Fn => ({ f: (x) => lerp(a.f(x), b.f(x), t), df: (x) => lerp(a.df(x), b.df(x), t) });

const LIM = 3.8;
const START = { x: -1.2, seen: [-3.6, -1.2] as [number, number] };

export default function SlopeCurve() {
  const [key, setKey] = useState<Key>('hills');
  const [x0, setX0] = useState(START.x);
  const [seen, setSeen] = useState<[number, number]>(START.seen);
  const [showAll, setShowAll] = useState(false);

  const fn = FNS[key];
  const m = useMorph<Fn>(fn, { mix });
  const g = m.t >= 1 ? m.to : mix(m.from, m.to, m.t);
  const xs = useSpring(x0, springs.follow);
  const y0 = g.f(xs);
  const sl = g.df(xs);

  const real = fn.df(x0);
  const onRoad = (v: Vec2): Vec2 => {
    const x = clamp(v.x, -LIM, LIM);
    return { x, y: fn.f(x) };
  };
  const move = (x: number) => {
    setX0(x);
    setSeen(([a, b]) => [Math.min(a, x), Math.max(b, x)]);
  };
  const pick = (k: Key) => {
    setKey(k);
    setSeen([x0, x0]);
  };

  const flat = Math.abs(real) < 0.03;
  const lo = Math.min(seen[0], xs);
  const hi = Math.max(seen[1], xs);

  return (
    <Playground
      explain={
        flat ? (
          <>
            At <b>x = {fmt(x0, 1)}</b> the road is flat for a moment, so the slope curve below touches <b>zero</b>.
          </>
        ) : (
          <>
            At <b>x = {fmt(x0, 1)}</b> the road {real > 0 ? 'climbs' : 'drops'} <b>{fmt(Math.abs(real))}</b> for every step to the
            right, so the slope curve below is at <b>{fmt(real)}</b>, {real > 0 ? 'above' : 'below'} zero.
          </>
        )
      }
      controls={
        <>
          <Segmented<Key> label="Road" value={key} onChange={pick} options={(Object.keys(FNS) as Key[]).map((k) => ({ value: k, label: FNS[k].label }))} />
          <Toggle label="Show the whole slope curve" checked={showAll} onChange={setShowAll} color={colors.teal} />
        </>
      }
      readouts={
        <>
          <Readout label="Height of the road" value={fn.f(x0)} />
          <Readout label="Slope (steepness)" value={real} color={colors.teal} big />
        </>
      }
    >
      <Stage x={[-4, 4]} y={[-2.2, 2.2]} aspect={2.6} compactAspect={1.5} xStep={1} yStep={1} label="A road with a point you can drag along it">
        <FunctionPlot f={g.f} width={3} />
        <Line point={{ x: xs, y: y0 }} slope={sl} color={colors.teal} width={2.25} dashed />
        {/* the step triangle: one step right, then up (or down) by the slope */}
        {xs + 1 < 4 && (
          <>
            <Segment from={{ x: xs, y: y0 }} to={{ x: xs + 1, y: y0 }} color={colors.ink3} width={1.75} />
            <Segment from={{ x: xs + 1, y: y0 }} to={{ x: xs + 1, y: y0 + sl }} color={colors.teal} width={3.5} />
          </>
        )}
        <Handle value={onRoad({ x: x0, y: 0 })} shown={{ x: xs, y: y0 }} onChange={(v) => move(v.x)} constrain={onRoad} snap={0.05} step={0.1} bigStep={1} keyboard="x" label="Point on the road" valueText={(v) => `x ${fmt(v.x, 1)}, slope ${fmt(fn.df(v.x))}`} />
      </Stage>
      <div style={{ height: 10 }} />
      <Stage x={[-4, 4]} y={[-2.2, 2.2]} aspect={2.6} compactAspect={1.5} xStep={1} yStep={1} label="The slope curve, drawn where you have been">
        {showAll && <FunctionPlot f={g.df} color={colors.teal} width={2} dashed="2 6" />}
        {hi - lo > 0.02 && <FunctionPlot f={g.df} domain={[lo, hi]} color={colors.teal} width={3.5} samples={200} />}
        <Segment from={{ x: xs, y: 0 }} to={{ x: xs, y: sl }} color={colors.teal} width={1.5} dashed />
        <Point at={{ x: xs, y: sl }} color={colors.teal} r={6.5} />
        <Label at={{ x: -3.9, y: 2.2 }} offset={[2, 12]} anchor="start" color={colors.ink3} size={13}>
          slope
        </Label>
      </Stage>
    </Playground>
  );
}
