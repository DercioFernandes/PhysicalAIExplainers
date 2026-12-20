/**
 * ReachTheCup: everything together. A two-joint robot arm (top view). Each link is an arrow turned by
 * its joint (turning matrices); the gripper is the two arrows added tip to tail (vector addition);
 * the gap to the cup is the length of an arrow (Pythagoras). Turn the joints to grab the cup, or
 * let the robot work the angles out and glide there.
 */
import { useState } from 'react';
import { Button, Handle, Playground, Point, Readout, Segment, Slider, Stage, Vector, colors, springs, useSpringArray, useStage } from '../../kit';
import type { Vec2 } from '../../kit';
import { VecReadout, add, apply, len, nice, pair, rot, sub, useNarrow, wrapDeg } from './shared';

const L1 = 3;
const L2 = 2;
const CATCH = 0.15;

const elbowOf = (a: number) => apply(rot(a), { x: L1, y: 0 });
const forearmOf = (a: number, b: number) => apply(rot(a + b), { x: L2, y: 0 });

/** Two-link inverse kinematics: joint angles (deg) that put the gripper on `p` (or as close as the arm can). */
function solve(p: Vec2, cur: [number, number]): [number, number] {
  const d = Math.min(L1 + L2 - 1e-6, Math.max(Math.abs(L1 - L2) + 1e-6, len(p)));
  const c2 = (d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2);
  const base = (Math.acos(Math.max(-1, Math.min(1, c2))) * 180) / Math.PI;
  // pick the elbow bend (up or down) closest to where the arm already is
  const b = Math.abs(wrapDeg(-base - cur[1])) <= Math.abs(wrapDeg(base - cur[1])) ? -base : base;
  const br = (b * Math.PI) / 180;
  const a = ((Math.atan2(p.y, p.x) - Math.atan2(L2 * Math.sin(br), L1 + L2 * Math.cos(br))) * 180) / Math.PI;
  return [cur[0] + wrapDeg(a - cur[0]), cur[1] + wrapDeg(b - cur[1])];
}

function Cup({ at, caught }: { at: Vec2; caught: boolean }) {
  const st = useStage();
  const [x, y] = st.toPx(at.x, at.y);
  return (
    <g aria-hidden="true">
      {caught && <circle className="la-found" cx={x} cy={y} r={22} fill="none" stroke={colors.accent} strokeWidth={3} />}
      <circle cx={x} cy={y} r={15} fill={colors.teal} fillOpacity={0.18} stroke={colors.teal} strokeWidth={2.5} />
    </g>
  );
}

export default function ReachTheCup() {
  const [ang, setAng] = useState<[number, number]>([70, -40]);
  const [glide, setGlide] = useState(false);
  const [cup, setCup] = useState<Vec2>({ x: 3.5, y: 2 });
  const narrow = useNarrow();
  const [sa, sb] = useSpringArray(ang, glide ? springs.gentle : springs.snappy);

  // drawing (smooth)
  const sElbow = elbowOf(sa);
  const sGrip = add(sElbow, forearmOf(sa, sb));
  // numbers (exact)
  const a = wrapDeg(ang[0]);
  const b = wrapDeg(ang[1]);
  const upper = elbowOf(a);
  const fore = forearmOf(a, b);
  const grip = add(upper, fore);
  const gap = len(sub(cup, grip));
  const caught = gap < CATCH;
  const tooFar = len(cup) > L1 + L2;
  const tooClose = len(cup) < L1 - L2;

  const setJoint = (k: 0 | 1) => (v: number) => {
    setGlide(false);
    setAng((old) => {
      const n: [number, number] = [old[0], old[1]];
      n[k] = old[k] + wrapDeg(v - old[k]);
      return n;
    });
  };

  return (
    <Playground
      layout="side"
      explain={
        <>
          Upper arm: turned <b>{nice(a)}°</b>, so its arrow is <b>{pair(upper)}</b>. Forearm: turned {nice(a)}° + {b < 0 ? `(${nice(b)}°)` : `${b}°`} ={' '}
          <b>{nice(a + b)}°</b> in total, arrow <b>{pair(fore)}</b>. Add the two arrows tip to tail and the gripper is at{' '}
          <b>{pair(grip)}</b>.{' '}
          {caught ? (
            <>Got it: the gripper is right on the cup!</>
          ) : tooFar ? (
            <>
              The cup is <b>{nice(len(cup), 1)}</b> steps from the shoulder, but the arm is only 3 + 2 = <b>5</b> long. Too far to reach!
            </>
          ) : tooClose ? (
            <>The cup is too close: the arm cannot fold up tightly enough to reach it.</>
          ) : (
            <>
              The cup is still <b>{nice(gap)}</b> steps away.
            </>
          )}
        </>
      }
      controls={
        <>
          <Slider label="Shoulder" value={a} onChange={setJoint(0)} min={-180} max={180} step={1} units="°" color={colors.accent} />
          <Slider label="Elbow" value={b} onChange={setJoint(1)} min={-180} max={180} step={1} units="°" color={colors.teal} />
          <Button
            onClick={() => {
              const [na, nb] = solve(cup, ang);
              setGlide(true);
              setAng([Math.round(na), Math.round(nb)]);
            }}
          >
            Let the robot reach
          </Button>
        </>
      }
      readouts={
        <>
          <VecReadout label="Gripper" v={grip} decimals={2} color={colors.ink} />
          <Readout label="Gap to the cup" value={gap} decimals={2} color={caught ? colors.accent : colors.ink} />
        </>
      }
    >
      <Stage x={[-5.5, 5.5]} y={[-3.5, 5.5]} aspect="equal" xStep={1} yStep={1} ticks={!narrow} label="Top view of a two-joint robot arm and a cup">
        {/* how far the arm can reach */}
        <Reach />
        <Cup at={cup} caught={caught} />
        <Segment from={{ x: 0, y: 0 }} to={sElbow} color={colors.ink2} width={16} opacity={0.3} />
        <Segment from={sElbow} to={sGrip} color={colors.ink2} width={12} opacity={0.3} />
        <Segment from={{ x: 0, y: 0 }} to={sGrip} dashed color={colors.ink3} width={1.75} />
        <Vector to={sElbow} animate={false} color={colors.accent} width={3.5} />
        <Vector from={sElbow} to={sGrip} animate={false} color={colors.teal} width={3.5} />
        <Point at={{ x: 0, y: 0 }} r={7} hollow color={colors.ink} />
        <Point at={sElbow} r={6} hollow color={colors.ink} />
        <Handle value={cup} onChange={setCup} snap={0.25} constrain={[[-5, 5], [-3, 5]]} color={colors.teal} label="The cup" valueText={(v) => `cup at ${pair(v)}`} />
      </Stage>
    </Playground>
  );
}

/** Faint ring showing everything the arm can reach (radius 1 to 5). */
function Reach() {
  const st = useStage();
  const [x, y] = st.toPx(0, 0);
  return (
    <g aria-hidden="true" clipPath={st.clip}>
      <circle cx={x} cy={y} r={(L1 + L2) * st.unit.x} fill={colors.accent} fillOpacity={0.06} stroke={colors.accent} strokeOpacity={0.3} />
      <circle cx={x} cy={y} r={(L1 - L2) * st.unit.x} fill="none" stroke={colors.accent} strokeOpacity={0.3} />
    </g>
  );
}
