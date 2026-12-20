/**
 * BasisLanding: a matrix is "where the two basic arrows land". Drag the teal arrow (one step right)
 * and the blue arrow (one step up) anywhere; the whole grid, a little house and a dot all follow.
 * The dot at (2, 1) is "2 teal steps and 1 blue step", before and after.
 */
import { useEffect, useState } from 'react';
import { Button, Handle, Playground, Point, Stage, Toggle, Vector, colors, springs, useSpring, useSpring2D } from '../../kit';
import type { Vec2 } from '../../kit';
import { House, I, MatrixView, VecReadout, WarpedGrid, add, apply, fromCols, lerpMat, pair, scale, useNarrow } from './shared';

const P: Vec2 = { x: 2, y: 1 };
const BOX: [[number, number], [number, number]] = [[-3, 3], [-3, 3]];

export default function BasisLanding() {
  const [i, setI] = useState<Vec2>({ x: 2, y: 1 });
  const [j, setJ] = useState<Vec2>({ x: -1, y: 2 });
  const [recipe, setRecipe] = useState(true);
  // "Watch it happen": t glides 0 → 1 from the plain grid to the current one.
  const [goal, setGoal] = useState(1);
  const [run, setRun] = useState(0);
  const t = useSpring(goal, goal === 0 ? { immediate: true } : springs.slow);
  useEffect(() => {
    if (run === 0) return;
    setGoal(0);
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setGoal(1)));
    return () => cancelAnimationFrame(id);
  }, [run]);

  const narrow = useNarrow();
  const si = useSpring2D(i, springs.follow);
  const sj = useSpring2D(j, springs.follow);
  const M = lerpMat(I, fromCols(si, sj), t);
  const ci = { x: M[0], y: M[2] };
  const cj = { x: M[1], y: M[3] };
  const m = fromCols(i, j);
  const lands = apply(m, P);
  const two = scale(ci, 2);
  const dotAt = apply(M, P);

  return (
    <Playground
      layout="side"
      explain={
        <>
          The teal arrow lands at <b>{pair(i)}</b> and the blue arrow at <b>{pair(j)}</b>. Everything else just follows. The
          dot started at (2, 1), which means "2 teal steps and 1 blue step". It still is, so it lands at 2 × {pair(i)} +{' '}
          {pair(j)} = <b>{pair(lands)}</b>.
        </>
      }
      controls={
        <>
          <MatrixView m={m} label="The matrix: teal column, blue column" decimals={1} />
          <Button onClick={() => setRun((r) => r + 1)}>Watch it happen</Button>
          <Toggle label="Show the dot's recipe" checked={recipe} onChange={setRecipe} />
          <Button
            variant="quiet"
            onClick={() => {
              setI({ x: 1, y: 0 });
              setJ({ x: 0, y: 1 });
            }}
          >
            Back to the plain grid
          </Button>
        </>
      }
      readouts={<VecReadout label="The dot lands at" v={lands} color={colors.ink} />}
    >
      <Stage x={narrow ? [-4, 5] : [-6.5, 6.5]} y={narrow ? [-2.5, 5.5] : [-4.5, 6]} aspect="equal" xStep={1} yStep={1} ticks={false} label="A grid carried along by two draggable arrows, with a house and a dot">
        <WarpedGrid m={M} />
        <House m={M} />
        {recipe && (
          <>
            <Vector from={ci} to={two} animate={false} color={colors.accent} width={2} />
            <Vector from={two} to={add(two, cj)} animate={false} color={colors.teal} width={2} />
          </>
        )}
        <Point at={dotAt} r={6.5} color={colors.ink} />
        <Vector to={cj} animate={false} color={colors.teal} width={4} />
        <Vector to={ci} animate={false} color={colors.accent} width={4} />
        <Handle value={j} shown={cj} onChange={setJ} snap={0.5} constrain={BOX} color={colors.teal} label="Where the blue arrow (one step up) lands" valueText={(v) => `blue arrow at ${pair(v)}`} />
        <Handle value={i} shown={ci} onChange={setI} snap={0.5} constrain={BOX} label="Where the teal arrow (one step right) lands" valueText={(v) => `teal arrow at ${pair(v)}`} />
      </Stage>
    </Playground>
  );
}
