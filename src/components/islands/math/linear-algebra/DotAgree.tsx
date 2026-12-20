/**
 * DotAgree: the dot product measures how much two arrows agree.
 * Shine a light straight down onto the blue arrow's line: the teal arrow's shadow falls forward
 * (agree, positive), vanishes (right angle, zero) or falls backward (disagree, negative).
 */
import { useState } from 'react';
import { Handle, Line, Playground, Readout, Segment, Stage, Vector, colors, springs, useSpring2D, useStage } from '../../kit';
import type { Vec2 } from '../../kit';
import { dot, len, nice, pair, paren, scale } from './shared';

/** A thick, soft band from the origin along the blue line: the shadow. */
function Shadow({ to, color }: { to: Vec2; color: string }) {
  const st = useStage();
  const [x0, y0] = st.toPx(0, 0);
  const [x1, y1] = st.toPx(to.x, to.y);
  return <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={color} strokeWidth={12} strokeLinecap="round" opacity={0.35} />;
}

/** The small square mark for a right angle at `at`, between directions u and n (unit, world). */
function RightAngle({ at, u, n }: { at: Vec2; u: Vec2; n: Vec2 }) {
  const st = useStage();
  const k = 12 / st.unit.x;
  const p1 = { x: at.x + u.x * k, y: at.y + u.y * k };
  const p2 = { x: p1.x + n.x * k, y: p1.y + n.y * k };
  const p3 = { x: at.x + n.x * k, y: at.y + n.y * k };
  const P = (p: Vec2) => st.toPx(p.x, p.y).map((v) => v.toFixed(1)).join(',');
  return <path d={`M${P(p1)}L${P(p2)}L${P(p3)}`} fill="none" stroke={colors.ink3} strokeWidth={1.5} />;
}

export default function DotAgree() {
  const [a, setA] = useState<Vec2>({ x: 3, y: 1 });
  const [b, setB] = useState<Vec2>({ x: 1, y: 2 });
  const sa = useSpring2D(a, springs.follow);
  const sb = useSpring2D(b, springs.follow);

  const d = dot(a, b);
  const cos = d / (len(a) * len(b));
  const deg = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
  // shadow (projection) of the teal arrow onto the blue arrow's line, drawn from the smooth values
  const sbb = dot(sb, sb);
  const proj = sbb > 1e-9 ? scale(sb, dot(sa, sb) / sbb) : { x: 0, y: 0 };
  const u = len(sb) > 1e-9 ? scale(sb, 1 / len(sb)) : { x: 1, y: 0 };
  const toTip = { x: sa.x - proj.x, y: sa.y - proj.y };
  const nLen = len(toTip);
  const n = nLen > 1e-6 ? scale(toTip, 1 / nLen) : { x: -u.y, y: u.x };
  const back = dot(proj, u) < 0 ? -1 : 1;

  const sum = `${nice(a.x)} × ${paren(b.x)} + ${paren(a.y)} × ${paren(b.y)} = ${nice(d)}`;
  let verdict;
  if (d === 0) verdict = <>Zero: the arrows stand at a perfect right angle. They neither agree nor disagree, and the shadow vanishes.</>;
  else if (d > 0)
    verdict = (
      <>
        Positive: they mostly point the same way{deg < 1 ? ' (exactly the same way, in fact)' : ''}, so the teal arrow's shadow falls{' '}
        <b>forward</b> along the blue one.
      </>
    );
  else
    verdict = (
      <>
        Negative: they mostly point away from each other{deg > 179 ? ' (exactly opposite)' : ''}, so the shadow falls <b>backward</b>.
      </>
    );

  const shadowColor = d > 0 ? colors.accent : colors.ink;
  const valid = (prev: Vec2) => (v: Vec2) => (v.x === 0 && v.y === 0 ? prev : v);

  return (
    <Playground
      layout="side"
      explain={
        <>
          Multiply matching numbers and add: <b>{sum}</b>. {verdict}
        </>
      }
      readouts={
        <>
          <Readout label="Agreement (dot product)" value={d} decimals={0} color={shadowColor} big />
          <Readout label="Angle between them" value={deg} decimals={0} units="°" />
          <Readout label="Shadow length" value={(d / len(b))} decimals={2} />
        </>
      }
    >
      <Stage x={[-5, 5]} y={[-3.5, 3.5]} aspect="equal" xStep={1} yStep={1} label="A teal and a blue arrow, with the teal arrow's shadow on the blue arrow's line">
        <Line through={[{ x: 0, y: 0 }, sb]} color={colors.teal} width={1.25} dashed opacity={0.55} />
        {Math.abs(d) > 0 && <Shadow to={proj} color={shadowColor} />}
        <Segment from={sa} to={proj} dashed color={colors.ink3} width={1.75} />
        {nLen > 0.3 && len(proj) > 0.2 && <RightAngle at={proj} u={scale(u, -back)} n={n} />}
        <Vector to={sb} animate={false} color={colors.teal} width={3.5} />
        <Vector to={sa} animate={false} color={colors.accent} width={3.5} />
        <Handle value={b} shown={sb} onChange={setB} snap={1} constrain={(v) => valid(b)({ x: Math.max(-4, Math.min(4, v.x)), y: Math.max(-3, Math.min(3, v.y)) })} color={colors.teal} label="Tip of the blue arrow" valueText={(v) => `blue ${pair(v)}`} />
        <Handle value={a} shown={sa} onChange={setA} snap={1} constrain={(v) => valid(a)({ x: Math.max(-4, Math.min(4, v.x)), y: Math.max(-3, Math.min(3, v.y)) })} label="Tip of the teal arrow" valueText={(v) => `teal ${pair(v)}, dot product ${nice(dot(v, b))}`} />
      </Stage>
    </Playground>
  );
}
