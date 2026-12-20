/**
 * One idea: the bell curve has a middle (where guesses pile up) and a spread (how wide they scatter).
 * The reader drags the top of the bell: left/right moves the middle, up/down makes it taller and thinner.
 * The total area is always 1, which is WHY taller means thinner.
 *
 * Story: a robot measures how far away a wall is; the bell shows where its readings land.
 */
import { useState } from 'react';
import { Area, FunctionPlot, Handle, Label, Playground, Readout, Segment, Stage, Toggle, clamp, colors, fmt, springs, useSpring2D } from '../../kit';
import type { Vec2 } from '../../kit';
import { AXIS_NAME_PAD, AxisNameBelow, normalPdf } from './lib';

const ROOT2PI = Math.sqrt(2 * Math.PI);
const toSigma = (peak: number) => 1 / (peak * ROOT2PI);
const toPeak = (sigma: number) => 1 / (sigma * ROOT2PI);
const S_MIN = 0.25;
const S_MAX = 1.6;

export default function BellCurve() {
  const [p, setP] = useState<Vec2>({ x: 3, y: toPeak(0.6) });
  const [two, setTwo] = useState(false);
  const shown = useSpring2D(p, springs.follow);
  const mu = p.x;
  const sigma = toSigma(p.y);
  const sm = shown.x;
  const ss = toSigma(shown.y);
  const f = (x: number) => normalPdf(x, sm, ss);
  const kink = shown.y * Math.exp(-0.5); // the curve's height one spread away from the middle

  return (
    <Playground
      explain={
        <>
          The middle is at <b>{fmt(mu, 1)} m</b> and the spread is <b>{fmt(sigma, 2)} m</b>. About <b>68 of every 100</b> readings land between{' '}
          <b>{fmt(mu - sigma, 2)}</b> and <b>{fmt(mu + sigma, 2)} m</b>
          {two && (
            <>
              , and about <b>95</b> between <b>{fmt(mu - 2 * sigma, 2)}</b> and <b>{fmt(mu + 2 * sigma, 2)} m</b>
            </>
          )}
          . Pull the top up and the bell gets thinner: the total is always <b>1</b>.
        </>
      }
      controls={<Toggle label="Show two spreads (95 in 100)" checked={two} onChange={setTwo} color={colors.teal} />}
      readouts={
        <>
          <Readout label="Middle (mean)" value={mu} decimals={1} units="m" color={colors.accent} />
          <Readout label="Spread" value={sigma} decimals={2} units="m" color={colors.teal} />
          <Readout label="Total area" value={1} decimals={2} />
        </>
      }
    >
      <Stage x={[0, 6]} y={[0, 1.8]} aspect={16 / 8} compactAspect={1.15} xStep={1} yStep={0.5} padding={{ bottom: AXIS_NAME_PAD }} label={`A bell curve with middle ${fmt(mu, 1)} metres and spread ${fmt(sigma, 2)} metres`}>
        {two && <Area f={f} a={sm - 2 * ss} b={sm + 2 * ss} color={colors.teal} opacity={0.16} />}
        <Area f={f} a={sm - ss} b={sm + ss} color={colors.accent} opacity={0.28} />
        <FunctionPlot f={f} color={colors.ink} width={2.75} />
        <Segment from={{ x: sm, y: 0 }} to={{ x: sm, y: shown.y }} color={colors.accent} dashed width={1.75} />
        <Segment from={{ x: sm, y: kink }} to={{ x: sm + ss, y: kink }} color={colors.teal} width={2.5} />
        <Label at={{ x: sm + ss / 2, y: kink }} offset={[0, -13]} color={colors.teal} size={14}>
          spread
        </Label>
        <Label at={{ x: sm, y: Math.max(0.12, shown.y * 0.25) }} offset={[0, 0]} color={colors.accent} size={14} mono>
          68%
        </Label>
        <AxisNameBelow>distance to the wall (m)</AxisNameBelow>
        <Handle
          value={p}
          shown={shown}
          onChange={setP}
          constrain={(v) => ({ x: clamp(Math.round(v.x * 10) / 10, 0.8, 5.2), y: clamp(v.y, toPeak(S_MAX), toPeak(S_MIN)) })}
          step={0.1}
          label="Top of the bell"
          valueText={(v) => `middle ${fmt(v.x, 1)} metres, spread ${fmt(toSigma(v.y), 2)} metres`}
        />
      </Stage>
    </Playground>
  );
}
