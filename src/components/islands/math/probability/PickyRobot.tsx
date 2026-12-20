/**
 * One idea: a robot policy can be a set of chances, and the robot ROLLS for its next move.
 * A "temperature" knob decides how bold it is: cold = always the favourite, hot = tries everything.
 * Chances come from scores with softmax: p_i = exp(score_i / T) / Σ exp(score_j / T).
 */
import { useEffect, useRef, useState } from 'react';
import { Button, Label, Playground, Readout, Slider, Stage, Vector, colors, fmt, springs, useSpringArray, useStage } from '../../kit';
import { mulberry32, pct } from './lib';

const MOVES = [
  { name: 'hard left', deg: 162 },
  { name: 'left', deg: 126 },
  { name: 'straight', deg: 90 },
  { name: 'right', deg: 54 },
  { name: 'hard right', deg: 18 },
];
/** How much the robot likes each move. Straight is bad: there is a box in the way. */
const SCORES = [0.2, 2.0, 0.4, 1.8, 0.1];
const ORIGIN = { x: 0, y: 0 };
const LEN = 5;

function softmax(t: number) {
  const e = SCORES.map((s) => Math.exp(s / t));
  const z = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / z);
}

function Box() {
  const st = useStage();
  const [l, t] = st.toPx(-0.6, 4.3);
  const [r, b] = st.toPx(0.6, 3.4);
  return <rect x={l} y={t} width={r - l} height={b - t} rx={8} fill={colors.ink3} fillOpacity={0.35} />;
}

function Bot() {
  const st = useStage();
  const [x, y] = st.toPx(0, 0);
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-15} y={-15} width={30} height={30} rx={9} fill={colors.ink} fillOpacity={0.88} />
      <circle cx={-5} cy={-5} r={3} fill={colors.canvas} />
      <circle cx={5} cy={-5} r={3} fill={colors.canvas} />
    </g>
  );
}

export default function PickyRobot() {
  const [temp, setTemp] = useState(0.6);
  const [counts, setCounts] = useState([0, 0, 0, 0, 0]);
  const [last, setLast] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  const rng = useRef(mulberry32(3));

  const p = softmax(temp);
  const lens = useSpringArray(p.map((v) => 0.75 + LEN * v), springs.gentle);
  const fav = p.indexOf(Math.max(...p));
  const total = counts.reduce((a, b) => a + b, 0);

  const pick = () => {
    const probs = softmax(temp);
    let u = rng.current();
    let k = 0;
    while (k < 4 && u >= probs[k]) {
      u -= probs[k];
      k++;
    }
    setCounts((c) => c.map((v, i) => (i === k ? v + 1 : v)));
    setLast(k);
  };
  const pickRef = useRef(pick);
  pickRef.current = pick;

  // "Pick 20" streams the picks one by one so you can watch them land.
  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => {
      pickRef.current();
      setLeft((l) => l - 1);
    }, 110);
    return () => clearTimeout(id);
  }, [left]);

  const changeTemp = (v: number) => {
    setTemp(v);
    setCounts([0, 0, 0, 0, 0]);
    setLast(null);
    setLeft(0);
  };

  const mood = temp < 0.35 ? 'Cold and careful' : temp < 1.2 ? 'Warm' : 'Hot and curious';

  return (
    <Playground
      layout="side"
      explain={
        <>
          {mood}: at temperature <b>{fmt(temp, 2)}</b> the robot picks <b>{MOVES[fav].name}</b> {pct(p[fav])} of the time, and drives straight into the box only{' '}
          <b>{pct(p[2], p[2] < 0.01 ? 1 : 0)}</b> of the time.
          {total > 0 && (
            <>
              {' '}
              In your <b>{total}</b> picks it went left or hard left <b>{counts[0] + counts[1]}</b> times and right or hard right <b>{counts[3] + counts[4]}</b> times.
            </>
          )}
        </>
      }
      controls={
        <>
          <Slider label="Temperature" value={temp} onChange={changeTemp} min={0.1} max={3} step={0.05} />
          <Button onClick={() => setLeft((l) => l + 20)}>Let it pick 20 moves</Button>
          <Button
            variant="quiet"
            onClick={() => {
              setCounts([0, 0, 0, 0, 0]);
              setLast(null);
              setLeft(0);
            }}
            disabled={total === 0}
          >
            Clear
          </Button>
        </>
      }
      readouts={
        <>
          <Readout label={`Favourite: ${MOVES[fav].name}`} value={p[fav]} color={colors.accent} />
          <Readout label="Straight ahead" value={p[2]} decimals={3} color={colors.teal} />
        </>
      }
    >
      <Stage x={[-5, 5]} y={[-0.7, 5.6]} aspect={1.45} compactAspect={1.1} grid={false} axes={false} ticks={false} label={`A robot choosing between five moves at temperature ${fmt(temp, 2)}`}>
        {(api) => (
          <>
            <Box />
            {MOVES.map((m, i) => {
              const a = (m.deg * Math.PI) / 180;
              const tip = { x: lens[i] * Math.cos(a), y: lens[i] * Math.sin(a) };
              const lr = Math.max(lens[i] + 0.55, 1.6);
              const labelAt = { x: lr * Math.cos(a), y: lr * Math.sin(a) };
              return (
                <g key={m.name}>
                  <Vector from={ORIGIN} to={tip} animate={false} color={i === last ? colors.teal : colors.accent} width={i === last ? 5 : 3.5} />
                  <Label at={labelAt} offset={[0, 0]} mono size={api.compact ? 12 : 14} color={colors.ink}>
                    {pct(p[i])}
                  </Label>
                  {total > 0 && (
                    <Label at={labelAt} offset={[0, 17]} size={api.compact ? 11 : 13} color={colors.teal} mono>
                      {`×${counts[i]}`}
                    </Label>
                  )}
                </g>
              );
            })}
            <Bot />
          </>
        )}
      </Stage>
    </Playground>
  );
}
