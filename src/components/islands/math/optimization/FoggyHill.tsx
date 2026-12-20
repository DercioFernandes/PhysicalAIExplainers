/**
 * One idea: you don't need to see the whole hill. The tilt (slope) under your feet tells you
 * which way is downhill, and how steep it is. Fog on by default: only the ground near you shows.
 */
import { useState } from 'react';
import { FunctionPlot, Handle, Label, Playground, Segment, Stage, Toggle, Vector, colors, fmt, springs, useSpring } from '../../kit';
import { bowl1, bowl1d } from './lib';
import { Clip, Num } from './parts';

const X: [number, number] = [-0.5, 6.5];
const onCurve = (v: { x: number; y: number }) => {
  const x = Math.min(6.2, Math.max(-0.2, v.x));
  return { x, y: bowl1(x) };
};

export default function FoggyHill() {
  const [w, setW] = useState(0.8);
  const [fog, setFog] = useState(true);
  const ws = useSpring(w, springs.follow);
  const slope = bowl1d(w);
  const sShown = bowl1d(ws);
  const flat = Math.abs(slope) < 0.05;
  // The arrow on the floor points downhill; its length grows with the steepness (capped to fit).
  const arrowLen = Math.max(-2.2, Math.min(2.2, -0.3 * sShown));
  const FLOOR = -0.75;

  return (
    <Playground
      layout="side"
      explain={
        flat ? (
          <>
            The ground under your feet is <b>flat</b> here (slope <b>{fmt(slope)}</b>). No way is downhill. You are at the bottom!
          </>
        ) : (
          <>
            The ground here tilts <b>down to the {slope < 0 ? 'right' : 'left'}</b>, with a slope of <b>{fmt(slope)}</b>. So downhill is to the{' '}
            {slope < 0 ? 'right' : 'left'}: take a step that way. {Math.abs(slope) > 3 ? 'It is steep, so the bottom is probably still far.' : 'It is getting gentle, so the bottom is near.'}
          </>
        )
      }
      controls={<Toggle label="Fog (you only feel the ground under your feet)" checked={fog} onChange={setFog} />}
      readouts={
        <>
          <Num label="Slope under your feet" value={slope} color={colors.accent} big />
          <Num label="Height (the score)" value={bowl1(w)} />
        </>
      }
    >
      <Stage x={X} y={[-1.4, 10]} aspect={16 / 10} ticks={false} xLabel="where you stand" label="A valley in the fog with a walker you can drag along the ground">
        {fog ? (
          <>
            <FunctionPlot f={bowl1} color={colors.ink} domain={[ws - 1.5, ws - 0.75]} opacity={0.22} />
            <FunctionPlot f={bowl1} color={colors.ink} domain={[ws + 0.75, ws + 1.5]} opacity={0.22} />
            <FunctionPlot f={bowl1} color={colors.ink} domain={[ws - 0.8, ws + 0.8]} />
          </>
        ) : (
          <FunctionPlot f={bowl1} color={colors.ink} />
        )}
        {/* The tilt under your feet: a short straight piece touching the curve. */}
        <Clip>
          <Segment from={{ x: ws - 0.7, y: bowl1(ws) - 0.7 * sShown }} to={{ x: ws + 0.7, y: bowl1(ws) + 0.7 * sShown }} color={colors.teal} width={3} />
        </Clip>
        <Segment from={{ x: ws, y: bowl1(ws) }} to={{ x: ws, y: FLOOR }} color={colors.ink3} width={1.5} dashed />
        {Math.abs(arrowLen) > 0.08 && (
          <>
            <Vector from={{ x: ws, y: FLOOR }} to={{ x: ws + arrowLen, y: FLOOR }} animate={false} color={colors.accent} />
            <Label at={{ x: ws + arrowLen, y: FLOOR }} offset={[arrowLen > 0 ? 12 : -12, 0]} anchor={arrowLen > 0 ? 'start' : 'end'} color={colors.accent}>
              downhill
            </Label>
          </>
        )}
        {!fog && <Label at={{ x: 3, y: 0 }} offset={[0, -16]} color={colors.ink3}>bottom</Label>}
        <Handle
          value={{ x: w, y: bowl1(w) }}
          shown={{ x: ws, y: bowl1(ws) }}
          onChange={(v) => setW(v.x)}
          constrain={onCurve}
          snap={(v) => ({ x: Math.round(v.x * 20) / 20, y: v.y })}
          keyboard="x"
          step={0.05}
          bigStep={0.5}
          label="You, standing on the hill"
          valueText={(v) => `at ${fmt(v.x)}, slope ${fmt(bowl1d(v.x))}`}
        />
      </Stage>
    </Playground>
  );
}
