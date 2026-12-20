/**
 * TangentDemo: the slope of a curve at one point, built with the widget kit.
 * (A port of math/DerivativeExplorer's core: curve + draggable point + live tangent + secant with an h slider.)
 *
 * The idea a reader should discover by moving one thing: slide the second dot closer (shrink h)
 * and the dashed "guess" line turns into the real tangent.
 */
import { useState } from 'react';
import {
  Button,
  FunctionPlot,
  Handle,
  Line,
  Playground,
  Point,
  Readout,
  Segmented,
  Slider,
  Stage,
  Toggle,
  clamp,
  colors,
  fmt,
  lerp,
  springs,
  useMorph,
  useSpring,
} from '../index';

interface Fn {
  f: (x: number) => number;
  /** Exact slope; null where there is no single slope (a kink). */
  df: (x: number) => number | null;
}

const FNS: Record<'wave' | 'cubic' | 'relu', Fn & { label: string }> = {
  wave: { label: 'Wave', f: (x) => Math.sin(x) + 0.3 * x, df: (x) => Math.cos(x) + 0.3 },
  cubic: { label: 'Hill and valley', f: (x) => (x * x * x) / 10 - x, df: (x) => (3 * x * x) / 10 - 1 },
  relu: { label: 'Bend', f: (x) => Math.max(0, x) - 1, df: (x) => (Math.abs(x) < 1e-9 ? null : x > 0 ? 1 : 0) },
};
type Key = keyof typeof FNS;

/** Blend two functions (used while the curve morphs from one shape to the next). */
const mix = (a: Fn, b: Fn, t: number): Fn => ({
  f: (x) => lerp(a.f(x), b.f(x), t),
  df: (x) => {
    const da = a.df(x);
    const db = b.df(x);
    return da === null || db === null ? (t < 0.5 ? da : db) : lerp(da, db, t);
  },
});

/** Slider position s ∈ [0, 1] → gap h on a log scale: s = 0 gives h = 2, s = 1 gives h = 0.01. */
const sToH = (s: number) => 2 * Math.pow(10, -Math.log10(200) * s);
const X_LIM = 3.5;

export default function TangentDemo() {
  const [key, setKey] = useState<Key>('wave');
  const [x0, setX0] = useState(1);
  const [s, setS] = useState(0.12);
  const [gliding, setGliding] = useState(false);
  const [showSlope, setShowSlope] = useState(false);

  const fn = FNS[key];
  // Everything is drawn from smooth versions of the state, so the dot, the curve and both lines move as one.
  const m = useMorph<Fn>(fn, { mix });
  const g = m.t >= 1 ? m.to : mix(m.from, m.to, m.t);
  const xs = useSpring(x0, springs.follow);
  const sShown = useSpring(s, gliding ? springs.slow : { immediate: true });
  const h = sToH(sShown);

  const y0 = g.f(xs);
  const slope = g.df(xs);
  const x1 = xs + h;
  const y1 = g.f(x1);
  const guess = (y1 - y0) / h;

  // Exact numbers (from the real state, not the animation) for readouts and the sentence.
  const realSlope = fn.df(x0);
  const realGuess = (fn.f(x0 + sToH(s)) - fn.f(x0)) / sToH(s);
  const miss = realSlope === null ? null : Math.abs(realGuess - realSlope);

  const onCurve = (v: { x: number; y: number }) => {
    const x = clamp(v.x, -X_LIM, X_LIM);
    return { x, y: fn.f(x) };
  };

  const trend =
    realSlope === null
      ? 'has a sharp bend, so there is no single slope'
      : Math.abs(realSlope) < 0.02
        ? 'is flat for a moment'
        : realSlope > 0
          ? 'climbs'
          : 'falls';

  return (
    <Playground
      explain={
        realSlope === null ? (
          <>
            At <b>x = {fmt(x0)}</b> the curve {trend}: just left of it the slope is <b>0</b>, just right it is <b>1</b>.
          </>
        ) : (
          <>
            At <b>x = {fmt(x0)}</b> the curve {trend}
            {Math.abs(realSlope) >= 0.02 && (
              <>
                {' '}
                <b>{fmt(Math.abs(realSlope))}</b> for each step right
              </>
            )}
            . The dashed guess, using a second dot <b>{fmt(sToH(s), sToH(s) < 0.1 ? 3 : 2)}</b> away, is off by <b>{fmt(miss!, 3)}</b>.
          </>
        )
      }
      controls={
        <>
          <Segmented<Key>
            label="Curve"
            value={key}
            onChange={setKey}
            options={(Object.keys(FNS) as Key[]).map((k) => ({ value: k, label: FNS[k].label }))}
          />
          <Slider
            label={
              <>
                Gap <i>h</i> to the second dot
              </>
            }
            value={sShown}
            onChange={(v) => {
              setGliding(false);
              setS(v);
            }}
            min={0}
            max={1}
            step={0.005}
            color={colors.teal}
            format={(v) => fmt(sToH(v), sToH(v) < 0.1 ? 3 : 2)}
          />
          <Button
            variant="quiet"
            onClick={() => {
              setGliding(true);
              setS(1);
            }}
          >
            Shrink h slowly
          </Button>
          <Toggle label="Show the slope curve" checked={showSlope} onChange={setShowSlope} color={colors.ink3} />
        </>
      }
      readouts={
        <>
          <Readout label="Height" value={fn.f(x0)} />
          <Readout label="Real slope" value={realSlope} color={colors.accent} fallback="none here" />
          <Readout label="Dashed guess" value={realGuess} color={colors.teal} />
        </>
      }
    >
      <Stage x={[-4, 4]} y={[-2.6, 2.6]} aspect={16 / 9} label={`A curve with a draggable point at x ${fmt(x0)}`}>
        {showSlope && (
          <FunctionPlot f={(x) => g.df(x) ?? NaN} color={colors.ink3} width={2} dashed="1 6" samples={240} />
        )}
        <FunctionPlot f={g.f} color={colors.ink} />
        <Line point={{ x: xs, y: y0 }} slope={guess} color={colors.teal} width={2} dashed />
        {slope !== null && <Line point={{ x: xs, y: y0 }} slope={slope} color={colors.accent} width={3} />}
        {/* The guess's second dot. */}
        <Point at={{ x: x1, y: y1 }} color={colors.teal} hollow r={5.5} />
        <Handle
          value={{ x: x0, y: fn.f(x0) }}
          shown={{ x: xs, y: y0 }}
          onChange={(v) => setX0(v.x)}
          constrain={onCurve}
          snap={0.05}
          keyboard="x"
          step={0.05}
          bigStep={0.5}
          label="Point on the curve"
          valueText={(v) => `x ${fmt(v.x)}, height ${fmt(v.y)}`}
        />
      </Stage>
    </Playground>
  );
}
