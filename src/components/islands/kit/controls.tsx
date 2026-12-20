/**
 * HTML controls that sit under or beside a <Stage>. All are native-accessible:
 * real <input type="range">, real <button role="switch">, a proper radiogroup.
 *
 *   <Slider label="Speed" value={v} onChange={setV} min={0} max={10} step={0.1} units="m/s" />
 *   <Toggle label="Snap to grid" checked={snap} onChange={setSnap} />
 *   <Segmented label="Shape" value={k} onChange={setK} options={[{ value: 'a', label: 'Wave' }, ...]} />
 *   <Button onClick={reset} variant="quiet">Reset</Button>
 *   <Readout label="Length" value={len} decimals={1} color={colors.accent} />
 */
import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { fmt, springs, useSpring } from './motion';
import type { SpringOptions } from './motion';
import './kit.css';

/* ---------------------------------------------------------------- Slider */

export interface SliderProps {
  label: ReactNode;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** How the readout shows the value. Default: fmt with as many decimals as `step` needs. */
  format?: (v: number) => string;
  units?: string;
  /** Spoken value. Default: the formatted value + units. */
  valueText?: (v: number) => string;
  /** Colour of the filled track and thumb. Default accent. */
  color?: string;
  disabled?: boolean;
}

const decimalsOf = (step: number) => Math.max(0, Math.min(4, -Math.floor(Math.log10(step) + 1e-9)));

export function Slider({ label, value, onChange, min = 0, max = 1, step = 0.01, format, units, valueText, color, disabled }: SliderProps) {
  const id = useId();
  const text = format ? format(value) : fmt(value, decimalsOf(step));
  const p = max > min ? (value - min) / (max - min) : 0;
  return (
    <div className="kit-slider" style={{ '--p': Math.min(1, Math.max(0, p)), ...(color ? { '--c': color } : {}) } as CSSProperties}>
      <div className="kit-slider__head">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className="kit-num" aria-hidden="true">
          {text}
          {units && <span className="kit-units"> {units}</span>}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={valueText ? valueText(value) : `${text}${units ? ` ${units}` : ''}`}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
      />
    </div>
  );
}

/* ---------------------------------------------------------------- Toggle */

export interface ToggleProps {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  color?: string;
  disabled?: boolean;
}

export function Toggle({ label, checked, onChange, color, disabled }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className="kit-toggle"
      style={color ? ({ '--c': color } as CSSProperties) : undefined}
      onClick={() => onChange(!checked)}
    >
      <span className="kit-toggle__track" aria-hidden="true">
        <span className="kit-toggle__knob" />
      </span>
      <span className="kit-toggle__label">{label}</span>
    </button>
  );
}

/* ---------------------------------------------------------------- Segmented */

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: ReactNode;
}

export interface SegmentedProps<T extends string | number> {
  /** Group name (shown above unless hideLabel). */
  label: string;
  hideLabel?: boolean;
  options: SegmentedOption<T>[];
  value: T;
  onChange: (v: T) => void;
}

export function Segmented<T extends string | number>({ label, hideLabel = false, options, value, onChange }: SegmentedProps<T>) {
  const id = useId();
  const rowRef = useRef<HTMLDivElement>(null);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const [ind, setInd] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [ready, setReady] = useState(false);
  const idx = Math.max(0, options.findIndex((o) => o.value === value));

  // Measure the selected pill so the indicator can glide to it.
  useLayoutEffect(() => {
    const measure = () => {
      const b = btns.current[idx];
      if (b) setInd({ x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight });
    };
    measure();
    const row = rowRef.current;
    if (!row || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(row);
    return () => ro.disconnect();
  }, [idx, options.length]);
  // Turn transitions on only after the first placement (no slide-in on page load).
  useLayoutEffect(() => {
    if (ind && !ready) requestAnimationFrame(() => setReady(true));
  }, [ind, ready]);

  const onKeyDown = (e: KeyboardEvent) => {
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (idx + dir + options.length) % options.length;
    onChange(options[next].value);
    btns.current[next]?.focus();
  };

  return (
    <div className="kit-seg-wrap">
      {!hideLabel && (
        <span className="kit-field-label" id={`${id}-l`}>
          {label}
        </span>
      )}
      <div
        ref={rowRef}
        className={`kit-seg${ready ? ' is-ready' : ''}`}
        role="radiogroup"
        aria-label={hideLabel ? label : undefined}
        aria-labelledby={hideLabel ? undefined : `${id}-l`}
        onKeyDown={onKeyDown}
      >
        {ind && (
          <span
            className="kit-seg__ind"
            aria-hidden="true"
            style={{ width: ind.w, height: ind.h, transform: `translate(${ind.x}px, ${ind.y}px)` }}
          />
        )}
        {options.map((o, i) => (
          <button
            key={String(o.value)}
            ref={(el) => {
              btns.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={i === idx}
            tabIndex={i === idx ? 0 : -1}
            className="kit-seg__opt"
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Button */

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'quiet';
  /** Optional leading icon (an inline SVG). */
  icon?: ReactNode;
}

export function Button({ variant = 'primary', icon, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} className={`kit-btn kit-btn--${variant}${className ? ` ${className}` : ''}`} {...rest}>
      {icon && (
        <span className="kit-btn__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      {children}
    </button>
  );
}

/* ---------------------------------------------------------------- Readout */

export interface ReadoutProps {
  label: ReactNode;
  /** null shows `fallback` (e.g. "no slope here"). */
  value: number | null;
  decimals?: number;
  units?: string;
  /** Colour of the number and its little swatch: tie it to the shape it describes. */
  color?: string;
  /** Custom formatting of the (animated) value. */
  format?: (v: number) => string;
  fallback?: string;
  spring?: SpringOptions;
  /** Larger number for the one value that matters most. */
  big?: boolean;
}

export function Readout({ label, value, decimals = 2, units, color, format, fallback = '—', spring = springs.number, big = false }: ReadoutProps) {
  const ok = value !== null && Number.isFinite(value);
  // Count toward the new value. Precision = half the last shown digit, so it settles exactly.
  const shown = useSpring(ok ? value : 0, { ...spring, precision: 0.5 * Math.pow(10, -decimals) });
  const show = (v: number) => (format ? format(v) : fmt(v, decimals));
  return (
    <div className={`kit-readout${big ? ' kit-readout--big' : ''}`} style={color ? ({ '--c': color } as CSSProperties) : undefined}>
      <span className="kit-readout__label">
        {color && <span className="kit-swatch" aria-hidden="true" />}
        {label}
      </span>
      <span className="kit-readout__value kit-num" aria-hidden="true">
        {ok ? show(shown) : fallback}
        {ok && units && <span className="kit-units"> {units}</span>}
      </span>
      {/* Screen readers get the exact value, not the in-between animation frames. */}
      <span className="visually-hidden">{ok ? `${show(value)}${units ? ` ${units}` : ''}` : fallback}</span>
    </div>
  );
}
