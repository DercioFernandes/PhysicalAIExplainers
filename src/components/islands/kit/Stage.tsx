/**
 * <Stage>: a responsive SVG canvas with a maths coordinate system (y points UP).
 *
 * The SVG's viewBox width always equals its real on-screen width, so 1 unit = 1 CSS pixel:
 * text and strokes stay crisp and the same size on a phone and a desktop, and pointer maths is exact.
 * Shapes inside read the coordinate system with `useStage()` (or the render-prop form).
 *
 *   <Stage x={[-5, 5]} y={[-3, 3]} label="A curve you can drag">
 *     <FunctionPlot f={Math.sin} />
 *     <Handle ... />
 *   </Stage>
 */
import { createContext, useCallback, useContext, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import type { Vec2 } from './motion';
import './kit.css';

export interface StageApi {
  /** World → stage pixels. */
  toPx: (x: number, y: number) => [number, number];
  sx: (x: number) => number;
  sy: (y: number) => number;
  /** Stage pixels → world. */
  fromPx: (px: number, py: number) => Vec2;
  /** A pointer/mouse/touch event → world coordinates (correct under any CSS scaling). */
  fromEvent: (e: { clientX: number; clientY: number }) => Vec2;
  /** Full SVG size in px. */
  width: number;
  height: number;
  /** The plot rectangle inside the padding, in px. */
  plot: { left: number; top: number; right: number; bottom: number; w: number; h: number };
  x: [number, number];
  y: [number, number];
  /** Pixels per world unit along each axis. */
  unit: { x: number; y: number };
  /** Grid steps in world units. */
  step: { x: number; y: number };
  /** True on narrow stages (< 480px): use bigger targets, fewer labels. */
  compact: boolean;
  /** clip-path url that trims drawings to the plot rectangle: clipPath={api.clip}. */
  clip: string;
}

const StageCtx = createContext<StageApi | null>(null);

/** Read the stage's coordinate system from inside any shape. */
export function useStage(): StageApi {
  const s = useContext(StageCtx);
  if (!s) throw new Error('useStage() must be used inside <Stage>.');
  return s;
}

type Pad = { top: number; right: number; bottom: number; left: number };

export interface StageProps {
  /** World x range shown. */
  x: [number, number];
  /** World y range shown. */
  y: [number, number];
  /** Accessible name for the whole figure. */
  label: string;
  /** width / height of the SVG, or 'equal' for square units (circles stay round). Default 16/10. */
  aspect?: number | 'equal';
  /** Aspect used when the stage is narrower than 480px. Default: min(aspect, 1.2) so phones get a taller canvas. */
  compactAspect?: number | 'equal';
  /** Inner padding in px (number or per side). Default: just enough for tick labels. */
  padding?: number | Partial<Pad>;
  /** Soft background grid. Default true. */
  grid?: boolean;
  /** The x = 0 and y = 0 lines. Default true. */
  axes?: boolean;
  /** Numbers along the axes. Default true. */
  ticks?: boolean;
  /** Override the automatic grid/tick spacing (world units). */
  xStep?: number;
  yStep?: number;
  /** Small axis names, e.g. "x" and "y", drawn at the positive ends. */
  xLabel?: string;
  yLabel?: string;
  /** Pointer events on the background, already in world coordinates. */
  onPointerDown?: (p: Vec2, e: ReactPointerEvent<SVGSVGElement>) => void;
  onPointerMove?: (p: Vec2, e: ReactPointerEvent<SVGSVGElement>) => void;
  onPointerUp?: (p: Vec2, e: ReactPointerEvent<SVGSVGElement>) => void;
  children?: ReactNode | ((api: StageApi) => ReactNode);
  className?: string;
  style?: CSSProperties;
}

/** A "nice" step (1, 2 or 5 × 10ⁿ) so that `span` holds about `count` steps. */
export function niceStep(span: number, count: number): number {
  const raw = span / Math.max(1, count);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / mag;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * mag;
}

function ticksFor([lo, hi]: [number, number], step: number): number[] {
  const out: number[] = [];
  const decimals = Math.max(0, -Math.floor(Math.log10(step)) + 1);
  for (let i = Math.ceil(lo / step - 1e-9); i * step <= hi + 1e-9; i++) out.push(Number((i * step).toFixed(decimals)));
  return out;
}

/** How many minor cells per major cell: the finest split that keeps minor lines >= 22px apart (0 = none). */
function minorDiv(step: number, pxPerUnit: number) {
  const lead = Math.round(step / Math.pow(10, Math.floor(Math.log10(step))));
  const options = lead === 2 ? [4, 2] : lead === 5 ? [5] : [5, 2];
  for (const d of options) if ((step / d) * pxPerUnit >= 22) return d;
  return 0;
}

const tickText = (v: number) => {
  const s = Number(v.toPrecision(6)).toString();
  return s.replace('-', '−');
};

export function Stage({
  x,
  y,
  label,
  aspect = 16 / 10,
  compactAspect,
  padding,
  grid = true,
  axes = true,
  ticks = true,
  xStep,
  yStep,
  xLabel,
  yLabel,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  children,
  className,
  style,
}: StageProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(640); // SSR guess; corrected on mount
  const clipId = `kit-clip-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  // Track the real width so 1 viewBox unit = 1 CSS px.
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = (w: number) => setWidth((old) => (Math.abs(old - w) >= 1 ? Math.round(w) : old));
    measure(el.getBoundingClientRect().width);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => measure(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const api = useMemo<StageApi>(() => {
    const W = Math.max(200, width);
    const compact = W < 480;
    const [x0, x1] = x;
    const [y0, y1] = y;
    // Tick labels sit along the axes when the origin is inside; otherwise they need room outside.
    const yLabelsOutside = ticks && !(x0 < 0 && x1 > 0);
    const xLabelsOutside = ticks && !(y0 < 0 && y1 > 0);
    const base = typeof padding === 'number' ? padding : 14;
    const pad: Pad = {
      top: base,
      right: base,
      bottom: xLabelsOutside ? Math.max(base, 30) : base,
      left: yLabelsOutside ? Math.max(base, 40) : base,
      ...(typeof padding === 'object' ? padding : {}),
    };
    const plotW = W - pad.left - pad.right;
    const asp = compact ? (compactAspect ?? (aspect === 'equal' ? 'equal' : Math.min(aspect, 1.2))) : aspect;
    const H = asp === 'equal' ? plotW * ((y1 - y0) / (x1 - x0)) + pad.top + pad.bottom : W / asp;
    const plotH = H - pad.top - pad.bottom;
    const ux = plotW / (x1 - x0);
    const uy = plotH / (y1 - y0);
    const sx = (v: number) => pad.left + (v - x0) * ux;
    const sy = (v: number) => pad.top + (y1 - v) * uy;
    const target = compact ? 60 : 90; // ideal px between major lines
    let stepX = xStep ?? niceStep(x1 - x0, plotW / target);
    let stepY = yStep ?? niceStep(y1 - y0, plotH / target);
    if (asp === 'equal' && !xStep && !yStep) stepX = stepY = Math.max(stepX, stepY);
    return {
      toPx: (a, b) => [sx(a), sy(b)],
      sx,
      sy,
      fromPx: (px, py) => ({ x: x0 + (px - pad.left) / ux, y: y1 - (py - pad.top) / uy }),
      fromEvent(e) {
        const r = svgRef.current?.getBoundingClientRect();
        if (!r || r.width === 0) return { x: 0, y: 0 };
        const px = ((e.clientX - r.left) / r.width) * W;
        const py = ((e.clientY - r.top) / r.height) * H;
        return { x: x0 + (px - pad.left) / ux, y: y1 - (py - pad.top) / uy };
      },
      width: W,
      height: H,
      plot: { left: pad.left, top: pad.top, right: W - pad.right, bottom: H - pad.bottom, w: plotW, h: plotH },
      x,
      y,
      unit: { x: ux, y: uy },
      step: { x: stepX, y: stepY },
      compact,
      clip: `url(#${clipId})`,
    };
    // x/y arrays are compared by value so inline literals don't rebuild every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, x[0], x[1], y[0], y[1], aspect, compactAspect, JSON.stringify(padding), ticks, xStep, yStep, clipId]);

  const { plot, step, sx, sy, width: W, height: H } = api;
  const xt = ticksFor(x, step.x);
  const yt = ticksFor(y, step.y);
  const dx = minorDiv(step.x, api.unit.x);
  const dy = minorDiv(step.y, api.unit.y);
  const xMinor = dx ? ticksFor(x, step.x / dx) : [];
  const yMinor = dy ? ticksFor(y, step.y / dy) : [];
  const originX = x[0] < 0 && x[1] > 0 ? sx(0) : null;
  const originY = y[0] < 0 && y[1] > 0 ? sy(0) : null;
  // Where the numbers go. Inside the plot they sit in the corner beside their grid line (never ON it,
  // so a line can't read as a minus sign). With an axis off-screen they go outside the plot edge.
  const est = (v: number) => tickText(v).length * 7.4; // mono 12px ≈ 7.2px per glyph
  const xTick = (v: number) =>
    originY !== null
      ? { x: sx(v) + 4, y: originY + 15, anchor: 'start' as const, fits: sx(v) + 4 + est(v) <= W - 2 }
      : { x: sx(v), y: plot.bottom + 19, anchor: 'middle' as const, fits: true };
  const yTick = (v: number) =>
    originX !== null
      ? { x: originX - 5, y: sy(v) - 5, anchor: 'end' as const, fits: sy(v) - 16 >= 0 }
      : { x: plot.left - 8, y: sy(v) + 4, anchor: 'end' as const, fits: true };
  // The single "0" at the origin owns the corner below-left of it; a neighbouring tick label
  // that would run into it (small stages, units under ~30px) is skipped instead of piling up.
  const zeroBox = originX !== null && originY !== null
    ? { l: originX - 5 - est(0) - 3, r: originX - 2, t: originY + 2, b: originY + 18 }
    : null;
  const hitsZero = (l: number, r: number, t: number, b: number) =>
    !!zeroBox && l < zeroBox.r && r > zeroBox.l && t < zeroBox.b && b > zeroBox.t;

  const handle = useCallback(
    (cb?: (p: Vec2, e: ReactPointerEvent<SVGSVGElement>) => void) =>
      cb ? (e: ReactPointerEvent<SVGSVGElement>) => cb(api.fromEvent(e), e) : undefined,
    [api],
  );

  return (
    <div ref={wrapRef} className={`kit-stage${className ? ` ${className}` : ''}`} style={style}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        role="group"
        aria-label={label}
        onPointerDown={handle(onPointerDown)}
        onPointerMove={handle(onPointerMove)}
        onPointerUp={handle(onPointerUp)}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={plot.left} y={plot.top} width={plot.w} height={plot.h} />
          </clipPath>
        </defs>

        {grid && (
          <g aria-hidden="true">
            <g className="kit-grid kit-grid--minor">
              {xMinor.map((v) => (
                <line key={`mx${v}`} x1={sx(v)} x2={sx(v)} y1={plot.top} y2={plot.bottom} />
              ))}
              {yMinor.map((v) => (
                <line key={`my${v}`} x1={plot.left} x2={plot.right} y1={sy(v)} y2={sy(v)} />
              ))}
            </g>
            <g className="kit-grid kit-grid--major">
              {xt.map((v) => (
                <line key={`gx${v}`} x1={sx(v)} x2={sx(v)} y1={plot.top} y2={plot.bottom} />
              ))}
              {yt.map((v) => (
                <line key={`gy${v}`} x1={plot.left} x2={plot.right} y1={sy(v)} y2={sy(v)} />
              ))}
            </g>
          </g>
        )}

        {axes && (
          <g className="kit-axis" aria-hidden="true">
            {originY !== null && <line x1={plot.left} x2={plot.right} y1={originY} y2={originY} />}
            {originX !== null && <line x1={originX} x2={originX} y1={plot.top} y2={plot.bottom} />}
          </g>
        )}

        {ticks && (
          <g className="kit-ticks" aria-hidden="true">
            {xt.map((v) => {
              const t = xTick(v);
              if ((v === 0 && originX !== null) || !t.fits) return null;
              if (originY !== null && hitsZero(t.x, t.x + est(v), t.y - 12, t.y + 2)) return null;
              return (
                <text key={`tx${v}`} x={t.x} y={t.y} textAnchor={t.anchor}>
                  {tickText(v)}
                </text>
              );
            })}
            {yt.map((v) => {
              const t = yTick(v);
              if ((v === 0 && originY !== null) || !t.fits) return null;
              if (originX !== null && hitsZero(t.x - est(v), t.x, t.y - 12, t.y + 2)) return null;
              return (
                <text key={`ty${v}`} x={t.x} y={t.y} textAnchor={t.anchor}>
                  {tickText(v)}
                </text>
              );
            })}
            {originX !== null && originY !== null && (
              <text x={originX - 5} y={originY + 15} textAnchor="end">
                0
              </text>
            )}
          </g>
        )}

        {(xLabel || yLabel) && (
          <g className="kit-axis-name" aria-hidden="true">
            {xLabel && (
              <text x={plot.right - 4} y={(originY ?? plot.bottom) - 8} textAnchor="end">
                {xLabel}
              </text>
            )}
            {yLabel && (
              <text x={(originX ?? plot.left) + 8} y={plot.top + 14}>
                {yLabel}
              </text>
            )}
          </g>
        )}

        <StageCtx.Provider value={api}>{typeof children === 'function' ? children(api) : children}</StageCtx.Provider>
      </svg>
    </div>
  );
}
