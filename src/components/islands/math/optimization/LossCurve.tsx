/**
 * One idea: every setting of the knob gives one "how wrong" score. Try settings and each try
 * leaves a dot on the right; enough dots and you see a curve with a bottom. That curve is the loss.
 */
import { useState } from 'react';
import { Button, FunctionPlot, Handle, Line, Playground, Point, Segment, Stage, Toggle, colors, fmt, springs, useSpring } from '../../kit';
import { SENSOR, SENSOR_BEST, sensorLoss } from './lib';
import { Clip, Num } from './parts';

const R = 3.6; // the handle rides on a circle of this radius around the origin
const W_MAX = 4;
const toTip = (w: number) => {
  const a = Math.atan(w);
  return { x: R * Math.cos(a), y: R * Math.sin(a) };
};
const snapW = (w: number) => Math.round(Math.min(W_MAX, Math.max(0, w)) * 20) / 20;

export default function LossCurve() {
  const [w, setW] = useState(1);
  const [tried, setTried] = useState<number[]>([1]);
  const [curve, setCurve] = useState(false);
  const ws = useSpring(w, springs.follow);
  const loss = sensorLoss(w);
  const best = Math.abs(w - SENSOR_BEST) < 0.035;

  const set = (nw: number) => {
    setW(nw);
    setTried((t) => (t.includes(nw) ? t : [...t, nw]));
  };
  const onArc = (v: { x: number; y: number }) => toTip(snapW(v.x > 1e-6 ? v.y / v.x : W_MAX));

  return (
    <Playground
      explain={
        best ? (
          <>
            You found the bottom. A tilt of <b>{fmt(w)}</b> scores <b>{fmt(loss, 3)}</b>, lower than any other tilt. Every other dot on the right sits
            higher.
          </>
        ) : (
          <>
            A tilt of <b>{fmt(w)}</b> scores <b>{fmt(loss, 2)}</b>. You have tried <b>{tried.length}</b> {tried.length === 1 ? 'tilt' : 'tilts'}.{' '}
            {tried.length < 5 ? 'Drag the dot to try more, and watch the right side.' : 'Lower dots are better: which tilt sits at the very bottom?'}
          </>
        )
      }
      controls={
        <div className="opt-row">
          <Toggle label="Show every tilt at once" checked={curve} onChange={setCurve} />
          <Button
            variant="quiet"
            onClick={() => {
              setW(1);
              setTried([1]);
              setCurve(false);
            }}
          >
            Start over
          </Button>
        </div>
      }
      readouts={
        <>
          <Num label="Tilt (metres read per real metre)" value={w} color={colors.accent} />
          <Num label="Score: average squared miss" value={loss} decimals={loss < 0.1 ? 3 : 2} color={colors.teal} big />
        </>
      }
    >
      <div className="opt-two">
        <div>
          <Stage x={[0, 4]} y={[0, 8]} aspect={0.95} compactAspect={1.05} xLabel="real metres" yLabel="sensor reads" label="Three sensor readings and a line you tilt from the corner">
            <Clip>
              {SENSOR.map((p, i) => (
                <Segment key={i} from={p} to={{ x: p.x, y: ws * p.x }} color={colors.teal} width={3} />
              ))}
            </Clip>
            <Line point={{ x: 0, y: 0 }} slope={ws} color={colors.accent} width={3} />
            {SENSOR.map((p, i) => (
              <Point key={i} at={p} r={6} />
            ))}
            <Handle
              value={toTip(w)}
              shown={toTip(ws)}
              onChange={(v) => set(snapW(v.y / Math.max(1e-6, v.x)))}
              constrain={onArc}
              step={0.15}
              label="Tilt of the line"
              valueText={() => `tilt ${fmt(w)}, score ${fmt(loss)}`}
            />
          </Stage>
          <p className="opt-two__cap">Tilt the line.</p>
        </div>
        <div>
          <Stage x={[0, W_MAX]} y={[0, 20]} aspect={0.95} compactAspect={1.05} xLabel="tilt" yLabel="score" label="Each tilt you try leaves a dot at its score">
            {curve && <FunctionPlot f={sensorLoss} color={colors.ink3} width={2} />}
            {tried.map((t) => (
              <Point key={t} at={{ x: t, y: sensorLoss(t) }} r={4} color={colors.ink3} />
            ))}
            <Segment from={{ x: ws, y: 0 }} to={{ x: ws, y: sensorLoss(ws) }} color={colors.teal} width={2} dashed />
            <Point at={{ x: ws, y: sensorLoss(ws) }} r={8} color={colors.accent} />
          </Stage>
          <p className="opt-two__cap">Each try leaves a dot: its height is the score.</p>
        </div>
      </div>
    </Playground>
  );
}
