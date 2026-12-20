/**
 * ArmJoint: a robot arm joint is a turning matrix. Turn the arm (drag the gripper or use the slider).
 * The arm carries its own two little arrows, "forward" and "left"; where they point are the matrix's
 * columns, (cos θ, sin θ) and (−sin θ, cos θ). The gripper, 3 steps out, lands at 3 × forward.
 */
import { useState } from 'react';
import { Handle, Playground, Point, Readout, Segment, Slider, Stage, Vector, colors, springs, useSpring, useStage } from '../../kit';
import { MatrixView, VecReadout, apply, pair, rot, wrapDeg } from './shared';

const L = 3;

function Base() {
  const st = useStage();
  const [x, y] = st.toPx(0, 0);
  return <circle cx={x} cy={y} r={24} fill={colors.ink3} opacity={0.25} />;
}

export default function ArmJoint() {
  // θ is kept unwrapped (it can pass 180°) so the spring always turns the short way.
  const [theta, setTheta] = useState(30);
  const shownDeg = useSpring(theta, springs.snappy);
  const R = rot(shownDeg);
  const shownTip = apply(R, { x: L, y: 0 });
  const fwd = apply(R, { x: 1, y: 0 });
  const left = apply(R, { x: 0, y: 1 });

  const deg = wrapDeg(Math.round(theta));
  const Rr = rot(deg);
  const tip = apply(Rr, { x: L, y: 0 });
  const setFromDeg = (d: number) => setTheta((old) => old + wrapDeg(d - old));

  return (
    <Playground
      layout="side"
      explain={
        <>
          The arm turned <b>{deg}°</b>. Its "forward" arrow now points to <b>{pair({ x: Rr[0], y: Rr[2] })}</b> and its "left" arrow
          to <b>{pair({ x: Rr[1], y: Rr[3] })}</b>: those are the two columns of the turning matrix. The gripper sits 3 forward
          steps out, at 3 times the forward arrow: <b>{pair(tip)}</b>, still exactly <b>3</b> from the joint.
        </>
      }
      controls={
        <>
          <Slider label="Turn the joint" value={deg} onChange={setFromDeg} min={-180} max={180} step={1} units="°" />
          <MatrixView m={Rr} label="The turning matrix" decimals={2} />
        </>
      }
      readouts={
        <>
          <VecReadout label="Gripper" v={tip} decimals={2} color={colors.accent} />
          <Readout label="Distance from joint" value={Math.hypot(tip.x, tip.y)} decimals={2} />
        </>
      }
    >
      <Stage x={[-3.6, 3.6]} y={[-3.6, 3.6]} aspect="equal" xStep={1} yStep={1} label="A one-joint robot arm seen from above, turning around its joint">
        <Base />
        <Segment from={{ x: 0, y: 0 }} to={shownTip} color={colors.ink2} width={16} opacity={0.35} />
        <Vector to={left} animate={false} color={colors.teal} width={3.5} />
        <Vector to={fwd} animate={false} color={colors.accent} width={3.5} />
        <Point at={{ x: 0, y: 0 }} r={7} hollow color={colors.ink} />
        <Handle
          value={tip}
          shown={shownTip}
          onChange={(v) => setFromDeg(Math.round((Math.atan2(v.y, v.x) * 180) / Math.PI))}
          constrain={(v) => {
            const r = Math.hypot(v.x, v.y) || 1;
            return { x: (v.x / r) * L, y: (v.y / r) * L };
          }}
          step={0.25}
          label="Gripper at the end of the arm"
          valueText={() => `arm turned ${deg} degrees, gripper at ${pair(tip)}`}
        />
      </Stage>
    </Playground>
  );
}
