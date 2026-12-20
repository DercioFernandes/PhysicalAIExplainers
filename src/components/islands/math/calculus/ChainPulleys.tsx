/**
 * One idea (the chain rule): when one thing drives another that drives a third, the rates multiply.
 * A motor pulley drives a middle pulley by a belt; a second pulley on the same middle axle drives the wheel.
 * Two sliders set the two "turns per turn" numbers; the wheel's speed is their product.
 */
import { useEffect, useRef, useState } from 'react';
import { Button, Playground, Readout, Slider, Stage, colors, fmt, springs, useReducedMotion, useSpringArray, useStage } from '../../kit';
import { PauseIcon, PlayIcon } from './shared';

const A = { x: 1.5, r: 1.0 }; // motor pulley (world units)
const B = { x: 5.0, r2: 0.95 }; // middle axle; r2 = the small pulley that drives the wheel
const C = { x: 9.05 };
const MOTOR_TURNS_PER_S = 0.25; // a calm on-screen speed; the numbers are "per motor turn"

/** The two straight runs of an open belt around circles at (x1, 0, r1) and (x2, 0, r2). */
function beltPath(st: ReturnType<typeof useStage>, x1: number, r1: number, x2: number, r2: number) {
  const d = x2 - x1;
  const th = Math.acos((r1 - r2) / d);
  const pts = [1, -1].map((sgn) => {
    const n = { x: Math.cos(th), y: sgn * Math.sin(th) };
    return [st.toPx(x1 + r1 * n.x, r1 * n.y), st.toPx(x2 + r2 * n.x, r2 * n.y)];
  });
  return pts.map(([p, q]) => `M${p[0].toFixed(1)},${p[1].toFixed(1)}L${q[0].toFixed(1)},${q[1].toFixed(1)}`).join('');
}

function Pulley({ x, r, angle, fill, fillOpacity = 1, spokes = 3, label }: { x: number; r: number; angle: number; fill: string; fillOpacity?: number; spokes?: number; label?: string }) {
  const st = useStage();
  const [cx, cy] = st.toPx(x, 0);
  const rp = r * st.unit.x;
  const deg = (-angle * 180) / Math.PI; // SVG y points down; negate so positive = counter-clockwise on screen
  return (
    <g aria-hidden="true">
      <circle cx={cx} cy={cy} r={rp} fill={colors.canvas} />
      <circle cx={cx} cy={cy} r={rp} fill={fill} fillOpacity={fillOpacity} stroke={colors.ink} strokeWidth={2.5} />
      <g transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${deg.toFixed(2)})`}>
        {Array.from({ length: spokes }, (_, i) => {
          const a = (i * 2 * Math.PI) / spokes;
          return <line key={i} x1={0} y1={0} x2={(rp - 4) * Math.cos(a)} y2={(rp - 4) * Math.sin(a)} stroke={colors.ink} strokeWidth={2} strokeLinecap="round" />;
        })}
        {/* a bright mark on the rim, so turns are easy to count */}
        <circle cx={rp - 7} cy={0} r={4.5} fill={colors.accent} stroke={colors.canvas} strokeWidth={1.5} />
      </g>
      <circle cx={cx} cy={cy} r={4} fill={colors.ink} />
      {label && (
        <text className="kit-label" x={cx} y={cy + rp + 20} textAnchor="middle" fill={colors.ink2} fontSize={st.compact ? 14 : 15} fontWeight={600} dominantBaseline="middle">
          {label}
        </text>
      )}
    </g>
  );
}

const num = (v: number) => fmt(v, 2).replace(/\.?0+$/, '');

export default function ChainPulleys() {
  const [k1, setK1] = useState(2);
  const [k2, setK2] = useState(1.5);
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(true);
  // Angles (radians) of motor, middle and wheel. Advanced step by step, so changing a ratio never makes anything jump.
  const [ang, setAng] = useState({ a: 0.9, b: 1.8, c: 2.7 });
  const ratios = useRef({ k1, k2 });
  ratios.current = { k1, k2 };
  const wrap = useRef<HTMLDivElement>(null);

  // Radii follow the ratios: a belt makes the smaller pulley turn faster by (big radius ÷ small radius).
  const [rB, rC] = useSpringArray([A.r / k1, B.r2 / k2], springs.gentle);

  // Turn the motor while playing and on screen (no motion at all with reduced motion).
  useEffect(() => {
    if (!playing || reduced) return;
    let raf = 0;
    let visible = true;
    let last = performance.now();
    const io = typeof IntersectionObserver !== 'undefined' && wrap.current ? new IntersectionObserver(([e]) => (visible = e.isIntersecting)) : null;
    if (io && wrap.current) io.observe(wrap.current);
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (visible) {
        const da = dt * MOTOR_TURNS_PER_S * 2 * Math.PI;
        const { k1: r1, k2: r2 } = ratios.current;
        setAng((g) => ({ a: g.a + da, b: g.b + da * r1, c: g.c + da * r1 * r2 }));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io?.disconnect();
    };
  }, [playing, reduced]);

  const { a: aA, b: aB, c: aC } = ang;
  const total = k1 * k2;

  return (
    <Playground
      explain={
        <>
          The middle pulley turns <b>{num(k1)}</b> times for each motor turn. The wheel turns <b>{num(k2)}</b> times for each
          middle turn. So for each motor turn the wheel turns {num(k1)} × {num(k2)} = <b>{num(total)}</b> times.
        </>
      }
      controls={
        <>
          <Slider label="Middle turns per motor turn" value={k1} onChange={setK1} min={0.5} max={3} step={0.5} format={(v) => `${num(v)}×`} />
          <Slider label="Wheel turns per middle turn" value={k2} onChange={setK2} min={0.5} max={3} step={0.5} color={colors.teal} format={(v) => `${num(v)}×`} />
          {!reduced && (
            <Button variant="quiet" icon={playing ? <PauseIcon /> : <PlayIcon />} onClick={() => setPlaying((p) => !p)}>
              {playing ? 'Pause' : 'Turn'}
            </Button>
          )}
        </>
      }
      readouts={
        <>
          <Readout label="Motor" value={1} decimals={0} units="turn" />
          <Readout label="Middle" value={k1} units="turns" color={colors.ink3} />
          <Readout label="Wheel" value={total} units="turns" color={colors.accent} big />
        </>
      }
    >
      <div ref={wrap}>
        <Stage x={[0, 11]} y={[-2.6, 2.1]} aspect={2.4} compactAspect={1.6} grid={false} axes={false} ticks={false} label="A motor pulley, a middle pulley and a wheel linked by two belts">
          {(st) => {
            const bigFirst = rB >= B.r2;
            const middleBig = <Pulley key="mb" x={B.x} r={rB} angle={aB} fill={colors.accentSoft} spokes={4} />;
            const middleSmall = <Pulley key="ms" x={B.x} r={B.r2} angle={aB} fill={colors.teal} fillOpacity={0.22} spokes={3} />;
            return (
              <>
                {bigFirst ? middleBig : middleSmall}
                <path d={beltPath(st, A.x, A.r, B.x, rB)} stroke={colors.ink3} strokeWidth={3} strokeLinecap="round" />
                <path d={beltPath(st, B.x, B.r2, C.x, rC)} stroke={colors.teal} strokeWidth={3} strokeLinecap="round" />
                {bigFirst ? middleSmall : middleBig}
                <Pulley x={A.x} r={A.r} angle={aA} fill={colors.accentSoft} label="motor" />
                <Pulley x={C.x} r={rC} angle={aC} fill={colors.teal} fillOpacity={0.22} spokes={5} label="wheel" />
                <text className="kit-label" x={st.sx(B.x)} y={st.sy(0) + Math.max(rB, B.r2) * st.unit.x + 20} textAnchor="middle" fill={colors.ink2} fontSize={st.compact ? 14 : 15} fontWeight={600} dominantBaseline="middle">
                  middle
                </text>
              </>
            );
          }}
        </Stage>
      </div>
    </Playground>
  );
}
