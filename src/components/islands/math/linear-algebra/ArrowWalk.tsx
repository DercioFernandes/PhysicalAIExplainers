/**
 * ArrowWalk: a vector is a set of walking directions. Drag the arrow tip onto the hidden star.
 * The arrow and its list of numbers, (right, up), are the same thing.
 */
import { useState } from 'react';
import { Button, Handle, Label, Playground, Readout, Segment, Stage, Vector, colors, springs, useSpring2D, useStage } from '../../kit';
import type { Vec2 } from '../../kit';
import { nice, pair, walk } from './shared';

const STARS: Vec2[] = [
  { x: -2, y: 3 },
  { x: 4, y: -2 },
  { x: -3, y: -2 },
  { x: 1, y: 3 },
  { x: -4, y: 1 },
];

/** A five-pointed star drawn around a world point, in px (so it stays the same size). */
function Star({ at, found }: { at: Vec2; found: boolean }) {
  const st = useStage();
  const [cx, cy] = st.toPx(at.x, at.y);
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 5.5 : 13;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return (
    <g aria-hidden="true">
      {found && <circle className="la-found" cx={cx} cy={cy} r={20} fill="none" stroke={colors.accent} strokeWidth={3} />}
      <polygon points={pts} fill={found ? colors.accent : colors.teal} stroke={colors.canvas} strokeWidth={2} strokeLinejoin="round" />
    </g>
  );
}

/**
 * The "3 right" label for the sideways leg, which lies on the x-axis. The axis numbers sit just below
 * that line, so the label goes on a free side: above the axis when the arrow points down, else below
 * the axis numbers (above would sit on the arrow or the handle). It also keeps clear of the y-axis
 * (whose numbers sit on its left) and of the "start" label.
 */
function SidewaysLabel({ x, shownX, upY }: { x: number; shownX: number; upY: number }) {
  const st = useStage();
  const text = `${nice(Math.abs(x), 0)} ${x > 0 ? 'right' : 'left'}`;
  const halfW = (text.length * 14 * 0.56) / 2; // rough text width at 14px
  const gap = x < 0 ? 26 : 8;
  const d = Math.max(Math.abs(shownX / 2) * st.unit.x, gap + halfW);
  const side = x < 0 ? -1 : 1;
  return (
    <Label at={{ x: 0, y: 0 }} offset={[side * d, upY < 0 ? -15 : 36]} color={colors.ink2} size={14}>
      <tspan className="kit-label--mono">{nice(Math.abs(x), 0)}</tspan> {x > 0 ? 'right' : 'left'}
    </Label>
  );
}

export default function ArrowWalk() {
  const [p, setP] = useState<Vec2>({ x: 3, y: 2 });
  const [si, setSi] = useState(0);
  const shown = useSpring2D(p, springs.follow);
  const star = STARS[si];
  const found = p.x === star.x && p.y === star.y;

  const right = walk(p.x, 'steps right', 'steps left', 'no steps sideways', 0).replace(/^1 steps/, '1 step');
  const up = walk(p.y, 'steps up', 'steps down', 'no steps up or down', 0).replace(/^1 steps/, '1 step');

  return (
    <Playground
      layout="side"
      explain={
        p.x === 0 && p.y === 0 ? (
          <>
            Your arrow has shrunk to nothing: no steps at all, so you are still standing at the start, <b>(0, 0)</b>.
          </>
        ) : found ? (
          <>
            You found the star! Your arrow says <b>{right}</b> and <b>{up}</b>, so its numbers are <b>{pair(p)}</b>.
          </>
        ) : (
          <>
            Your arrow says: walk <b>{right}</b>, then <b>{up}</b>. Written as numbers that is <b>{pair(p)}</b>. Can you
            land the tip on the star?
          </>
        )
      }
      controls={
        <Button variant="quiet" onClick={() => setSi((i) => (i + 1) % STARS.length)}>
          Hide the star somewhere else
        </Button>
      }
      readouts={
        <>
          <Readout label="Steps right" value={p.x} decimals={0} color={colors.accent} />
          <Readout label="Steps up" value={p.y} decimals={0} color={colors.accent} />
        </>
      }
    >
      <Stage x={[-5, 5]} y={[-3.5, 3.5]} aspect="equal" xStep={1} yStep={1} label="A map with an arrow from the start point and a star to reach">
        <Star at={star} found={found} />
        {/* the walk: sideways first, then up */}
        <Segment from={{ x: 0, y: 0 }} to={{ x: shown.x, y: 0 }} dashed color={colors.ink3} />
        <Segment from={{ x: shown.x, y: 0 }} to={shown} dashed color={colors.ink3} />
        {Math.abs(p.x) >= 1 && <SidewaysLabel x={p.x} shownX={shown.x} upY={p.y} />}
        {Math.abs(p.y) >= 1 && (
          <Label
            at={{ x: shown.x, y: shown.y / 2 }}
            offset={[shown.x >= 0 ? 12 : -12, 0]}
            anchor={shown.x >= 0 ? 'start' : 'end'}
            color={colors.ink2}
            size={14}
          >
            <tspan className="kit-label--mono">{nice(Math.abs(p.y), 0)}</tspan> {p.y > 0 ? 'up' : 'down'}
          </Label>
        )}
        {/* "start" sits above the origin on the side the arrow is not going to. */}
        <Label at={{ x: 0, y: 0 }} offset={[p.x < 0 ? 10 : -10, -14]} anchor={p.x < 0 ? 'start' : 'end'} color={colors.ink2} size={13}>
          start
        </Label>
        <Vector to={shown} animate={false} width={3.5} />
        <Handle
          value={p}
          shown={shown}
          onChange={setP}
          snap={1}
          constrain={[[-4, 4], [-3, 3]]}
          label="Tip of the arrow"
          valueText={(v) => `${walk(v.x, 'right', 'left', 'no steps sideways', 0)}, ${walk(v.y, 'up', 'down', 'no steps up or down', 0)}`}
        />
      </Stage>
    </Playground>
  );
}
