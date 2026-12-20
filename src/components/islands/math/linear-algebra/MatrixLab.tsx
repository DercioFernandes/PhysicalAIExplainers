/**
 * MatrixLab: what a matrix does to area. The shaded 1-by-1 square becomes a slanted box; its area
 * (with a minus sign when the picture gets mirrored) is the determinant. Presets glide smoothly
 * into each other; the two column arrows can also be dragged.
 * Replaces the old math/LinearTransform island.
 */
import { useState } from 'react';
import { Button, Handle, Label, Playground, Readout, Stage, Vector, colors, springs, useSpringArray } from '../../kit';
import type { Vec2 } from '../../kit';
import { ChipRow, House, MatrixView, Poly, WarpedGrid, apply, det, fromCols, nice, pair } from './shared';
import type { Mat } from './shared';

const C45 = Math.SQRT1_2;
const PRESETS: { name: string; m: Mat }[] = [
  { name: 'Stretch', m: [2, 0, 0, 1] },
  { name: 'Slant', m: [1, 1, 0, 1] },
  { name: 'Turn', m: [C45, -C45, C45, C45] },
  { name: 'Grow', m: [1.5, 0, 0, 1.5] },
  { name: 'Mirror', m: [-1, 0, 0, 1] },
  { name: 'Squash', m: [1, 2, 0.5, 1] },
];
const same = (a: Mat, b: Mat) => a.every((v, k) => Math.abs(v - b[k]) < 1e-9);
/** Columns of length 1 at a right angle: the matrix only turns (or mirrors), it never changes shape. */
const rigid = ([a, b, c, d]: Mat) =>
  Math.abs(a * a + c * c - 1) < 1e-3 && Math.abs(b * b + d * d - 1) < 1e-3 && Math.abs(a * b + c * d) < 1e-3;
const BOX: [[number, number], [number, number]] = [[-3, 3], [-3, 3]];

export default function MatrixLab() {
  const [m, setM] = useState<Mat>([2, 0, 0, 1]);
  const s = useSpringArray(m, springs.gentle) as Mat;
  const D = det(m);
  const Dr = Number(D.toFixed(2));
  const ci: Vec2 = { x: s[0], y: s[2] };
  const cj: Vec2 = { x: s[1], y: s[3] };
  const square = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }].map((p) => apply(s, p));
  const mid = apply(s, { x: 0.5, y: 0.5 });
  const flipped = Dr < 0;
  const fill = flipped ? colors.teal : colors.accent;

  let story;
  if (Dr === 0)
    story = (
      <>
        The two arrows lie on one line, so the square is squashed <b>flat</b>: area <b>0</b>. The whole picture collapses onto a line,
        and there is no way to un-squash it.
      </>
    );
  else if (flipped)
    story = (
      <>
        The square still covers <b>{nice(-D)}</b> {Math.abs(D) === 1 ? 'square' : 'squares'} of area, but the picture is{' '}
        <b>mirrored</b> (look at the door), so we put a minus sign on it: <b>{nice(D)}</b>.
      </>
    );
  else if (Dr === 1 && same(m, [1, 0, 0, 1]))
    story = (
      <>
        The arrows are back where they started, so nothing moved: the square is still the plain 1-by-1 square, area <b>1</b>.
      </>
    );
  else if (Dr === 1 && rigid(m))
    story = (
      <>
        The square just turned. Same shape, same size: area <b>1</b>.
      </>
    );
  else if (Dr === 1)
    story = (
      <>
        The square changed shape but still covers exactly <b>1</b> square of area: nothing got bigger or smaller.
      </>
    );
  else
    story = (
      <>
        The 1-by-1 square now covers <b>{nice(D)}</b> squares of area, so every shape, the house too, is <b>{nice(D)}</b> times{' '}
        {D > 1 ? 'bigger' : 'as big'}.
      </>
    );

  return (
    <Playground
      layout="side"
      explain={story}
      controls={
        <>
          <ChipRow label="Try a matrix">
            {PRESETS.map((p) => (
              <Button key={p.name} variant="quiet" aria-pressed={same(p.m, m)} onClick={() => setM(p.m)}>
                {p.name}
              </Button>
            ))}
          </ChipRow>
          <MatrixView m={m} decimals={2} />
        </>
      }
      readouts={
        <div className="la-wide">
          <Readout label="Area (determinant)" value={D} decimals={2} color={fill} big />
        </div>
      }
    >
      <Stage x={[-4.5, 4.5]} y={[-3.5, 3.5]} aspect="equal" xStep={1} yStep={1} ticks={false} label="A grid, a unit square and a house changed by a matrix">
        <WarpedGrid m={s} opacity={0.22} />
        <Poly points={square} color={fill} fill={fill} fillOpacity={0.28} width={2} />
        <House m={s} pre={{ x: -2.2, y: 0.3 }} />
        <Label at={mid} color={colors.ink} weight={750} size={14} mono>
          {Dr === 0 ? '' : nice(D)}
        </Label>
        <Vector to={cj} animate={false} color={colors.teal} width={3.5} />
        <Vector to={ci} animate={false} color={colors.accent} width={3.5} />
        <Handle value={{ x: m[1], y: m[3] }} shown={cj} onChange={(v) => setM(fromCols({ x: m[0], y: m[2] }, v))} snap={0.5} constrain={BOX} color={colors.teal} label="Blue column arrow" valueText={(v) => `blue arrow ${pair(v)}`} />
        <Handle value={{ x: m[0], y: m[2] }} shown={ci} onChange={(v) => setM(fromCols(v, { x: m[1], y: m[3] }))} snap={0.5} constrain={BOX} label="Teal column arrow" valueText={(v) => `teal arrow ${pair(v)}`} />
      </Stage>
    </Playground>
  );
}
