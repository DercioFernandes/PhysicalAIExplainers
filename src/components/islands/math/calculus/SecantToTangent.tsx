/**
 * One idea: shrink the time window and the average speed turns into the speed at one instant
 * (the dashed "guess" line swings onto the curve's steepness at that point).
 */
import { useState } from 'react';
import { Button, FunctionPlot, Handle, Line, Playground, Point, Readout, Slider, Stage, Toggle, colors, fmt, springs, useSpring } from '../../kit';
import type { Vec2 } from '../../kit';
import { TRIP, dist, secs, speed } from './shared';

/** Slider position s ∈ [0, 1] → window h on a log scale: 0 → 2 s, 1 → 0.001 s. */
const sToH = (s: number) => 2 * Math.pow(10, -Math.log10(2000) * s);
const hText = (h: number) => (h >= 0.995 ? fmt(h, 1) : h >= 0.095 ? fmt(h, 2) : fmt(h, 3));
const onTrip = (v: Vec2): Vec2 => {
  const t = Math.min(6, Math.max(0.5, v.x));
  return { x: t, y: dist(t) };
};

export default function SecantToTangent() {
  const [t0, setT0] = useState(3);
  const [s, setS] = useState(0);
  const [gliding, setGliding] = useState(false);
  const [showReal, setShowReal] = useState(true);

  const ts = useSpring(t0, springs.follow);
  const sShown = useSpring(s, gliding ? springs.slow : { immediate: true });
  const h = sToH(sShown);

  // Drawing (smooth)
  const p0 = { x: ts, y: dist(ts) };
  const p1 = { x: ts + h, y: dist(ts + h) };
  const guessShown = (p1.y - p0.y) / h;

  // Numbers (exact)
  const hReal = sToH(s);
  const guess = (dist(t0 + hReal) - dist(t0)) / hReal;
  const real = speed(t0);
  const miss = Math.abs(guess - real);

  return (
    <Playground
      explain={
        <>
          Looking at the next <b>{hText(hReal)} s</b> after {secs(t0)} s, the average speed is <b>{fmt(guess, 3)} m/s</b>. The
          speedometer at exactly {secs(t0)} s reads <b>{fmt(real, 3)} m/s</b>.{' '}
          {miss < 0.0005 ? <>They now agree to three decimals.</> : <>The gap between them is <b>{fmt(miss, 3)}</b>. Shrink the window to close it.</>}
        </>
      }
      controls={
        <>
          <Slider
            label="Time window"
            value={sShown}
            onChange={(v) => {
              setGliding(false);
              setS(v);
            }}
            min={0}
            max={1}
            step={0.005}
            color={colors.teal}
            format={(v) => `${hText(sToH(v))} s`}
            valueText={(v) => `${hText(sToH(v))} seconds`}
          />
          <Button
            variant="quiet"
            onClick={() => {
              setGliding(true);
              setS(s > 0.5 ? 0 : 1);
            }}
          >
            {s > 0.5 ? 'Widen it again' : 'Shrink it slowly'}
          </Button>
          <Toggle label="Show the speedometer line" checked={showReal} onChange={setShowReal} />
        </>
      }
      readouts={
        <>
          <Readout label="Average over the window" value={guess} decimals={3} units="m/s" color={colors.teal} />
          <Readout label="Speedometer right now" value={real} decimals={3} units="m/s" color={colors.accent} />
        </>
      }
    >
      <Stage x={[-0.4, 8.6]} y={[-0.6, 8.8]} aspect={16 / 9} compactAspect={1.1} xStep={1} yStep={2} xLabel="time (s)" yLabel="distance (m)" label="The trip graph with a shrinking time window">
        <FunctionPlot f={dist} domain={[0, TRIP]} />
        {showReal && <Line point={p0} slope={speed(ts)} color={colors.accent} width={3} />}
        <Line point={p0} slope={guessShown} color={colors.teal} width={2.25} dashed />
        <Point at={p1} color={colors.teal} hollow r={6} />
        <Handle value={onTrip({ x: t0, y: 0 })} shown={p0} onChange={(v) => setT0(v.x)} constrain={onTrip} snap={0.1} step={0.1} bigStep={1} keyboard="x" label="The moment we ask about" valueText={(v) => `${fmt(v.x, 1)} seconds`} />
      </Stage>
    </Playground>
  );
}
