/**
 * Put it all together: a robot in a looped hallway (like a running track) with 20 spots and 3 doors
 * works out where it is (5 of the spots have doors). Going past spot 20 brings it back to spot 1.
 * Its belief (one bar per spot) is updated with Bayes' rule when it LOOKS (door or wall?)
 * and slides + blurs when it MOVES (wheels slip). This is a 1-D Bayes filter (histogram filter).
 */
import { useEffect, useRef, useState } from 'react';
import { Button, Handle, Label, Playground, Readout, Slider, Stage, Toggle, clamp, colors, fmt, springs, useSpring, useSpringArray, useStage } from '../../kit';
import { Bars, mulberry32, pct } from './lib';

const N = 20;
const DOORS = new Set([2, 3, 8, 13, 15]); // spots 3, 4, 9, 14 and 16
const MOTION = [
  { d: 0, p: 0.05 },
  { d: 1, p: 0.9 },
  { d: 2, p: 0.05 },
];
const UNIFORM = Array.from({ length: N }, () => 1 / N);
const START = 1;
const SEED = 21;
const XS = Array.from({ length: N }, (_, i) => i + 0.5);
const BAR_TOP = 4.4;

type Action = 'start' | 'look' | 'move' | 'drag';

function sense(b: number[], sawDoor: boolean, acc: number) {
  const post = b.map((v, i) => v * (DOORS.has(i) === sawDoor ? acc : 1 - acc));
  const z = post.reduce((a, c) => a + c, 0);
  return post.map((v) => v / z);
}

function predict(b: number[]) {
  const out = new Array(N).fill(0);
  b.forEach((v, i) => MOTION.forEach((m) => (out[(i + m.d) % N] += v * m.p)));
  return out;
}

function Hall({ real, compact }: { real: number; compact: boolean }) {
  const st = useStage();
  return (
    <g>
      {XS.map((x, i) => {
        const [l, t] = st.toPx(i + 0.06, -0.95);
        const [r, b] = st.toPx(i + 0.94, -2.35);
        const door = DOORS.has(i);
        return <rect key={i} x={l} y={t} width={r - l} height={b - t} rx={Math.min(7, (r - l) / 4)} fill={door ? colors.teal : colors.ink3} fillOpacity={door ? 0.6 : i === real ? 0.2 : 0.12} />;
      })}
      {XS.map((x, i) =>
        !compact || i === 0 || (i + 1) % 5 === 0 ? (
          <text key={`n${i}`} className="kit-label kit-label--mono" x={st.sx(x)} y={st.sy(-2.35) + 15} textAnchor="middle" fontSize={12} fill={colors.ink3}>
            {i + 1}
          </text>
        ) : null,
      )}
    </g>
  );
}

function Bot({ x }: { x: number }) {
  const st = useStage();
  const [px, py] = st.toPx(x, -1.65);
  const s = Math.min(30, st.unit.x * 0.9);
  return <rect x={px - s / 2} y={py - s / 2} width={s} height={s} rx={s * 0.3} fill={colors.ink} fillOpacity={0.9} />;
}

export default function Hallway() {
  const [belief, setBelief] = useState<number[]>(UNIFORM);
  // Unwrapped position (keeps counting past 20), so the robot glides off the right end and
  // reappears on the left instead of sliding back across the whole hallway.
  const [realU, setRealU] = useState(START);
  const real = ((realU % N) + N) % N;
  const [acc, setAcc] = useState(0.9);
  const [action, setAction] = useState<Action>('start');
  const [reading, setReading] = useState<boolean | null>(null);
  const [auto, setAuto] = useState(false);
  const [steps, setSteps] = useState(0);
  const rng = useRef(mulberry32(SEED));
  const phase = useRef<'move' | 'look'>('look');

  const best = belief.indexOf(Math.max(...belief));
  const maxB = belief[best];
  const shown = useSpringArray(belief, springs.gentle);
  const scale = useSpring(Math.max(0.16, maxB), springs.gentle);
  const realU_S = useSpring(realU, springs.gentle);
  const realS = ((realU_S % N) + N) % N;

  const look = () => {
    const atDoor = DOORS.has(real);
    const sawDoor = rng.current() < acc ? atDoor : !atDoor;
    setReading(sawDoor);
    setBelief((b) => sense(b, sawDoor, acc));
    setAction('look');
    setSteps((s) => s + 1);
  };
  const move = () => {
    const u = rng.current();
    const d = u < MOTION[0].p ? 0 : u < MOTION[0].p + MOTION[1].p ? 1 : 2;
    setRealU((r) => r + d);
    setBelief((b) => predict(b));
    setReading(null);
    setAction('move');
    setSteps((s) => s + 1);
  };
  const startOver = () => {
    rng.current = mulberry32(SEED);
    setBelief(UNIFORM);
    setRealU((r) => START + N * Math.floor(r / N));
    setReading(null);
    setAction('start');
    setAuto(false);
    setSteps(0);
    phase.current = 'look';
  };

  const tick = useRef(() => {});
  tick.current = () => {
    if (phase.current === 'look') look();
    else move();
    phase.current = phase.current === 'look' ? 'move' : 'look';
  };
  useEffect(() => {
    if (!auto) return;
    const id = setInterval(() => tick.current(), 850);
    return () => clearInterval(id);
  }, [auto]);

  const guessRight = best === real;
  const tied = belief.filter((b) => Math.abs(b - maxB) < 1e-9).length;
  const guessLine =
    tied > 1 ? (
      <>
        <b>{tied}</b> spots are tied for best guess, <b>{pct(maxB)}</b> each, so the robot can't tell them apart yet. It is really at spot <b>{real + 1}</b>.
      </>
    ) : (
    <>
      Best guess: spot <b>{best + 1}</b>, <b>{pct(maxB)}</b> sure. {guessRight ? <>It really is at spot <b>{real + 1}</b>: right!</> : <>It is really at spot <b>{real + 1}</b>.</>}
    </>
    );

  let explain;
  if (action === 'start')
    explain = (
      <>
        The robot has no idea where it is, so all <b>20</b> spots of the loop get the same <b>1 in 20</b> (5%). Press <b>Look</b>, then <b>Move right</b>, and repeat.
      </>
    );
  else if (action === 'look')
    explain = (
      <>
        The sensor said <b>{reading ? '“door”' : '“wall”'}</b>. Spots {reading ? 'in front of a door' : 'in front of a wall'} grew, the others shrank. {guessLine}
      </>
    );
  else if (action === 'move')
    explain = (
      <>
        The robot rolled right (its wheels slip, so maybe 0, 1 or 2 spots). The bars slid right and smeared out a little. {guessLine}
      </>
    );
  else
    explain = (
      <>
        You carried the robot to spot <b>{real + 1}</b> without telling it! Its belief still points at spot <b>{best + 1}</b>. Keep looking and moving: it will slowly notice.
      </>
    );

  return (
    <Playground
      layout="side"
      explain={explain}
      controls={
        <>
          <Button onClick={look} disabled={auto}>
            Look
          </Button>
          <Button variant="quiet" onClick={move} disabled={auto}>
            Move right
          </Button>
          <Toggle label="Run by itself" checked={auto} onChange={setAuto} />
          <Slider label="Sensor tells the truth" value={acc} onChange={setAcc} min={0.55} max={0.95} step={0.05} format={(v) => `${Math.round(v * 100)} in 100`} color={colors.teal} />
          <Button variant="quiet" onClick={startOver}>
            Start over
          </Button>
        </>
      }
      readouts={
        <>
          <Readout label="Best guess" value={tied === 1 ? best + 1 : null} decimals={0} color={colors.accent} format={(v) => `spot ${Math.round(v)}`} fallback={tied >= N ? 'no idea yet' : `${tied} tied`} />
          <Readout label="How sure" value={maxB * 100} decimals={0} format={(v) => `${Math.round(v)}%`} color={colors.accent} />
          <Readout label="Steps" value={steps} decimals={0} />
        </>
      }
    >
      <Stage x={[0, N]} y={[-2.9, 5]} aspect={16 / 9} compactAspect={1.05} grid={false} axes={false} ticks={false} padding={8} label={`Hallway with 20 spots. The robot is at spot ${real + 1}; it believes spot ${best + 1}, ${pct(maxB)} sure.`}>
        {(api) => (
          <>
            <Bars xs={XS} heights={shown.map((v) => (v / scale) * BAR_TOP * 0.92)} width={0.74} color={colors.accent} opacity={0.78} highlight={tied === 1 ? best : null} highlightColor={colors.accent} />
            {tied === 1 && (
              <Label at={{ x: best + 0.5, y: (shown[best] / scale) * BAR_TOP * 0.92 }} offset={[0, -12]} mono size={13} color={colors.accent}>
                {pct(maxB)}
              </Label>
            )}
            <Hall real={real} compact={api.compact} />
            <Bot x={realS + 0.5} />
            {reading !== null && (
              <Label at={{ x: realS + 0.5, y: -0.55 }} size={api.compact ? 12 : 14} color={colors.teal}>
                {reading ? 'door!' : 'wall'}
              </Label>
            )}
            <Handle
              value={{ x: real + 0.5, y: -1.65 }}
              shown={{ x: realS + 0.5, y: -1.65 }}
              onChange={(v) => {
                const i = clamp(Math.round(v.x - 0.5), 0, N - 1);
                if (i !== real) {
                  setRealU(i + N * Math.floor(realU / N));
                  setAction('drag');
                  setReading(null);
                }
              }}
              constrain={(v) => ({ x: clamp(Math.round(v.x - 0.5), 0, N - 1) + 0.5, y: -1.65 })}
              keyboard="x"
              step={1}
              bigStep={5}
              color={colors.ink}
              hint={false}
              label="The real robot (drag to carry it somewhere else)"
              valueText={(v) => `spot ${Math.round(v.x + 0.5)}`}
            />
          </>
        )}
      </Stage>
      <span className="visually-hidden">{`Belief: ${belief.map((b, i) => `spot ${i + 1} ${fmt(b * 100, 0)}%`).join(', ')}`}</span>
    </Playground>
  );
}
