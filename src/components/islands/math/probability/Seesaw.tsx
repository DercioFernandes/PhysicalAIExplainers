/**
 * One idea: the average (expected value) is the balance point. Stacks of blocks sit on a seesaw;
 * a stack's size is how likely that number is. Slide the triangle until the seesaw is level:
 * that spot is the expected value.
 */
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Handle, Label, Playground, Readout, Segment, Stage, Toggle, clamp, colors, fmt, springs, useSpring, useSpringArray, useStage } from '../../kit';

const WEIGHTS = [1, 2, 3]; // blocks: chances 1/6, 2/6, 3/6
const TOTAL_W = 6;
const PLANK_Y = 0; // plank top, world units
const TILT_MAX = 0.16; // radians
const BLOCK = 0.62; // block height, world units

function Board({ pivot, angle, children }: { pivot: number; angle: number; children: ReactNode }) {
  const st = useStage();
  const [px, py] = st.toPx(pivot, PLANK_Y);
  // SVG rotates clockwise for positive degrees; maths angles are counter-clockwise.
  return <g transform={`rotate(${(-angle * 180) / Math.PI} ${px} ${py})`}>{children}</g>;
}

function Plank() {
  const st = useStage();
  const [l, t] = st.toPx(-0.2, PLANK_Y);
  const [r, b] = st.toPx(10.2, PLANK_Y - 0.28);
  return (
    <g>
      <rect x={l} y={t} width={r - l} height={b - t} rx={(b - t) / 2} fill={colors.ink} fillOpacity={0.8} />
      {Array.from({ length: 11 }, (_, i) => {
        const [x] = st.toPx(i, 0);
        return (
          <text key={i} className="kit-label kit-label--mono" x={x} y={b + 15} textAnchor="middle" fontSize={12} fill={colors.ink3}>
            {i}
          </text>
        );
      })}
    </g>
  );
}

function Stack({ x, n }: { x: number; n: number }) {
  const st = useStage();
  const w = 0.7 * st.unit.x;
  const h = BLOCK * st.unit.y;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const [cx, top] = st.toPx(x, PLANK_Y + (i + 1) * BLOCK);
        return <rect key={i} x={cx - w / 2} y={top + 1.5} width={w} height={h - 3} rx={6} fill={colors.accent} fillOpacity={0.35 + 0.15 * i} />;
      })}
    </g>
  );
}

function Fulcrum({ x }: { x: number }) {
  const st = useStage();
  const [cx, top] = st.toPx(x, PLANK_Y - 0.3);
  const [, bot] = st.toPx(x, -2.1);
  const half = (bot - top) * 0.62;
  return <path d={`M${cx},${top} L${cx + half},${bot} L${cx - half},${bot} Z`} fill={colors.teal} fillOpacity={0.22} strokeLinejoin="round" stroke={colors.teal} strokeWidth={4} />;
}

export default function Seesaw() {
  const [pos, setPos] = useState([1, 4, 8]);
  const [pivot, setPivot] = useState(3.5);
  const [hint, setHint] = useState(false);

  const mean = pos.reduce((s, p, i) => s + WEIGHTS[i] * p, 0) / TOTAL_W;
  const torque = pos.reduce((s, p, i) => s + WEIGHTS[i] * (p - pivot), 0);
  // Close enough counts as level, and then the triangle springs onto the exact balance point,
  // so the sentence and the readouts only ever show one number.
  const balanced = Math.abs(mean - pivot) < 0.051;
  useEffect(() => {
    if (balanced && pivot !== mean) setPivot(mean);
  }, [balanced, pivot, mean]);
  // 5.5 stays "5.5"; 5.5833… shows as "5.58".
  const nice = (v: number) => (Math.abs(v * 10 - Math.round(v * 10)) < 1e-6 ? fmt(v, 1) : fmt(v, 2));
  const pivotDecimals = Math.abs(pivot * 10 - Math.round(pivot * 10)) < 1e-6 ? 1 : 2;
  // Heavier on the right (torque > 0) means the right end goes down: a clockwise (negative) tilt.
  const angle = balanced ? 0 : -clamp(torque * 0.03, -TILT_MAX, TILT_MAX);

  const ps = useSpringArray(pos, springs.follow);
  const pv = useSpring(pivot, springs.follow);
  const tilt = useSpring(angle, { stiffness: 90, damping: 9 }); // a soft wobble when it settles
  const markX = useSpring(mean, springs.gentle);

  // A point on the (unrotated) plank, rotated about the pivot: where to draw a stack's handle.
  const onBoard = (x: number, y: number) => {
    const dx = x - pv;
    const dy = y - PLANK_Y;
    return { x: pv + dx * Math.cos(tilt) - dy * Math.sin(tilt), y: PLANK_Y + dx * Math.sin(tilt) + dy * Math.cos(tilt) };
  };

  const side = torque > 0 ? 'right' : 'left';
  const formula = `(1×${fmt(pos[0], 1)} + 2×${fmt(pos[1], 1)} + 3×${fmt(pos[2], 1)}) ÷ 6`;

  return (
    <Playground
      explain={
        balanced ? (
          <>
            Level! It balances at <b>{nice(mean)}</b>. That is the average: <b>{formula} = {nice(mean)}</b>.
          </>
        ) : (
          <>
            The triangle is at <b>{nice(pivot)}</b> and the seesaw tips to the <b>{side}</b>: there is more weight on that side. Slide the triangle toward the {side} until it is level.
          </>
        )
      }
      controls={<Toggle label="Show the balance point" checked={hint} onChange={setHint} color={colors.ink} />}
      readouts={
        <>
          <Readout label="Triangle at" value={pivot} decimals={pivotDecimals} color={colors.teal} />
          <Readout label="Balance point (average)" value={hint || balanced ? mean : null} decimals={nice(mean).split('.')[1]?.length ?? 0} color={colors.accent} fallback="find it" />
        </>
      }
    >
      <Stage x={[-0.6, 10.6]} y={[-2.4, 3.4]} aspect={16 / 8} compactAspect={1.2} grid={false} axes={false} ticks={false} label={`A seesaw with block stacks at ${pos.map((p) => fmt(p, 1)).join(', ')} and its triangle at ${fmt(pivot, 1)}`}>
        <Segment from={{ x: -0.6, y: -2.1 }} to={{ x: 10.6, y: -2.1 }} color={colors.ink3} width={2} />
        {hint && <Segment from={{ x: markX, y: -2.1 }} to={{ x: markX, y: 3.2 }} color={colors.accent} dashed width={1.75} />}
        {hint && (
          <Label at={{ x: markX, y: 3.2 }} offset={[6, 4]} anchor="start" color={colors.accent} size={13}>
            balance <tspan className="kit-label--mono">{nice(mean)}</tspan>
          </Label>
        )}
        <Fulcrum x={pv} />
        <Board pivot={pv} angle={tilt}>
          <Plank />
          {ps.map((p, i) => (
            <Stack key={i} x={p} n={WEIGHTS[i]} />
          ))}
        </Board>
        {pos.map((p, i) => (
          <Handle
            key={i}
            value={{ x: p, y: PLANK_Y + WEIGHTS[i] * BLOCK + 0.35 }}
            shown={onBoard(ps[i], PLANK_Y + WEIGHTS[i] * BLOCK + 0.35)}
            onChange={(v) => setPos((old) => old.map((o, j) => (j === i ? v.x : o)))}
            constrain={(v) => ({ x: clamp(Math.round(v.x * 2) / 2, 0, 10), y: PLANK_Y + WEIGHTS[i] * BLOCK + 0.35 })}
            keyboard="x"
            step={0.5}
            bigStep={2}
            label={`Stack of ${WEIGHTS[i]} block${WEIGHTS[i] > 1 ? 's' : ''}`}
            valueText={(v) => `at ${fmt(v.x, 1)}`}
            hint={i === 2}
          />
        ))}
        <Handle
          value={{ x: pivot, y: -1.35 }}
          shown={{ x: pv, y: -1.35 }}
          onChange={(v) => setPivot(v.x)}
          constrain={(v) => ({ x: clamp(Math.round(v.x * 10) / 10, 0, 10), y: -1.35 })}
          keyboard="x"
          step={0.1}
          bigStep={1}
          color={colors.teal}
          label="Triangle under the seesaw"
          valueText={(v) => `at ${nice(v.x)}`}
        />
      </Stage>
    </Playground>
  );
}
