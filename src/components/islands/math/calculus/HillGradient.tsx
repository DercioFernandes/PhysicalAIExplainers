/**
 * One idea (partial derivatives and the gradient): on a hill seen from above, the slope going east
 * and the slope going north combine into one arrow that points the steepest way up.
 * Drag the robot anywhere; press "Step downhill" to walk against the arrow (a preview of Optimization).
 */
import { useState } from 'react';
import { Button, Handle, Label, Playground, Readout, Segment, Stage, Toggle, Vector, colors, fmt, springs, useSpring2D, useStage } from '../../kit';
import type { Vec2 } from '../../kit';
import { useNarrow } from './shared';

// The hill: height(x, y) = 4 − 0.25·(x − 1)² − 0.5·(y − 0.5)²   (metres). Top at (1, 0.5).
const TOP = { x: 1, y: 0.5 };
const east = (p: Vec2) => -0.5 * (p.x - TOP.x); // ∂h/∂x
const north = (p: Vec2) => -(p.y - TOP.y); // ∂h/∂y
const ARROW = 1.1; // drawing scale for the arrows (world units per unit of slope)
const LEVELS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5];

/** Height lines (ellipses), filled darker toward the top like a hiking map. */
function Contours() {
  const st = useStage();
  const [cx, cy] = st.toPx(TOP.x, TOP.y);
  return (
    <g clipPath={st.clip} aria-hidden="true">
      {LEVELS.map((c, i) => {
        const left = 4 - c; // 0.25 X² + 0.5 Y² = left
        const rx = Math.sqrt(left / 0.25) * st.unit.x;
        const ry = Math.sqrt(left / 0.5) * st.unit.y;
        return <ellipse key={c} cx={cx} cy={cy} rx={rx} ry={ry} fill={colors.accentSoft} fillOpacity={0.14 + i * 0.035} stroke={colors.ink3} strokeOpacity={0.55} strokeWidth={1.25} />;
      })}
      <path d={`M${cx - 6},${cy + 5} L${cx},${cy - 6} L${cx + 6},${cy + 5} Z`} fill={colors.ink2} />
    </g>
  );
}

export default function HillGradient() {
  const [p, setP] = useState<Vec2>({ x: -2, y: -1.5 });
  const [parts, setParts] = useState(true);
  const shown = useSpring2D(p, springs.gentle);
  const narrow = useNarrow();
  const X: [number, number] = narrow ? [-2.9, 3.7] : [-4.5, 4.5];
  const box: [[number, number], [number, number]] = [[X[0] + 0.2, X[1] - 0.2], [-2.3, 2.3]];
  const clampBox = (q: Vec2): Vec2 => ({ x: Math.max(box[0][0], Math.min(box[0][1], q.x)), y: Math.max(box[1][0], Math.min(box[1][1], q.y)) });

  const ge = east(p);
  const gn = north(p);
  const steep = Math.hypot(ge, gn);
  const atTop = steep < 0.03;
  const gs = { x: east(shown), y: north(shown) };
  const tip = { x: shown.x + gs.x * ARROW, y: shown.y + gs.y * ARROW };

  const dir = (v: number) => (Math.abs(v) < 0.005 ? 'not at all (flat)' : v > 0 ? `up by ${fmt(v)}` : `down by ${fmt(-v)}`);

  return (
    <Playground
      explain={
        atTop ? (
          <>You are on the very top. Every direction is flat here, so there is no uphill arrow.</>
        ) : (
          <>
            Facing east, the ground here slopes <b>{dir(ge)}</b>. Facing north, it slopes <b>{dir(gn)}</b>. Put those two together
            and you get the arrow: the steepest way up, with a slope of <b>{fmt(steep)}</b>.
          </>
        )
      }
      controls={
        <>
          <Toggle label="Show the east and north slopes" checked={parts} onChange={setParts} color={colors.teal} />
          <Button
            variant="primary"
            disabled={atTop}
            onClick={() => setP((q) => clampBox({ x: q.x - 0.9 * east(q), y: q.y - 0.9 * north(q) }))}
          >
            Step downhill
          </Button>
          <Button variant="quiet" disabled={atTop} onClick={() => setP((q) => clampBox({ x: q.x + 0.9 * east(q), y: q.y + 0.9 * north(q) }))}>
            Step uphill
          </Button>
        </>
      }
      readouts={
        <>
          <Readout label="Steepest climb" value={steep} color={colors.accent} />
          <Readout label="East slope" value={ge} color={colors.teal} />
          <Readout label="North slope" value={gn} color={colors.teal} />
        </>
      }
    >
      <Stage x={X} y={[-2.5, 2.5]} aspect="equal" compactAspect="equal" xStep={1} ticks={false} label="A hill seen from above, with height lines and a robot you can drag">
        <Contours />
        {/* Direction names drawn above the height lines, with a halo, so the rings never cut through them. */}
        <Label at={{ x: X[1], y: 0 }} offset={[-6, -14]} anchor="end" color={colors.ink2} size={14}>
          east
        </Label>
        <Label at={{ x: 0, y: 2.5 }} offset={[8, 14]} anchor="start" color={colors.ink2} size={14}>
          north
        </Label>
        {!atTop && parts && (
          <>
            <Segment from={shown} to={{ x: shown.x + gs.x * ARROW, y: shown.y }} color={colors.teal} width={3} />
            <Segment from={{ x: shown.x + gs.x * ARROW, y: shown.y }} to={tip} color={colors.teal} width={3} />
          </>
        )}
        {!atTop && <Vector from={shown} to={tip} animate={false} color={colors.accent} width={3.5} />}
        <Handle value={p} shown={shown} onChange={setP} constrain={box} snap={0.1} step={0.1} bigStep={0.5} label="The robot on the hill" valueText={(v) => `east ${fmt(v.x, 1)}, north ${fmt(v.y, 1)}`} />
      </Stage>
    </Playground>
  );
}
