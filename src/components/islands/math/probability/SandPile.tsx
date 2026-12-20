/**
 * One idea: drop many outcomes into buckets and they pile into a shape. With lots of grains and
 * thin buckets, the bumpy pile turns into a smooth curve: the distribution.
 *
 * The story: a toy car is pushed across the floor again and again, and we mark where it stops.
 * It usually stops on the rug (around 2.5 m), sometimes rolls on to the wooden floor (around 4.6 m).
 *
 * The pile is drawn as a step outline sampled on a fixed fine grid, so changing the bucket width
 * or the number of grains MORPHS the pile (every sample springs) instead of swapping bars.
 */
import { useMemo, useState } from 'react';
import { FunctionPlot, Playground, Slider, Stage, Toggle, colors, fmt, springs, useSpring, useSpringArray, useStage } from '../../kit';
import { AXIS_NAME_PAD, AxisNameBelow, gauss, mulberry32, normalPdf } from './lib';

const X0 = 0;
const X1 = 6.5;
const GRID = 260;
const COUNTS = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
const W_RUG = 0.7;
const density = (x: number) => W_RUG * normalPdf(x, 2.5, 0.5) + (1 - W_RUG) * normalPdf(x, 4.6, 0.4);

/** 5000 stopping spots, the same every visit. */
const SAMPLES = (() => {
  const rng = mulberry32(31);
  const out: number[] = [];
  for (let i = 0; i < 5000; i++) {
    const rug = rng() < W_RUG;
    out.push(rug ? 2.5 + 0.5 * gauss(rng) : 4.6 + 0.4 * gauss(rng));
  }
  return out;
})();

const XS = Array.from({ length: GRID + 1 }, (_, i) => X0 + ((X1 - X0) * i) / GRID);

function Pile({ ys }: { ys: number[] }) {
  const st = useStage();
  let d = `M${st.sx(XS[0]).toFixed(1)},${st.sy(0).toFixed(1)}`;
  for (let i = 0; i < XS.length; i++) d += `L${st.sx(XS[i]).toFixed(1)},${st.sy(Math.max(0, ys[i])).toFixed(1)}`;
  d += `L${st.sx(XS[XS.length - 1]).toFixed(1)},${st.sy(0).toFixed(1)}Z`;
  return <path d={d} fill={colors.accent} fillOpacity={0.32} stroke={colors.accent} strokeWidth={1.75} strokeLinejoin="round" clipPath={st.clip} />;
}

export default function SandPile() {
  const [ci, setCi] = useState(2);
  const [w, setW] = useState(0.5);
  const [curve, setCurve] = useState(false);
  const n = COUNTS[ci];

  const { heights, best } = useMemo(() => {
    const bins = Math.ceil((X1 - X0) / w);
    const c = new Array(bins).fill(0);
    for (let i = 0; i < n; i++) {
      const b = Math.floor((SAMPLES[i] - X0) / w);
      if (b >= 0 && b < bins) c[b]++;
    }
    let bi = 0;
    for (let b = 1; b < bins; b++) if (c[b] > c[bi]) bi = b;
    // Height = share of grains per metre, so the total area of the pile is always 1 (it can sit on the curve).
    const h = XS.map((x) => {
      const b = Math.min(bins - 1, Math.floor((x - X0) / w + 1e-9));
      return c[b] / (n * w);
    });
    return { heights: h, best: { lo: X0 + bi * w, hi: X0 + (bi + 1) * w, count: c[bi], tied: c.filter((v) => v === c[bi]).length > 1 } };
  }, [n, w]);

  const shown = useSpringArray(heights, springs.gentle);
  const yTop = useSpring(Math.max(0.95, Math.max(...heights) * 1.1), springs.gentle);
  const smooth = n >= 1000 && w <= 0.2;

  return (
    <Playground
      explain={
        <>
          <b>{n}</b> pushes, sorted into buckets <b>{fmt(w, 2)} m</b> wide. {best.tied ? 'One of the biggest piles' : 'The biggest pile'} is between <b>{fmt(best.lo, 2)}</b> and <b>{fmt(best.hi, 2)} m</b>,
          with <b>{best.count}</b> of the {n} stops. {smooth ? 'Lots of grains and thin buckets: the pile has become a smooth shape with two humps.' : n < 200 ? 'Few grains: the pile is spiky and changes a lot.' : 'Thinner buckets and more grains make the outline smoother.'}
        </>
      }
      controls={
        <>
          <Slider label="Grains of sand (pushes)" value={ci} onChange={setCi} min={0} max={COUNTS.length - 1} step={1} format={(v) => String(COUNTS[Math.round(v)])} valueText={(v) => `${COUNTS[Math.round(v)]} grains`} />
          <Slider label="Bucket width" value={w} onChange={setW} min={0.1} max={1} step={0.05} units="m" color={colors.teal} />
          <Toggle label="Show the smooth curve" checked={curve} onChange={setCurve} color={colors.ink} />
        </>
      }
    >
      <Stage x={[X0, X1]} y={[0, yTop]} aspect={16 / 8} compactAspect={1.2} xStep={1} yStep={yTop > 1.6 ? 0.5 : 0.2} padding={{ bottom: AXIS_NAME_PAD }} label={`A pile of ${n} stopping spots in buckets ${fmt(w, 2)} metres wide`}>
        <Pile ys={shown} />
        {curve && <FunctionPlot f={density} color={colors.ink} width={2.5} />}
        <AxisNameBelow>where it stopped (m)</AxisNameBelow>
      </Stage>
    </Playground>
  );
}
