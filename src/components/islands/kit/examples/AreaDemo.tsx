/**
 * AreaDemo: "how much space is under the curve?" Kit demo for:
 * FunctionPlot morphing (Segmented), Area, two Handles constrained to the floor, Label,
 * Equation (KaTeX), Readout, Button, Playground side layout.
 */
import { useState } from 'react';
import { Area, Button, FunctionPlot, Handle, Label, Playground, Readout, Segmented, Stage, colors, fmt, springs, useSpring } from '../index';
import Equation from '../Equation';

const FNS = {
  line: { label: 'Ramp', tex: String.raw`f(x) = \tfrac{1}{2}x + \tfrac{1}{2}`, f: (x: number) => 0.5 * x + 0.5 },
  bowl: { label: 'Bowl', tex: String.raw`f(x) = \tfrac{1}{4}(x-3)^2 + \tfrac{1}{2}`, f: (x: number) => 0.25 * (x - 3) ** 2 + 0.5 },
  wave: { label: 'Wave', tex: String.raw`f(x) = 1.6 + \sin(1.4x)`, f: (x: number) => 1.6 + Math.sin(1.4 * x) },
};
type Key = keyof typeof FNS;

/** Simpson's rule: add up thin slices. */
function integrate(f: (x: number) => number, a: number, b: number, n = 200) {
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
  return (s * h) / 3;
}

const START = { a: 1, b: 4 };
const onFloor = (v: { x: number; y: number }) => ({ x: Math.min(6, Math.max(0, v.x)), y: 0 });

export default function AreaDemo() {
  const [key, setKey] = useState<Key>('wave');
  const [a, setA] = useState(START.a);
  const [b, setB] = useState(START.b);
  const as = useSpring(a, springs.follow);
  const bs = useSpring(b, springs.follow);
  const fn = FNS[key];
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const area = integrate(fn.f, lo, hi);
  const mid = (as + bs) / 2;

  return (
    <Playground
      layout="side"
      explain={
        <>
          The shaded patch from <b>{fmt(lo)}</b> to <b>{fmt(hi)}</b> covers about <b>{fmt(area, 1)}</b> grid squares. Drag the two
          dots on the floor to change where it starts and stops.
        </>
      }
      controls={
        <>
          <Segmented label="Curve" value={key} onChange={setKey} options={(Object.keys(FNS) as Key[]).map((k) => ({ value: k, label: FNS[k].label }))} />
          <Equation tex={fn.tex} />
          <Button
            variant="primary"
            onClick={() => {
              setA(START.a);
              setB(START.b);
            }}
          >
            Reset
          </Button>
        </>
      }
      readouts={
        <>
          <Readout label="Width" value={hi - lo} />
          <Readout label="Area" value={area} color={colors.accent} big />
        </>
      }
    >
      <Stage x={[-0.5, 6.5]} y={[-0.6, 4]} aspect={16 / 10} label="A curve with a shaded area between two draggable edges">
        <Area f={fn.f} a={as} b={bs} />
        <FunctionPlot f={fn.f} morphKey={key} />
        {Math.abs(bs - as) > 0.6 && (
          <Label at={{ x: mid, y: Math.max(0.35, fn.f(mid) / 2) }} color={colors.accent} mono>
            {fmt(area, 1)}
          </Label>
        )}
        <Handle value={{ x: a, y: 0 }} shown={{ x: as, y: 0 }} onChange={(v) => setA(v.x)} constrain={onFloor} snap={0.25} keyboard="x" label="Left edge" valueText={(v) => `starts at ${fmt(v.x)}`} />
        <Handle value={{ x: b, y: 0 }} shown={{ x: bs, y: 0 }} onChange={(v) => setB(v.x)} constrain={onFloor} snap={0.25} keyboard="x" label="Right edge" valueText={(v) => `stops at ${fmt(v.x)}`} />
      </Stage>
    </Playground>
  );
}
