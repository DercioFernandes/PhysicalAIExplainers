/**
 * One idea: a chance is just counting. 3 teal marbles out of 10 means a 3 in 10 chance of teal.
 * The reader changes how many of each colour are in the bag and draws marbles that fly into a tray.
 */
import { useEffect, useRef, useState } from 'react';
import { Button, Label, Playground, Readout, Slider, Stage, colors, fmt, springs, useSpring2D, useStage } from '../../kit';
import { Disc, mulberry32, usePop } from './lib';

type Colour = 'teal' | 'blue';
interface Draw {
  id: number;
  colour: Colour;
  delay: number;
}

const MAX_EACH = 10;
const TRAY = 24;
const SEED = 11;
const MOUTH = { x: 3.5, y: 8.6 };
const fill = (c: Colour) => (c === 'teal' ? colors.accent : colors.teal);

/** A fixed, mixed-looking order for the marbles inside the bag (so the colours are not sorted). */
const RANK: Record<string, number> = {};
for (let i = 0; i < MAX_EACH; i++) {
  RANK[`t${i}`] = (i * 0.618 + 0.11) % 1;
  RANK[`b${i}`] = (i * 0.618 + 0.42) % 1;
}

function useRadius() {
  const st = useStage();
  return Math.min(st.unit.x, st.unit.y) * 0.46;
}

function BagMarble({ x, y, colour }: { x: number; y: number; colour: Colour }) {
  const p = useSpring2D({ x, y }, springs.gentle);
  const pop = usePop();
  const r = useRadius();
  return <Disc x={p.x} y={p.y} r={r * pop} fill={fill(colour)} stroke={colors.canvas} strokeWidth={2} />;
}

function FlyMarble({ x, y, colour, delay }: { x: number; y: number; colour: Colour; delay: number }) {
  const [go, setGo] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setGo(true), 30 + delay);
    return () => clearTimeout(t);
  }, [delay]);
  const p = useSpring2D(go ? { x, y } : MOUTH, springs.gentle);
  const r = useRadius();
  if (!go) return null;
  return <Disc x={p.x} y={p.y} r={r * 0.9} fill={fill(colour)} stroke={colors.canvas} strokeWidth={2} />;
}

function Jar() {
  const st = useStage();
  const [l, t] = st.toPx(0.5, 7.9);
  const [r, b] = st.toPx(6.5, 0.3);
  const [nl] = st.toPx(2.3, 0);
  const [nr] = st.toPx(4.7, 0);
  const [, top] = st.toPx(0, 9.2);
  const rad = Math.min(28, (r - l) / 6);
  // A soft jar: rounded body, a narrower neck at the top.
  const d = `M${nl},${top} V${t - 4} Q${nl},${t} ${nl - 8},${t} H${l + rad} Q${l},${t} ${l},${t + rad} V${b - rad} Q${l},${b} ${l + rad},${b} H${r - rad} Q${r},${b} ${r},${b - rad} V${t + rad} Q${r},${t} ${r - rad},${t} H${nr + 8} Q${nr},${t} ${nr},${t - 4} V${top}`;
  return (
    <path d={d} fill={colors.accentSoft} fillOpacity={0.35} stroke={colors.ink3} strokeOpacity={0.55} strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" />
  );
}

function Tray() {
  const st = useStage();
  const [l, t] = st.toPx(7.3, 3.95);
  const [r, b] = st.toPx(15.7, 0.3);
  return <rect x={l} y={t} width={r - l} height={b - t} rx={18} fill={colors.ink} fillOpacity={0.05} />;
}

export default function MarbleBag() {
  const [teal, setTeal] = useState(3);
  const [blue, setBlue] = useState(7);
  const [draws, setDraws] = useState<Draw[]>([]);
  const rng = useRef(mulberry32(SEED));
  const nextId = useRef(0);
  const n = teal + blue;
  const p = n > 0 ? teal / n : 0;

  const reset = () => {
    setDraws([]);
    rng.current = mulberry32(SEED);
  };
  const changeTeal = (v: number) => {
    setTeal(v);
    reset();
  };
  const changeBlue = (v: number) => {
    setBlue(v);
    reset();
  };
  const draw = (k: number) => {
    if (n === 0) return;
    const fresh: Draw[] = [];
    for (let i = 0; i < k; i++) fresh.push({ id: nextId.current++, colour: rng.current() < p ? 'teal' : 'blue', delay: i * 70 });
    setDraws((d) => [...d, ...fresh]);
  };

  const drawn = draws.length;
  const tealDrawn = draws.filter((d) => d.colour === 'teal').length;

  // Marbles in the bag, in a fixed mixed order.
  const keys = [...Array.from({ length: teal }, (_, i) => `t${i}`), ...Array.from({ length: blue }, (_, i) => `b${i}`)].sort((a, b) => RANK[a] - RANK[b]);
  const slot = (i: number) => ({ x: 1.25 + (i % 5) * 1.12, y: 0.95 + Math.floor(i / 5) * 1.12 });
  const shownDraws = draws.slice(-TRAY);
  const traySlot = (i: number) => ({ x: 7.95 + (i % 8) * 1.04, y: 0.95 + Math.floor(i / 8) * 1.08 });

  return (
    <Playground
      explain={
        n === 0 ? (
          <>The bag is empty, so there is nothing to draw. Add some marbles.</>
        ) : (
          <>
            <b>{teal}</b> of the <b>{n}</b> marbles are teal, so the chance of pulling out teal is <b>{teal} in {n}</b>
            {teal > 0 && teal < n && (
              <>
                {' '}
                ({Number.isInteger(p * 100) ? 'that is' : 'about'} <b>{fmt(p, 2)}</b>)
              </>
            )}
            .
            {drawn > 0 && (
              <>
                {' '}
                You drew <b>{drawn}</b> {drawn === 1 ? 'time' : 'times'} and got teal <b>{tealDrawn}</b> {tealDrawn === 1 ? 'time' : 'times'}.
              </>
            )}
          </>
        )
      }
      controls={
        <>
          <Slider label="Teal marbles" value={teal} onChange={changeTeal} min={0} max={MAX_EACH} step={1} />
          <Slider label="Blue marbles" value={blue} onChange={changeBlue} min={0} max={MAX_EACH} step={1} color={colors.teal} />
          <Button onClick={() => draw(1)} disabled={n === 0}>
            Draw one
          </Button>
          <Button variant="quiet" onClick={() => draw(10)} disabled={n === 0}>
            Draw 10
          </Button>
          <Button variant="quiet" onClick={reset} disabled={drawn === 0}>
            Empty the tray
          </Button>
        </>
      }
      readouts={
        <>
          <Readout label="Chance of teal" value={n > 0 ? p : null} color={colors.accent} big />
          <Readout label="Teal share of your draws" value={drawn > 0 ? tealDrawn / drawn : null} fallback="draw first" />
        </>
      }
    >
      <Stage x={[0, 16]} y={[0, 10]} aspect={2} compactAspect={1.3} grid={false} axes={false} ticks={false} label={`A jar with ${teal} teal and ${blue} blue marbles, and a tray of ${drawn} drawn marbles`}>
        <Jar />
        <Tray />
        {keys.map((k, i) => (
          <BagMarble key={k} {...slot(i)} colour={k[0] === 't' ? 'teal' : 'blue'} />
        ))}
        {shownDraws.map((d, i) => (
          <FlyMarble key={d.id} {...traySlot(i)} colour={d.colour} delay={d.delay} />
        ))}
        <Label at={{ x: 11.5, y: 4.6 }} color={colors.ink2} weight={600}>
          {drawn === 0 ? 'Your draws land here' : drawn > TRAY ? `Your last ${TRAY} draws` : 'Your draws'}
        </Label>
      </Stage>
    </Playground>
  );
}
