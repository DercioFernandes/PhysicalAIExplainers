/**
 * CupFrames: the same cup, seen from two places. Top-down view of a robot (at the centre, facing right)
 * and a camera somewhere else, facing its own way. Each describes the cup as "so far ahead, so far left"
 * from itself. Robot's numbers = turn the camera's numbers by the camera's angle, then add the camera's spot.
 */
import { useState } from 'react';
import { Handle, Label, Playground, Segment, Slider, Stage, Toggle, Vector, colors, springs, useSpring, useSpring2D } from '../../kit';
import type { Vec2 } from '../../kit';
import { Poly, VecReadout, WarpedGrid, add, apply, pair, rot, sub, walk, wrapDeg } from './shared';

const say = (v: Vec2) =>
  `${walk(v.x, 'ahead', 'behind', 'level with it', 2)} and ${walk(v.y, 'to the left', 'to the right', 'neither left nor right', 2)}`;

export default function CupFrames() {
  const [cam, setCam] = useState<Vec2>({ x: 2, y: -2 });
  const [heading, setHeading] = useState(90);
  const [cup, setCup] = useState<Vec2>({ x: 4, y: 1.5 });
  const [grid, setGrid] = useState(true);
  const sc = useSpring2D(cam, springs.follow);
  const sh = useSpring(heading, springs.snappy);
  const scup = useSpring2D(cup, springs.follow);

  const R = rot(sh);
  const fromCam = apply(rot(-heading), sub(cup, cam)); // what the camera reports
  const fwd = apply(R, { x: 1, y: 0 });
  const left = apply(R, { x: 0, y: 1 });
  const fovA = add(sc, apply(rot(sh + 28), { x: 1.6, y: 0 }));
  const fovB = add(sc, apply(rot(sh - 28), { x: 1.6, y: 0 }));
  // The camera's label goes opposite both of its arrows (forward and left), so it never sits on one.
  // World y points up, screen y points down, hence the sign flip on y.
  const away = apply(R, { x: -Math.SQRT1_2, y: -Math.SQRT1_2 });
  const camOff: [number, number] = [away.x * 26, -away.y * 26];
  const camAnchor = away.x > 0.35 ? 'start' : away.x < -0.35 ? 'end' : 'middle';

  return (
    <Playground
      layout="side"
      explain={
        <>
          The camera sees the cup <b>{say(fromCam)}</b>. The robot sees the very same cup <b>{say(cup)}</b>. To turn the camera's
          numbers <b>{pair(fromCam)}</b> into the robot's, turn them by the camera's <b>{wrapDeg(heading)}°</b> and add the
          camera's spot <b>{pair(cam)}</b>: you get <b>{pair(cup)}</b>.
        </>
      }
      controls={
        <>
          <Slider label="Camera faces" value={wrapDeg(heading)} onChange={(d) => setHeading((o) => o + wrapDeg(d - o))} min={-180} max={180} step={5} units="°" />
          <Toggle label="Show the camera's own grid" checked={grid} onChange={setGrid} />
        </>
      }
      readouts={
        <>
          <VecReadout label="Cup, says the camera" v={fromCam} color={colors.accent} />
          <VecReadout label="Cup, says the robot" v={cup} color={colors.ink} />
        </>
      }
    >
      <Stage x={[-2, 6]} y={[-3.5, 3.5]} aspect="equal" xStep={1} yStep={1} ticks={false} label="Top view: a robot, a camera and a cup">
        {grid && <WarpedGrid m={R} at={sc} opacity={0.2} />}
        {/* lines of sight */}
        <Segment from={{ x: 0, y: 0 }} to={scup} dashed color={colors.ink3} width={1.5} />
        <Segment from={sc} to={scup} dashed color={colors.accent} width={1.5} />
        {/* robot: body + its own forward/left arrows */}
        <Poly points={[{ x: -0.45, y: -0.45 }, { x: 0.45, y: -0.45 }, { x: 0.45, y: 0.45 }, { x: -0.45, y: 0.45 }]} color={colors.ink3} fill={colors.ink} fillOpacity={0.12} />
        <Vector to={{ x: 1.3, y: 0 }} color={colors.ink} width={3} animate={false} />
        <Vector to={{ x: 0, y: 1.3 }} color={colors.ink} width={2} animate={false} />
        <Label at={{ x: 0, y: 0 }} offset={[0, 38]} color={colors.ink2} size={13}>
          robot
        </Label>
        {/* camera: view wedge + its own forward/left arrows */}
        <Poly points={[sc, fovA, fovB]} color={colors.accent} fill={colors.accent} fillOpacity={0.12} width={1} />
        <Vector from={sc} to={add(sc, scale13(left))} color={colors.accent} width={2} animate={false} />
        <Vector from={sc} to={add(sc, scale13(fwd))} color={colors.accent} width={3} animate={false} />
        {/* behind and to the right of the camera: as far as possible from both of its arrows */}
        <Label at={sc} offset={camOff} anchor={camAnchor} color={colors.accent} size={13}>
          camera
        </Label>
        <Label at={scup} offset={[0, -28]} color={colors.teal} size={13}>
          cup
        </Label>
        <Handle value={cam} shown={sc} onChange={setCam} snap={0.5} constrain={[[-1.5, 5.5], [-3, 3]]} label="Camera position" valueText={(v) => `camera at ${pair(v)}`} />
        <Handle value={cup} shown={scup} onChange={setCup} snap={0.5} constrain={[[-1.5, 5.5], [-3, 3]]} color={colors.teal} label="Cup position" valueText={(v) => `cup at ${pair(v)} from the robot, ${pair(apply(rot(-heading), sub(v, cam)))} from the camera`} />
      </Stage>
    </Playground>
  );
}

const scale13 = (v: Vec2): Vec2 => ({ x: v.x * 1.3, y: v.y * 1.3 });
