/**
 * One idea: add up several dice and the totals pile into a bell, even though one die is flat.
 * (The central limit theorem, gently.) The bars are EXACT: we count every way the dice can land.
 */
import { useMemo, useRef, useState } from 'react';
import { Button, FunctionPlot, Label, Playground, Readout, Slider, Stage, Toggle, colors, fmt, springs, useSpring, useSpringArray } from '../../kit';
import { Bars, mulberry32, normalPdf, pct } from './lib';

const N_MAX = 8;
const TOTALS = Array.from({ length: 6 * N_MAX }, (_, i) => i + 1);

/** ways[n][s] = number of ways n dice can add up to s. */
const WAYS: number[][] = (() => {
  const out: number[][] = [[1]];
  for (let n = 1; n <= N_MAX; n++) {
    const prev = out[n - 1];
    const cur = new Array(6 * n + 1).fill(0);
    for (let s = 0; s < prev.length; s++) for (let f = 1; f <= 6; f++) if (prev[s]) cur[s + f] += prev[s];
    out.push(cur);
  }
  return out;
})();

const andList = (xs: number[]) => (xs.length === 1 ? String(xs[0]) : `${xs[0]} and ${xs[1]}`);

export default function DiceSum() {
  const [n, setN] = useState(3);
  const [bell, setBell] = useState(false);
  const [roll, setRoll] = useState<number[] | null>(null);
  const rng = useRef(mulberry32(7));

  const all = Math.pow(6, n);
  const probs = useMemo(() => TOTALS.map((s) => (WAYS[n][s] ?? 0) / all), [n, all]);
  const maxWays = Math.max(...WAYS[n]);
  const modes = TOTALS.filter((s) => WAYS[n][s] === maxWays);

  const shown = useSpringArray(probs, springs.gentle);
  const x0 = useSpring(n - 0.8, springs.gentle);
  const x1 = useSpring(6 * n + 0.8, springs.gentle);
  const yTop = useSpring((maxWays / all) * 1.22, springs.gentle);
  const nShown = useSpring(n, springs.gentle);

  const rollTotal = roll ? roll.reduce((a, b) => a + b, 0) : null;
  const doRoll = () => {
    const r = Array.from({ length: n }, () => 1 + Math.floor(rng.current() * 6));
    setRoll(r);
  };

  return (
    <Playground
      explain={
        n === 1 ? (
          <>
            With <b>1</b> die, every total from 1 to 6 is equally likely: <b>1 way out of 6</b> each. Flat, no bell.
          </>
        ) : (
          <>
            With <b>{n}</b> dice the total can be anything from <b>{n}</b> to <b>{6 * n}</b>. The most likely {modes.length > 1 ? 'totals are' : 'total is'} <b>{andList(modes)}</b>:{' '}
            <b>{maxWays}</b> ways out of <b>{all}</b>{modes.length > 1 ? ' each' : ''} ({pct(maxWays / all, 1)}). Totals at the ends happen just <b>1</b> way each.
          </>
        )
      }
      controls={
        <>
          <Slider label="Number of dice" value={n} onChange={(v) => { setN(v); setRoll(null); }} min={1} max={N_MAX} step={1} />
          <Button variant="quiet" onClick={doRoll}>
            Roll them
          </Button>
          <Toggle label="Show the bell" checked={bell} onChange={setBell} color={colors.ink} />
        </>
      }
      readouts={
        <>
          <Readout label="Ways the dice can land" value={all} decimals={0} />
          <Readout label="Chance of the top total" value={maxWays / all} decimals={3} color={colors.accent} />
          <Readout label="Your roll" value={rollTotal} decimals={0} color={colors.teal} fallback="not yet" />
        </>
      }
    >
      <Stage x={[x0, x1]} y={[0, yTop]} aspect={16 / 8} compactAspect={1.15} xStep={nShown > 4.5 ? 5 : nShown > 1.5 ? 2 : 1} yStep={yTop > 0.12 ? 0.05 : 0.02} label={`Chances of each total when adding ${n} dice`}>
        <Bars xs={TOTALS} heights={shown} width={0.78} highlight={rollTotal !== null ? rollTotal - 1 : null} color={colors.accent} opacity={0.75} />
        {bell && n > 1 && <FunctionPlot f={(x) => normalPdf(x, 3.5 * n, Math.sqrt((n * 35) / 12))} color={colors.ink} width={2.5} />}
        {roll && rollTotal !== null && (
          <Label at={{ x: rollTotal, y: probs[rollTotal - 1] }} offset={[0, -16]} color={colors.teal} size={14} mono>
            {roll.join(' + ')} = {rollTotal}
          </Label>
        )}
      </Stage>
      <span className="visually-hidden">{`Most likely total ${andList(modes)}, chance ${fmt(maxWays / all, 3)}.`}</span>
    </Playground>
  );
}
