/**
 * One idea: zoom in far enough on a smooth curve and it looks like a straight line.
 * Slide the zoom (or press the button) and watch the bend melt away.
 */
import { useState } from 'react';
import { Button, FunctionPlot, Line, Playground, Point, Readout, Segmented, Slider, Stage, Toggle, colors, fmt, springs, useSpring } from '../../kit';
import { useNarrow } from './shared';

const f = (x: number) => 0.9 * Math.sin(1.6 * x) + 0.3 * x;
const df = (x: number) => 1.44 * Math.cos(1.6 * x) + 0.3;

const SPOTS = {
  top: { label: 'A hilltop', x: 1.11 },
  steep: { label: 'A steep bit', x: 0 },
  bend: { label: 'A valley', x: 2.81 },
} as const;
type Spot = keyof typeof SPOTS;

const HALF_W = 3.2; // half the window width at 1× zoom
const ASPECT = 16 / 10;

/**
 * How far the curve strays from its straight tangent line inside the window, as a share of the
 * window height. Always measured for the same reference window (16:10), in world units, so the
 * number is identical on a phone and on a desktop even though phones show a taller canvas.
 */
function strayShare(x0: number, half: number) {
  const y0 = f(x0);
  const m = df(x0);
  let worst = 0;
  for (let i = 0; i <= 80; i++) {
    const x = x0 - half + (2 * half * i) / 80;
    worst = Math.max(worst, Math.abs(f(x) - (y0 + m * (x - x0))));
  }
  return worst / ((2 * half) / ASPECT);
}

export default function ZoomIn() {
  const [spot, setSpot] = useState<Spot>('top');
  const [z, setZ] = useState(0); // log10 of the zoom
  const [gliding, setGliding] = useState(false);
  const [showLine, setShowLine] = useState(false);

  const zs = useSpring(z, gliding ? springs.slow : springs.snappy);
  const x0Shown = useSpring(SPOTS[spot].x, springs.gentle);

  const narrow = useNarrow();
  const aspect = narrow ? 1.25 : ASPECT;
  const half = HALF_W / Math.pow(10, zs);
  const y0 = f(x0Shown);
  const vy = half / aspect;

  const zoom = Math.pow(10, z);
  const realHalf = HALF_W / zoom;
  const stray = strayShare(SPOTS[spot].x, realHalf) * 100;
  const zoomText = zoom < 10 ? fmt(zoom, 1) : fmt(zoom, 0);

  return (
    <Playground
      explain={
        <>
          At <b>{zoomText}×</b> zoom, the curve never strays more than <b>{stray < 0.01 ? 'a hair (under 0.01' : stray < 1 ? fmt(stray, 2) : fmt(stray, 1)}%{stray < 0.01 ? ')' : ''}</b> of the
          window away from a straight line.{' '}
          {stray < 1 ? 'To your eye it is a straight line now.' : 'Zoom in more and watch the bend melt away.'}
        </>
      }
      controls={
        <>
          <Segmented<Spot> label="Zoom in on" value={spot} onChange={setSpot} options={(Object.keys(SPOTS) as Spot[]).map((k) => ({ value: k, label: SPOTS[k].label }))} />
          <Slider
            label="Zoom"
            value={z}
            onChange={(v) => {
              setGliding(false);
              setZ(v);
            }}
            min={0}
            max={3}
            step={0.01}
            format={(v) => `${Math.pow(10, v) < 10 ? fmt(Math.pow(10, v), 1) : fmt(Math.pow(10, v), 0)}×`}
          />
          <Button
            variant="quiet"
            onClick={() => {
              setGliding(true);
              setZ(z > 2.5 ? 0 : 3);
            }}
          >
            {z > 2.5 ? 'Zoom back out' : 'Zoom in slowly'}
          </Button>
          <Toggle label="Show the straight line" checked={showLine} onChange={setShowLine} color={colors.teal} />
        </>
      }
      readouts={
        <>
          <Readout label="Zoom" value={zoom} decimals={zoom < 10 ? 1 : 0} units="×" />
          <Readout label="Bend you can see" value={stray} decimals={stray < 1 ? 2 : 1} units="%" color={colors.accent} />
        </>
      }
    >
      <Stage x={[x0Shown - half, x0Shown + half]} y={[y0 - vy, y0 + vy]} aspect={aspect} compactAspect={aspect} ticks={false} axes={false} label="A wavy curve seen through a zooming window">
        {showLine && <Line point={{ x: x0Shown, y: y0 }} slope={df(x0Shown)} color={colors.teal} width={2} dashed />}
        <FunctionPlot f={f} width={3.5} samples={300} />
        <Point at={{ x: x0Shown, y: y0 }} color={colors.accent} r={6.5} />
      </Stage>
    </Playground>
  );
}
