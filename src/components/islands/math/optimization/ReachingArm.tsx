/**
 * One idea: "reach the cup" is an optimization problem. The knobs are the two joint angles, the
 * score is the distance from the hand to the target, and gradient descent turns each joint a
 * little in the direction that shrinks it. Drag the target; the arm chases it.
 */
import { useRef, useState } from 'react';
import { Button, Handle, Playground, Segment, Slider, Stage, Toggle, colors, fmt, springs, useReducedMotion, useSpring2D, useStage } from '../../kit';
import { ARM, armJoints, armStep } from './lib';
import type { P } from './lib';
import { Num, useFrameLoop } from './parts';

const REACH = ARM.l1 + ARM.l2;
const INNER = Math.abs(ARM.l1 - ARM.l2);
const deg = (r: number) => {
  const d = ((((r * 180) / Math.PI) % 360) + 540) % 360 - 180;
  return Math.abs(d) < 0.05 ? 0 : d;
};

function Arm({ q, trail }: { q: [number, number]; trail: P[] }) {
  const st = useStage();
  const { elbow, hand } = armJoints(q[0], q[1]);
  const [bx, by] = st.toPx(0, 0);
  const [ex, ey] = st.toPx(elbow.x, elbow.y);
  const [hx, hy] = st.toPx(hand.x, hand.y);
  const d = trail.map((p, i) => `${i ? 'L' : 'M'}${st.sx(p.x).toFixed(1)},${st.sy(p.y).toFixed(1)}`).join('');
  return (
    <g aria-hidden="true">
      {trail.length > 1 && <path d={d} fill="none" stroke={colors.teal} strokeOpacity={0.45} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />}
      <rect x={bx - 26} y={by} width={52} height={12} rx={6} fill={colors.ink3} fillOpacity={0.5} />
      <line x1={bx} y1={by} x2={ex} y2={ey} stroke={colors.ink} strokeWidth={14} strokeLinecap="round" strokeOpacity={0.85} />
      <line x1={ex} y1={ey} x2={hx} y2={hy} stroke={colors.ink} strokeWidth={10} strokeLinecap="round" strokeOpacity={0.7} />
      <circle cx={bx} cy={by} r={9} fill={colors.canvas} stroke={colors.ink} strokeWidth={3} />
      <circle cx={ex} cy={ey} r={7} fill={colors.canvas} stroke={colors.ink} strokeWidth={3} />
      <circle cx={hx} cy={hy} r={8} fill={colors.teal} stroke={colors.canvas} strokeWidth={2} />
    </g>
  );
}

export default function ReachingArm() {
  const [target, setTarget] = useState<P>({ x: 2.2, y: 2.2 });
  const [q, setQ] = useState<[number, number]>([0.25, 0.5]);
  const [lr, setLr] = useState(0.06);
  const [on, setOn] = useState(true);
  const [settled, setSettled] = useState(false);
  const reduced = useReducedMotion();
  const tShown = useSpring2D(target, springs.follow);
  const trail = useRef<P[]>([]);
  const acc = useRef(0);
  const qRef = useRef(q);

  useFrameLoop(on && !settled, (dt) => {
    // A fixed 60 steps per second, whatever the screen's refresh rate (30× faster if motion is reduced).
    acc.current += dt * 60;
    let n = Math.floor(acc.current);
    acc.current -= n;
    if (reduced) n *= 30;
    if (n <= 0) return;
    const cur = qRef.current;
    let next = cur;
    for (let i = 0; i < n; i++) next = armStep(next, target, lr);
    const moved = Math.abs(next[0] - cur[0]) + Math.abs(next[1] - cur[1]);
    qRef.current = next;
    trail.current = [...trail.current.slice(-50), armJoints(next[0], next[1]).hand];
    setQ(next);
    if (moved < 1e-5 * n) setSettled(true);
  });

  const wake = () => setSettled(false);
  const { hand } = armJoints(q[0], q[1]);
  const dist = Math.hypot(hand.x - target.x, hand.y - target.y);
  const r = Math.hypot(target.x, target.y);
  const unreachable = r > REACH + 1e-3 || r < INNER - 1e-3;

  return (
    <Playground
      layout="side"
      explain={
        !on ? (
          <>
            Paused. The hand is <b>{fmt(dist)}</b> away from the target. Switch reaching back on to let the joints descend.
          </>
        ) : unreachable ? (
          <>
            The target is <b>out of reach</b>. The arm does the best it can and stretches toward it, still <b>{fmt(dist)}</b> short. That is the
            bottom of this valley: not zero, just as low as it can go.
          </>
        ) : dist < 0.01 ? (
          <>
            Got it! The shoulder settled at <b>{fmt(deg(q[0]), 0)}°</b> and the elbow at <b>{fmt(deg(q[1]), 0)}°</b>. Press Shake: from a different pose it
            may find the other answer, with the elbow bent the other way.
          </>
        ) : (
          <>
            The hand is <b>{fmt(dist)}</b> away. Every tick, each joint turns a little in whichever direction shrinks that distance. Drag the target
            around.
          </>
        )
      }
      controls={
        <>
          <Toggle
            label="Keep reaching"
            checked={on}
            onChange={(v) => {
              setOn(v);
              wake();
            }}
          />
          <Slider
            label="Step size"
            value={lr}
            onChange={(v) => {
              setLr(v);
              wake();
            }}
            min={0.01}
            max={0.3}
            step={0.01}
          />
          <Button
            variant="quiet"
            onClick={() => {
              const nq: [number, number] = [Math.random() * Math.PI, (Math.random() * 2 - 1) * 2.8];
              qRef.current = nq;
              setQ(nq);
              trail.current = [];
              wake();
            }}
          >
            Shake the arm
          </Button>
        </>
      }
      readouts={
        <>
          <Num label="Distance to target" value={dist} color={colors.teal} big live={on && !settled} />
          <Num label="Shoulder" value={deg(q[0])} decimals={0} units="°" live={on && !settled} />
          <Num label="Elbow" value={deg(q[1])} decimals={0} units="°" live={on && !settled} />
        </>
      }
    >
      <Stage x={[-4, 4]} y={[-1.2, 4]} aspect="equal" grid ticks={false} axes={false} label="A two-joint robot arm reaching for a target you can drag">
        <Arm q={q} trail={trail.current} />
        {dist > 0.02 && <Segment from={hand} to={tShown} color={colors.teal} width={2} dashed />}
        <Handle
          value={target}
          shown={tShown}
          onChange={(v) => {
            setTarget(v);
            wake();
          }}
          constrain={[
            [-3.8, 3.8],
            [-1, 3.8],
          ]}
          snap={0.05}
          label="Target for the hand"
          valueText={(v) => `target at ${fmt(v.x, 1)}, ${fmt(v.y, 1)}`}
        />
      </Stage>
    </Playground>
  );
}
