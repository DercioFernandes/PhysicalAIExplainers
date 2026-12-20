/**
 * One idea (two little rules, felt rather than memorised):
 *   the slope of x² at x is 2·x, and making a curve k times taller makes every slope k times bigger.
 * Drag the dot along y = k·x², and stretch the curve with the slider.
 */
import { useState } from 'react';
import { FunctionPlot, Handle, Label, Line, Playground, Readout, Segment, Slider, Stage, clamp, colors, fmt, springs, useSpring } from '../../kit';
import type { Vec2 } from '../../kit';

const Y_MAX = 6.6;

export default function SlopeRules() {
  const [k, setK] = useState(1);
  const [x0, setX0] = useState(1.5);
  const ks = useSpring(k, springs.gentle);

  // Keep the dot on screen when the curve gets taller.
  const xMax = Math.min(2.8, Math.sqrt(Y_MAX / k));
  const x = clamp(x0, -xMax, xMax);
  const xMaxShown = Math.min(2.8, Math.sqrt(Y_MAX / ks));
  const xs = useSpring(clamp(x0, -xMaxShown, xMaxShown), springs.follow);

  const f = (t: number) => ks * t * t;
  const y0 = f(xs);
  const slopeShown = 2 * ks * xs;
  const slope = 2 * k * x;

  const onCurve = (v: Vec2): Vec2 => {
    const t = clamp(v.x, -xMax, xMax);
    return { x: t, y: k * t * t };
  };

  return (
    <Playground
      explain={
        <>
          At <b>x = {fmt(x, 1)}</b>, plain x² has slope <b>2 × {fmt(x, 1)} = {fmt(2 * x, 1)}</b>{x < 0 ? ' (it is going downhill)' : x === 0 ? ' (flat, the bottom of the bowl)' : ''}.
          {k === 1 ? (
            <> Your curve is exactly x², so its slope is that same <b>{fmt(slope, 1)}</b>.</>
          ) : (
            <>
              {' '}
              Your curve is <b>{fmt(k, 2).replace(/\.?0+$/, '')}</b> times as tall, so its slope is {fmt(k, 2).replace(/\.?0+$/, '')} ×{' '}
              {fmt(2 * x, 1)} = <b>{fmt(slope, 2)}</b>.
            </>
          )}
        </>
      }
      controls={
        <Slider label="How many times taller than x²" value={k} onChange={setK} min={0.5} max={3} step={0.25} format={(v) => `${fmt(v, 2)}×`} />
      }
      readouts={
        <>
          <Readout label="x" value={x} decimals={1} />
          <Readout label="Slope of x² here (2·x)" value={2 * x} decimals={2} color={colors.ink3} />
          <Readout label="Slope of your curve" value={slope} decimals={2} color={colors.teal} big />
        </>
      }
    >
      <Stage x={[-3.2, 3.2]} y={[-0.8, 7]} aspect={16 / 10} compactAspect={1.05} xStep={1} yStep={1} label="The curve k times x squared with a point you can drag">
        {k !== 1 && <FunctionPlot f={(t) => t * t} color={colors.ink3} width={1.75} dashed="2 6" />}
        <FunctionPlot f={f} width={3.25} />
        <Line point={{ x: xs, y: y0 }} slope={slopeShown} color={colors.teal} width={2.25} dashed />
        {/* step triangle: one step right, then up by the slope (only when it fits on screen) */}
        {xs + 1 <= 3.2 && y0 + slopeShown <= 7 && y0 + slopeShown >= -0.8 && (
          <>
            <Segment from={{ x: xs, y: y0 }} to={{ x: xs + 1, y: y0 }} color={colors.ink3} width={1.75} />
            <Segment from={{ x: xs + 1, y: y0 }} to={{ x: xs + 1, y: y0 + slopeShown }} color={colors.teal} width={3.5} />
          </>
        )}
        {k !== 1 && Math.abs(ks - 1) > 0.05 && (
          <Label at={{ x: -2.55, y: 6.5 }} color={colors.ink3} size={13} anchor="middle">
            plain x²
          </Label>
        )}
        <Handle value={onCurve({ x, y: 0 })} shown={{ x: xs, y: y0 }} onChange={(v) => setX0(v.x)} constrain={onCurve} snap={0.1} step={0.1} bigStep={0.5} keyboard="x" label="Point on the curve" valueText={(v) => `x ${fmt(v.x, 1)}, slope ${fmt(2 * k * v.x)}`} />
      </Stage>
    </Playground>
  );
}
