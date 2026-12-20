/**
 * ArrowLength: how long is an arrow? Build squares on the "across" and "up" sides and count the
 * little grid squares: together they fill the tilted square on the arrow itself (Pythagoras).
 */
import { useState } from 'react';
import { Handle, Label, Playground, Readout, Stage, Vector, colors, springs, useSpring2D } from '../../kit';
import type { Vec2 } from '../../kit';
import { Poly, nice } from './shared';

export default function ArrowLength() {
  const [p, setP] = useState<Vec2>({ x: 3, y: 4 });
  const s = useSpring2D(p, springs.follow);
  const a2 = p.x * p.x;
  const b2 = p.y * p.y;
  const c2 = a2 + b2;
  const L = Math.sqrt(c2);
  const whole = Number.isInteger(L);

  return (
    <Playground
      layout="side"
      explain={
        <>
          Across <b>{p.x}</b> and up <b>{p.y}</b>. The square on the across side holds {p.x} × {p.x} = <b>{a2}</b> little{' '}
          {a2 === 1 ? 'square' : 'squares'}, the one on the up side {p.y} × {p.y} = <b>{b2}</b>. Together that is <b>{c2}</b>, and the tilted square on
          the arrow holds exactly the same {c2}.{' '}
          {whole ? (
            <>
              Since {L} × {L} = {c2}, the arrow is <b>{L}</b> steps long.
            </>
          ) : (
            <>
              Which number times itself makes {c2}? About <b>{nice(L)}</b> (that is √{c2}), so the arrow is about{' '}
              <b>{nice(L)}</b> steps long.
            </>
          )}
        </>
      }
      readouts={
        <>
          <Readout label="Across square" value={a2} decimals={0} color={colors.accent} />
          <Readout label="Up square" value={b2} decimals={0} color={colors.teal} />
          <Readout label="Arrow length" value={L} decimals={2} color={colors.ink} big />
        </>
      }
    >
      <Stage x={[-4.5, 8.5]} y={[-4.5, 8.5]} aspect="equal" xStep={1} yStep={1} ticks={false} label="An arrow with a square built on each side of its right triangle">
        {/* across square (below), up square (to the right), arrow square (tilted, outside) */}
        <Poly points={[{ x: 0, y: 0 }, { x: s.x, y: 0 }, { x: s.x, y: -s.x }, { x: 0, y: -s.x }]} color={colors.accent} fill={colors.accent} fillOpacity={0.2} />
        <Poly points={[{ x: s.x, y: 0 }, { x: s.x + s.y, y: 0 }, { x: s.x + s.y, y: s.y }, { x: s.x, y: s.y }]} color={colors.teal} fill={colors.teal} fillOpacity={0.2} />
        <Poly points={[{ x: 0, y: 0 }, s, { x: s.x - s.y, y: s.y + s.x }, { x: -s.y, y: s.x }]} color={colors.ink3} fill={colors.ink} fillOpacity={0.08} />
        <Label at={{ x: s.x / 2, y: -s.x / 2 }} color={colors.accent} weight={750} mono>
          {a2}
        </Label>
        <Label at={{ x: s.x + s.y / 2, y: s.y / 2 }} color={colors.teal} weight={750} mono>
          {b2}
        </Label>
        <Label at={{ x: (s.x - s.y) / 2, y: (s.y + s.x) / 2 }} color={colors.ink} weight={750} mono>
          {c2}
        </Label>
        <Vector to={s} animate={false} width={3.5} color={colors.ink} />
        <Handle
          value={p}
          shown={s}
          onChange={setP}
          snap={1}
          constrain={[[1, 4], [1, 4]]}
          label="Tip of the arrow"
          valueText={(v) => `across ${v.x}, up ${v.y}, length ${nice(Math.hypot(v.x, v.y))}`}
        />
      </Stage>
    </Playground>
  );
}
