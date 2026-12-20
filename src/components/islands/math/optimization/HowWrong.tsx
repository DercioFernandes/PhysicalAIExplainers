/**
 * One idea: "how wrong is my guess?" can be ONE number. Drag the two ends of a line through
 * five dots; the misses (gaps) and their total update live. Optional: square the misses.
 */
import { useState } from 'react';
import { Handle, Line, Playground, Point, Segment, Stage, Toggle, colors, fmt, springs, useSpring, useStage } from '../../kit';
import { DRIVE, bestLine } from './lib';
import { Clip, Num } from './parts';

const XA = 0.5;
const XB = 5.5;
const BEST = bestLine(DRIVE);
const bestSq = DRIVE.reduce((s, p) => s + (BEST.a + BEST.b * p.x - p.y) ** 2, 0);

/** Line through the two handles, evaluated at x. */
const lineAt = (ya: number, yb: number, x: number) => ya + ((yb - ya) * (x - XA)) / (XB - XA);

function Squares({ ya, yb }: { ya: number; yb: number }) {
  const st = useStage();
  return (
    <g aria-hidden="true">
      {DRIVE.map((p, i) => {
        const yl = lineAt(ya, yb, p.x);
        const e = Math.abs(yl - p.y);
        const side = e * st.unit.x; // equal aspect: one unit is the same length both ways
        const top = st.sy(Math.max(yl, p.y));
        return <rect key={i} x={st.sx(p.x)} y={top} width={side} height={side} fill={colors.teal} fillOpacity={0.2} rx={2} />;
      })}
    </g>
  );
}

export default function HowWrong() {
  const [ya, setYa] = useState(3.6);
  const [yb, setYb] = useState(2.2);
  const [squared, setSquared] = useState(false);
  const sa = useSpring(ya, springs.follow);
  const sb = useSpring(yb, springs.follow);

  const errs = DRIVE.map((p) => lineAt(ya, yb, p.x) - p.y);
  const total = errs.reduce((s, e) => s + Math.abs(e), 0);
  const sq = errs.reduce((s, e) => s + e * e, 0);
  const score = squared ? sq : total;

  // Which end would help most? (The slope of the squared score with respect to each end.)
  const gA = errs.reduce((s, e, i) => s + 2 * e * (1 - (DRIVE[i].x - XA) / (XB - XA)), 0);
  const gB = errs.reduce((s, e, i) => s + 2 * e * ((DRIVE[i].x - XA) / (XB - XA)), 0);
  const useA = Math.abs(gA) > Math.abs(gB);
  const g = useA ? gA : gB;
  const close = sq <= bestSq * 1.12 + 0.03;

  const onLeft = (v: { x: number; y: number }) => ({ x: XA, y: Math.min(5.8, Math.max(0.2, v.y)) });
  const onRight = (v: { x: number; y: number }) => ({ x: XB, y: Math.min(5.8, Math.max(0.2, v.y)) });

  return (
    <Playground
      layout="side"
      explain={
        close ? (
          <>
            Your line misses the dots by <b>{fmt(score, 1)}</b> in total{squared ? ' (squared)' : ''}. That is about as close as any straight
            line can get to these five dots.
          </>
        ) : (
          <>
            Your line misses the dots by <b>{fmt(score, 1)}</b> in total{squared ? ' (squared)' : ''}. Move the <b>{useA ? 'left' : 'right'} end{' '}
            {g > 0 ? 'down' : 'up'}</b> to do better.
          </>
        )
      }
      controls={<Toggle label="Square each miss" checked={squared} onChange={setSquared} color={colors.teal} />}
      readouts={
        <>
          <Num label={squared ? 'Total squared miss' : 'Total miss'} value={score} decimals={1} color={colors.teal} big />
          <Num label="Biggest single miss" value={Math.max(...errs.map(Math.abs))} decimals={1} />
        </>
      }
    >
      <Stage x={[0, 6]} y={[0, 6]} aspect="equal" xLabel="seconds" yLabel="metres" label="Five dots and a straight line you can move by its two ends">
        <Clip>
          {squared && <Squares ya={sa} yb={sb} />}
          {DRIVE.map((p, i) => (
            <Segment key={i} from={p} to={{ x: p.x, y: lineAt(sa, sb, p.x) }} color={colors.teal} width={3} />
          ))}
        </Clip>
        <Line through={[{ x: XA, y: sa }, { x: XB, y: sb }]} color={colors.accent} width={3} />
        {DRIVE.map((p, i) => (
          <Point key={i} at={p} color={colors.ink} r={6} />
        ))}
        <Handle value={{ x: XA, y: ya }} shown={{ x: XA, y: sa }} onChange={(v) => setYa(v.y)} constrain={onLeft} snap={0.1} keyboard="y" label="Left end of the line" valueText={(v) => `height ${fmt(v.y, 1)}`} />
        <Handle value={{ x: XB, y: yb }} shown={{ x: XB, y: sb }} onChange={(v) => setYb(v.y)} constrain={onRight} snap={0.1} keyboard="y" label="Right end of the line" valueText={(v) => `height ${fmt(v.y, 1)}`} />
      </Stage>
    </Playground>
  );
}
