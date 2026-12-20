/**
 * AddWalks: adding two arrows = walk one trip, then the other from where you stopped (tip to tail).
 * "Walk it" sends a little dot along both trips; "other order" shows the swapped route lands on the same spot.
 */
import { useEffect, useState } from 'react';
import { Button, Handle, Playground, Point, Stage, Toggle, Vector, clamp, colors, springs, useSpring, useSpring2D } from '../../kit';
import type { Vec2 } from '../../kit';
import { VecReadout, add, nice, pair, paren, sub } from './shared';

const BOX = { x: [-5, 5] as [number, number], y: [-3, 4] as [number, number] };

export default function AddWalks() {
  const [v, setV] = useState<Vec2>({ x: 3, y: 1 });
  const [w, setW] = useState<Vec2>({ x: 1, y: 2 });
  const [other, setOther] = useState(false);
  // The walking dot: progress 0 → 1 (first trip) → 2 (second trip).
  const [goal, setGoal] = useState(2);
  const [run, setRun] = useState(0);
  const sv = useSpring2D(v, springs.follow);
  const sw = useSpring2D(w, springs.follow);
  const t = useSpring(goal, goal === 0 ? { immediate: true } : { stiffness: 9, damping: 6, precision: 0.002 });
  const sum = add(v, w);
  const tip = add(sv, sw);

  // Restart: jump to 0 for one frame, then glide to 2.
  useEffect(() => {
    if (run === 0) return;
    setGoal(0);
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setGoal(2)));
    return () => cancelAnimationFrame(id);
  }, [run]);

  const walking = t < 1.995;
  const walker = t <= 1 ? { x: sv.x * t, y: sv.y * t } : add(sv, { x: sw.x * (t - 1), y: sw.y * (t - 1) });

  return (
    <Playground
      layout="side"
      explain={
        <>
          First trip <b>{pair(v)}</b>, then second trip <b>{pair(w)}</b>. Altogether you end up at{' '}
          <b>{pair(sum)}</b>: {nice(v.x)} + {paren(w.x)} = <b>{nice(sum.x)}</b> across and {nice(v.y)} + {paren(w.y)} = <b>{nice(sum.y)}</b> up.
          {other && <> Walking the trips the other way round lands on exactly the same spot.</>}
        </>
      }
      controls={
        <>
          <Button onClick={() => setRun((r) => r + 1)}>Walk it</Button>
          <Toggle label="Show the other order" checked={other} onChange={setOther} />
        </>
      }
      readouts={
        <>
          <VecReadout label="First trip" v={v} decimals={0} color={colors.accent} />
          <VecReadout label="Second trip" v={w} decimals={0} color={colors.teal} />
          <VecReadout label="Together" v={sum} decimals={0} color={colors.ink} />
        </>
      }
    >
      <Stage x={[-5.5, 5.5]} y={[-3.5, 4.5]} aspect="equal" xStep={1} yStep={1} label="Two arrows placed tip to tail, and the arrow for the whole trip">
        {other && (
          <>
            <Vector to={sw} animate={false} color={colors.teal} width={2} />
            <Vector from={sw} to={tip} animate={false} color={colors.accent} width={2} />
          </>
        )}
        <Vector to={tip} animate={false} color={colors.ink} width={2.5} />
        <Vector to={sv} animate={false} color={colors.accent} width={3.5} />
        <Vector from={sv} to={tip} animate={false} color={colors.teal} width={3.5} />
        {walking && <Point at={walker} r={8} color={colors.ink} />}
        <Handle
          value={v}
          shown={sv}
          onChange={setV}
          snap={1}
          constrain={(p) => ({
            x: clamp(p.x, Math.max(-5, BOX.x[0] - w.x), Math.min(5, BOX.x[1] - w.x)),
            y: clamp(p.y, Math.max(-3, BOX.y[0] - w.y), Math.min(4, BOX.y[1] - w.y)),
          })}
          label="End of the first trip"
          valueText={(p) => `first trip ${pair(p)}`}
        />
        <Handle
          value={sum}
          shown={tip}
          onChange={(n) => setW(sub(n, v))}
          snap={1}
          constrain={[BOX.x, BOX.y]}
          color={colors.teal}
          label="End of the second trip"
          valueText={(p) => `second trip ${pair(sub(p, v))}, together ${pair(p)}`}
        />
      </Stage>
    </Playground>
  );
}
