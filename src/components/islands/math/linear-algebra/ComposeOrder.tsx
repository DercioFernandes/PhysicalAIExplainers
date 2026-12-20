/**
 * ComposeOrder: doing two moves one after the other, and why the order matters.
 * The two moves: "turn" (a quarter turn to the left) and "stretch" (twice as wide).
 * Pick an order, press play, watch the house do step 1 then step 2. The other order's
 * result can be shown as a dashed outline.
 */
import { useEffect, useState } from 'react';
import { Button, Playground, Segmented, Stage, Toggle, colors, useSpring } from '../../kit';
import { HOUSE, House, I, MatrixView, apply, mul, nice, rot } from './shared';
import type { Mat } from './shared';

type Order = 'turn-first' | 'stretch-first';
const TURN = rot(90);
const STRETCH: Mat = [2, 0, 0, 1];
const turnAt = (u: number) => rot(90 * u);
const stretchAt = (u: number): Mat => [1 + u, 0, 0, 1];

/** The house's matrix at progress s ∈ [0, 2] for an order. */
function at(order: Order, s: number): Mat {
  const first = order === 'turn-first' ? turnAt : stretchAt;
  const second = order === 'turn-first' ? stretchAt : turnAt;
  if (s <= 1) return first(Math.max(0, s));
  return mul(second(Math.min(1, s - 1)), first(1));
}
const final = (o: Order) => (o === 'turn-first' ? mul(STRETCH, TURN) : mul(TURN, STRETCH));

function size(m: Mat) {
  const pts = HOUSE.map((p) => apply(m, p));
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

export default function ComposeOrder() {
  const [order, setOrder] = useState<Order>('turn-first');
  const [compare, setCompare] = useState(false);
  const [goal, setGoal] = useState(2);
  const [run, setRun] = useState(0);
  const s = useSpring(goal, goal === 0 ? { immediate: true } : { stiffness: 10, damping: 6.3, precision: 0.002 });
  useEffect(() => {
    if (run === 0) return;
    setGoal(0);
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setGoal(2)));
    return () => cancelAnimationFrame(id);
  }, [run]);

  const other: Order = order === 'turn-first' ? 'stretch-first' : 'turn-first';
  const F = final(order);
  const sz = size(F);
  const szo = size(final(other));
  const names = order === 'turn-first' ? ['turn', 'stretch'] : ['stretch', 'turn'];
  const step = s < 0.02 ? 0 : s < 1 ? 1 : s < 1.995 ? 2 : 3;

  return (
    <Playground
      layout="side"
      explain={
        <>
          {step === 1 && <>Step 1: {names[0]}… </>}
          {step === 2 && <>Step 2: {names[1]}… </>}
          First <b>{names[0]}</b>, then <b>{names[1]}</b>: the house ends up lying on its side, <b>{nice(sz.w)}</b> wide and{' '}
          <b>{nice(sz.h)}</b> tall.
          {compare && (
            <>
              {' '}The other order (dashed) ends <b>{nice(szo.w)}</b> wide and <b>{nice(szo.h)}</b> tall. Same two moves, different
              result.
            </>
          )}
        </>
      }
      controls={
        <>
          <Segmented
            label="Order"
            value={order}
            onChange={(o) => {
              setOrder(o);
              setRun((r) => r + 1);
            }}
            options={[
              { value: 'turn-first', label: 'Turn, then stretch' },
              { value: 'stretch-first', label: 'Stretch, then turn' },
            ]}
          />
          <Button onClick={() => setRun((r) => r + 1)}>Play the two steps</Button>
          <Toggle label="Show the other order's result" checked={compare} onChange={setCompare} />
          <MatrixView m={F} decimals={0} label="Both steps as one matrix" />
        </>
      }
    >
      <Stage x={[-4, 3]} y={[-1, 3]} aspect="equal" compactAspect="equal" xStep={1} yStep={1} ticks={false} label="A house that turns and stretches in two steps">
        <House m={I} dashed color={colors.ink3} opacity={0.7} />
        {compare && <House m={final(other)} dashed color={colors.teal} />}
        <House m={at(order, s)} />
      </Stage>
    </Playground>
  );
}

