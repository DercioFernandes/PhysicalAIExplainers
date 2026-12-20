/**
 * One idea: with a few rolls the bars are lumpy; with many rolls each face settles near 1 in 6
 * (the law of large numbers). The reader rolls 1, 10 or 100 at a time, or lets it keep rolling.
 */
import { useEffect, useRef, useState } from 'react';
import { Button, Label, Playground, Readout, Segment, Stage, Toggle, colors, fmt, springs, useSpring, useSpringArray } from '../../kit';
import { Bars, DieFace, mulberry32 } from './lib';

const START_SEED = 12;
const START_ROLLS = 12;
const FACES = [1, 2, 3, 4, 5, 6];

function rollMany(rng: () => number, counts: number[], k: number): { counts: number[]; last: number } {
  const c = [...counts];
  let last = 0;
  for (let i = 0; i < k; i++) {
    last = Math.floor(rng() * 6);
    c[last]++;
  }
  return { counts: c, last };
}

function initial(seed: number) {
  const rng = mulberry32(seed);
  const r = rollMany(rng, [0, 0, 0, 0, 0, 0], START_ROLLS);
  return { rng, ...r };
}

export default function DiceRolls() {
  const seed = useRef(START_SEED);
  const first = useRef(initial(START_SEED));
  const rng = useRef(first.current.rng);
  const [counts, setCounts] = useState<number[]>(first.current.counts);
  const [last, setLast] = useState<number | null>(first.current.last);
  const [auto, setAuto] = useState(false);

  const total = counts.reduce((a, b) => a + b, 0);
  const fracs = counts.map((c) => (total ? c / total : 0));
  const shown = useSpringArray(fracs, springs.gentle);
  const yTop = useSpring(Math.max(0.36, Math.max(...fracs) * 1.18), springs.gentle);
  const gap = Math.max(...fracs.map((f) => Math.abs(f - 1 / 6)));

  const roll = (k: number) => {
    const r = rollMany(rng.current, counts, k);
    setCounts(r.counts);
    setLast(r.last);
  };
  const rollRef = useRef(roll);
  rollRef.current = roll;

  useEffect(() => {
    if (!auto) return;
    const id = setInterval(() => {
      const t = rollRef.current;
      t(1);
    }, 90);
    return () => clearInterval(id);
  }, [auto]);

  const startOver = () => {
    seed.current += 1;
    rng.current = mulberry32(seed.current);
    setCounts([0, 0, 0, 0, 0, 0]);
    setLast(null);
    setAuto(false);
  };

  const sixes = counts[5];
  const oneIn = sixes > 0 ? Math.round(total / sixes) : null;

  return (
    <Playground
      explain={
        total === 0 ? (
          <>No rolls yet. Every face should get about 1 in 6 of the rolls. Press a button and see.</>
        ) : (
          <>
            You rolled <b>{total}</b> {total === 1 ? 'time' : 'times'}; a 6 came up <b>{sixes}</b> {sixes === 1 ? 'time' : 'times'}
            {oneIn !== null ? (
              <>
                , about <b>1 in {oneIn}</b>
              </>
            ) : null}
            . {total < 60 ? 'With so few rolls, the bars are still lumpy.' : total < 600 ? 'The bars are getting closer to the dashed 1 in 6 line.' : 'With this many rolls, every bar hugs the 1 in 6 line.'}
          </>
        )
      }
      controls={
        <>
          <Button onClick={() => roll(1)}>Roll once</Button>
          <Button variant="quiet" onClick={() => roll(10)}>
            Roll 10
          </Button>
          <Button variant="quiet" onClick={() => roll(100)}>
            Roll 100
          </Button>
          <Toggle label="Keep rolling" checked={auto} onChange={setAuto} />
          <Button variant="quiet" onClick={startOver}>
            Start over
          </Button>
        </>
      }
      readouts={
        <>
          <Readout label="Rolls" value={total} decimals={0} />
          <Readout label="Share of 6s" value={total ? sixes / total : null} decimals={3} color={colors.accent} />
          <Readout label="Biggest miss from 1 in 6" value={total ? gap : null} decimals={3} color={colors.teal} />
        </>
      }
    >
      <Stage x={[0.35, 6.65]} y={[0, yTop]} aspect={16 / 8} compactAspect={1.15} xStep={10} yStep={yTop > 0.6 ? 0.2 : 0.1} axes={false} padding={{ left: 48, bottom: 40, top: 16, right: 12 }} label={`Bar chart of ${total} dice rolls`}>
        {(api) => (
          <>
            <Bars xs={FACES} heights={shown} width={0.62} highlight={last} color={colors.accent} opacity={0.8} />
            <Segment from={{ x: 0.35, y: 1 / 6 }} to={{ x: 6.65, y: 1 / 6 }} color={colors.ink} dashed width={1.75} />
            <Label at={{ x: 6.6, y: 1 / 6 }} offset={[0, -12]} anchor="end" color={colors.ink} size={13}>
              <tspan className="kit-label--mono">1</tspan> in <tspan className="kit-label--mono">6</tspan>
            </Label>
            {FACES.map((f, i) => (
              <DieFace key={f} x={f} y={api.fromPx(0, api.plot.bottom + 21).y} value={f} size={api.compact ? 20 : 24} fill={i === last ? colors.accentSoft : colors.canvas} />
            ))}
            {FACES.map((f, i) =>
              total > 0 && !api.compact ? (
                <Label key={`c${f}`} at={{ x: f, y: Math.max(0, shown[i]) }} offset={[0, -12]} mono size={13} color={colors.ink2}>
                  {counts[i]}
                </Label>
              ) : null,
            )}
          </>
        )}
      </Stage>
      <span className="visually-hidden">{`Counts: ${counts.map((c, i) => `${i + 1}: ${c}`).join(', ')}. Share of 6s ${fmt(total ? sixes / total : 0, 3)}.`}</span>
    </Playground>
  );
}
