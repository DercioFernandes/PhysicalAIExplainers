/**
 * VectorDemo: an arrow is "walk this far right, then this far up". Kit demo for:
 * Stage (equal units), Handle (snapping toggle), Vector (glued + free-gliding), Segment, Label,
 * Readout, Toggle, Segmented, Button, Playground explain line.
 */
import { useState } from 'react';
import {
  Button,
  Handle,
  Label,
  Playground,
  Readout,
  Segment,
  Segmented,
  Stage,
  Toggle,
  Vector,
  colors,
  fmt,
  springs,
  useSpring2D,
} from '../index';
import type { Vec2 } from '../index';

const BOX: [[number, number], [number, number]] = [[-5.5, 5.5], [-4.5, 4.5]];
const SCALES = [
  { value: 2, label: '× 2' },
  { value: 0.5, label: '× ½' },
  { value: -1, label: '× −1' },
];

const steps = (v: number, pos: string, neg: string) => `${fmt(Math.abs(v), Number.isInteger(v) ? 0 : 1)} ${v >= 0 ? pos : neg}`;

export default function VectorDemo() {
  const [p, setP] = useState<Vec2>({ x: 3, y: 4 });
  const [snap, setSnap] = useState(true);
  const [k, setK] = useState(2);
  const shown = useSpring2D(p, springs.follow);

  const len = Math.hypot(p.x, p.y);
  const deg = (Math.atan2(p.y, p.x) * 180) / Math.PI;
  const kLabel = SCALES.find((s) => s.value === k)?.label ?? `× ${k}`;

  return (
    <Playground
      explain={
        <>
          Walk <b>{steps(p.x, 'right', 'left')}</b> and <b>{steps(p.y, 'up', 'down')}</b>: the arrow is{' '}
          <b>{fmt(len, Number.isInteger(len) ? 0 : 1)}</b> steps long. The blue copy {kLabel.replace('×', 'times')} is{' '}
          <b>{fmt(Math.abs(k) * len, 1)}</b> long{k < 0 ? ' and points the other way' : ''}.
        </>
      }
      controls={
        <>
          <Segmented label="Blue copy" value={k} onChange={setK} options={SCALES} />
          <Toggle label="Snap to whole steps" checked={snap} onChange={setSnap} />
          <Button
            variant="quiet"
            onClick={() => {
              const r = () => Math.round(Math.random() * 8 - 4);
              let n = { x: r(), y: r() };
              if (n.x === 0 && n.y === 0) n = { x: 2, y: -3 };
              setP(n);
            }}
          >
            Random arrow
          </Button>
        </>
      }
      readouts={
        <>
          <Readout label="Length" value={len} decimals={2} color={colors.accent} />
          <Readout label="Direction" value={deg} decimals={0} units="°" />
          <Readout label="Blue copy length" value={Math.abs(k) * len} decimals={2} color={colors.teal} />
        </>
      }
    >
      <Stage x={[-6, 6]} y={[-5, 5]} aspect="equal" xLabel="x" yLabel="y" label="An arrow from the centre that you can drag">
        {/* the walk: right/left first, then up/down */}
        <Segment from={{ x: 0, y: 0 }} to={{ x: shown.x, y: 0 }} dashed color={colors.ink3} />
        <Segment from={{ x: shown.x, y: 0 }} to={shown} dashed color={colors.ink3} />
        {Math.abs(p.x) >= 0.5 && (
          <Label at={{ x: shown.x / 2, y: 0 }} offset={[0, shown.y >= 0 ? 16 : -16]} color={colors.ink2} size={14}>
            {steps(p.x, 'right', 'left')}
          </Label>
        )}
        {Math.abs(p.y) >= 0.5 && (
          <Label at={{ x: shown.x, y: shown.y / 2 }} offset={[shown.x >= 0 ? 10 : -10, 0]} anchor={shown.x >= 0 ? 'start' : 'end'} color={colors.ink2} size={14}>
            {steps(p.y, 'up', 'down')}
          </Label>
        )}
        {/* The copy is NOT glued to the handle: it glides on its own spring (watch × −1 swing round). */}
        <Vector to={{ x: k * p.x, y: k * p.y }} color={colors.teal} width={3} />
        <Vector to={shown} animate={false} width={3.5} />
        <Handle
          value={p}
          shown={shown}
          onChange={setP}
          snap={snap ? 1 : 0.1}
          constrain={BOX}
          label="Tip of the arrow"
          valueText={(v) => `${steps(v.x, 'right', 'left')}, ${steps(v.y, 'up', 'down')}`}
        />
      </Stage>
    </Playground>
  );
}
