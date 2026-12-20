/**
 * <Handle>: a point the reader can grab. Mouse, touch, pen and keyboard.
 *
 * Controlled: you own the value, the handle asks for changes.
 *
 *   const [p, setP] = useState({ x: 2, y: 1 });
 *   const shown = useSpring2D(p, springs.follow);   // draw EVERYTHING from `shown`...
 *   <Handle value={p} shown={shown} onChange={setP} label="Arrow tip" snap={0.5} />
 *
 * ...so the dot and the shapes attached to it glide together. Without `shown`, the handle
 * springs on its own (fine when nothing else hangs off it).
 *
 * Order of rules for every move: pointer → snap → constrain.
 */
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { useStage } from './Stage';
import { clamp, fmt, springs, useSpring2D } from './motion';
import type { SpringOptions, Vec2 } from './motion';
import { colors } from './colors';

export interface HandleProps {
  value: Vec2;
  onChange: (next: Vec2) => void;
  /** What it is, for screen readers: "Tip of the arrow". */
  label: string;
  /** Spoken position. Default "x 2.00, y 1.00". */
  valueText?: (v: Vec2) => string;
  /** Where to draw it (the smooth version of `value`). Omit to let the handle spring by itself. */
  shown?: Vec2;
  /** Round to a grid step (number) or your own rule: (v) => v. */
  snap?: number | ((v: Vec2) => Vec2);
  /** Keep it inside a box [[xMin, xMax], [yMin, yMax]] or project it yourself: (v) => onTheCurve(v). */
  constrain?: [[number, number], [number, number]] | ((v: Vec2) => Vec2);
  /** Arrow-key step in world units. Default: the snap step, else 0.1. */
  step?: number;
  /** Shift/PageUp step. Default 10 × step. */
  bigStep?: number;
  /** Which arrows move what. 'x': all four arrows move along x (good for points on a curve). */
  keyboard?: 'xy' | 'x' | 'y';
  color?: string;
  /** A soft pulse inviting the first grab. Default true; stops after the first touch. */
  hint?: boolean;
  spring?: SpringOptions;
  onDragStart?: () => void;
  onDragEnd?: () => void;
}

const defaultText = (v: Vec2) => `x ${fmt(v.x)}, y ${fmt(v.y)}`;

export function Handle({
  value,
  onChange,
  label,
  valueText = defaultText,
  shown,
  snap,
  constrain,
  step,
  bigStep,
  keyboard = 'xy',
  color = colors.accent,
  hint = true,
  spring = springs.follow,
  onDragStart,
  onDragEnd,
}: HandleProps) {
  const st = useStage();
  const self = useSpring2D(value, { ...spring, immediate: shown !== undefined });
  const pos = shown ?? self;
  const [px, py] = st.toPx(pos.x, pos.y);
  const [dragging, setDragging] = useState(false);
  const [touched, setTouched] = useState(false);
  const grab = useRef<{ dx: number; dy: number } | null>(null);
  const gRef = useRef<SVGGElement>(null);

  // Browsers ignore CSS touch-action on SVG shapes, so a finger on the handle would also scroll
  // the page. Cancelling the touch (non-passive listener) stops the scroll; pointer events still fire.
  useEffect(() => {
    const el = gRef.current;
    if (!el) return;
    const stop = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
    };
    el.addEventListener('touchstart', stop, { passive: false });
    el.addEventListener('touchmove', stop, { passive: false });
    return () => {
      el.removeEventListener('touchstart', stop);
      el.removeEventListener('touchmove', stop);
    };
  }, []);

  const apply = (v: Vec2): Vec2 => {
    let r = v;
    if (typeof snap === 'number') r = { x: Math.round(r.x / snap) * snap, y: Math.round(r.y / snap) * snap };
    else if (snap) r = snap(r);
    if (Array.isArray(constrain)) r = { x: clamp(r.x, constrain[0][0], constrain[0][1]), y: clamp(r.y, constrain[1][0], constrain[1][1]) };
    else if (constrain) r = constrain(r);
    // Kill float dust (0.30000000000000004) so readouts and equality checks behave.
    return { x: Number(r.x.toFixed(9)), y: Number(r.y.toFixed(9)) };
  };
  const emit = (v: Vec2) => {
    const n = apply(v);
    if (n.x !== value.x || n.y !== value.y) onChange(n);
  };

  const onPointerDown = (e: ReactPointerEvent<SVGGElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const w = st.fromEvent(e);
    // Keep the grab offset: the point stays under the finger exactly where it was picked up.
    grab.current = { dx: value.x - w.x, dy: value.y - w.y };
    setDragging(true);
    setTouched(true);
    onDragStart?.();
  };
  const onPointerMove = (e: ReactPointerEvent<SVGGElement>) => {
    if (!grab.current) return;
    e.stopPropagation();
    const w = st.fromEvent(e);
    emit({ x: w.x + grab.current.dx, y: w.y + grab.current.dy });
  };
  const end = (e: ReactPointerEvent<SVGGElement>) => {
    if (!grab.current) return;
    grab.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    setDragging(false);
    onDragEnd?.();
  };

  const onKeyDown = (e: KeyboardEvent<SVGGElement>) => {
    const s = step ?? (typeof snap === 'number' ? snap : 0.1);
    const big = bigStep ?? s * 10;
    const d = e.shiftKey ? big : s;
    let dx = 0;
    let dy = 0;
    switch (e.key) {
      case 'ArrowRight': dx = d; break;
      case 'ArrowLeft': dx = -d; break;
      case 'ArrowUp': dy = d; break;
      case 'ArrowDown': dy = -d; break;
      case 'PageUp': dy = big; break;
      case 'PageDown': dy = -big; break;
      default: return;
    }
    e.preventDefault();
    setTouched(true);
    if (keyboard === 'x') [dx, dy] = [dx + dy, 0];
    else if (keyboard === 'y') [dx, dy] = [0, dx + dy];
    emit({ x: value.x + dx, y: value.y + dy });
  };

  return (
    <g
      ref={gRef}
      className={`kit-handle${dragging ? ' is-dragging' : ''}`}
      transform={`translate(${px.toFixed(2)} ${py.toFixed(2)})`}
      style={{ '--c': color } as CSSProperties}
      tabIndex={0}
      role="slider"
      aria-label={label}
      aria-valuetext={valueText(value)}
      aria-valuenow={Number((keyboard === 'y' ? value.y : value.x).toFixed(4))}
      aria-orientation={keyboard === 'y' ? 'vertical' : 'horizontal'}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onKeyDown={onKeyDown}
    >
      {/* 48px invisible hit area: comfortable for thumbs */}
      <circle className="kit-handle__hit" r={st.compact ? 26 : 24} />
      {hint && !touched && <circle className="kit-handle__pulse" r={11} />}
      <circle className="kit-handle__halo" r={19} />
      <circle className="kit-handle__ring" r={15} />
      <circle className="kit-handle__dot" r={8} />
    </g>
  );
}
