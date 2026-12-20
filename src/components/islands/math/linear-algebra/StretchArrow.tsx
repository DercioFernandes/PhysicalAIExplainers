/**
 * StretchArrow: multiplying an arrow by a number stretches it, shrinks it, or (negative) flips it.
 * Slide the number; drag the original arrow too.
 */
import { useState } from 'react';
import { Button, Handle, Line, Playground, Point, Slider, Stage, Vector, colors, fmt, springs, useSpring, useSpring2D } from '../../kit';
import type { Vec2 } from '../../kit';
import { VecReadout, pair, scale } from './shared';

export default function StretchArrow() {
  const [p, setP] = useState<Vec2>({ x: 2, y: 1 });
  const [k, setK] = useState(2);
  const sp = useSpring2D(p, springs.follow);
  const sk = useSpring(k, springs.snappy);
  const out = scale(p, k);
  const kTxt = fmt(k, 1);

  let story: string;
  if (Math.abs(k) < 0.05) story = 'The arrow shrinks to nothing: just a dot at the start.';
  else if (Math.abs(k - 1) < 0.05) story = 'Times 1 changes nothing: the copy sits right on top.';
  else if (Math.abs(k + 1) < 0.05) story = 'Times −1 flips it to point the exact opposite way, same length.';
  else if (k > 1) story = `Same direction, ${kTxt} times as long.`;
  else if (k > 0) story = `Same direction, shrunk to ${kTxt} of the length.`;
  else if (k > -1) story = `It flips around and shrinks to ${fmt(-k, 1)} of the length.`;
  else story = `It flips around and is ${fmt(-k, 1)} times as long.`;

  return (
    <Playground
      layout="side"
      explain={
        <>
          Times <b>{kTxt}</b>: {story} Every number gets multiplied: <b>{pair(p)}</b> becomes <b>{pair(out)}</b>.
        </>
      }
      controls={
        <>
          <Slider label="Multiply by" value={k} onChange={setK} min={-2} max={3} step={0.1} color={colors.teal} />
          <Button variant="quiet" onClick={() => setK((x) => Number((-x).toFixed(1)))}>
            Flip the sign
          </Button>
        </>
      }
      readouts={
        <>
          <VecReadout label="Your arrow" v={p} color={colors.accent} />
          <VecReadout label={`Times ${kTxt}`} v={out} color={colors.teal} />
        </>
      }
    >
      <Stage x={[-6.5, 6.5]} y={[-4.5, 4.5]} aspect="equal" xStep={1} yStep={1} label="An arrow and a stretched copy of it">
        {/* the arrow's line, with dots where whole copies would end */}
        <Line through={[{ x: 0, y: 0 }, sp]} color={colors.ink3} width={1.25} dashed opacity={0.6} />
        {[-2, -1, 1, 2, 3].map((n) => (
          <Point key={n} at={scale(sp, n)} r={3.5} color={colors.ink3} />
        ))}
        <Vector to={scale(sp, sk)} animate={false} color={colors.teal} width={5} />
        <Vector to={sp} animate={false} width={3} />
        <Handle
          value={p}
          shown={sp}
          onChange={(n) => (n.x === 0 && n.y === 0 ? undefined : setP(n))}
          snap={0.5}
          constrain={[[-2, 2], [-1.5, 1.5]]}
          label="Tip of your arrow"
          valueText={(v) => `your arrow ${pair(v)}, copy ${pair(scale(v, k))}`}
        />
      </Stage>
    </Playground>
  );
}
