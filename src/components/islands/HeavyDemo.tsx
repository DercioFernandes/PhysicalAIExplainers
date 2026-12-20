import { useEffect, useRef, useState, type CSSProperties } from 'react';

/**
 * HeavyDemo: template for islands with heavy dependencies (MuJoCo WASM, onnxruntime-web, three.js).
 *
 * Pattern:
 *   1. Mount with client:visible, so this small shell hydrates only near the viewport.
 *   2. Nothing heavy is imported at the top of the file.
 *   3. On "Start", `await import('./heavy/fakeSim')` pulls the heavy chunk, then runs it on a canvas.
 *   4. The returned stop() is called on unmount (and on Stop).
 *   5. prefers-reduced-motion -> the sim draws one static frame instead of animating.
 *
 * To make a real one: copy this file, replace './heavy/fakeSim' with your module
 * (e.g. one that does `await import('onnxruntime-web')` or loads mujoco.wasm) and keep the
 * startSim(canvas, opts) -> stop() contract.
 */

type Phase = 'idle' | 'loading' | 'running' | 'error';

interface Props {
  /** Label for the start button. */
  startLabel?: string;
  /** Canvas height in px. */
  height?: number;
}

export default function HeavyDemo({ startLabel = 'Start simulation', height = 340 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState('');

  useEffect(() => () => stopRef.current?.(), []);

  async function start() {
    if (phase === 'loading' || phase === 'running') return;
    setPhase('loading');
    try {
      const { startSim } = await import('./heavy/fakeSim');
      const canvas = canvasRef.current;
      if (!canvas) return;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      stopRef.current = startSim(canvas, { reducedMotion });
      setPhase('running');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase('error');
    }
  }

  function stop() {
    stopRef.current?.();
    stopRef.current = null;
    setPhase('idle');
  }

  const btn: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.45em',
    padding: '0.6em 1.15em',
    borderRadius: 999,
    border: '1px solid var(--accent)',
    background: 'var(--accent)',
    color: 'var(--accent-ink)',
    fontFamily: 'var(--font-sans)',
    fontSize: 'var(--step--1)',
    fontWeight: 500,
    cursor: 'pointer',
  };

  return (
    <div style={{ position: 'relative', display: 'grid', minHeight: height }}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Animated damped pendulum swinging under gravity"
        style={{ width: '100%', height, gridArea: '1 / 1' }}
      />
      {phase !== 'running' && (
        <div
          style={{
            gridArea: '1 / 1',
            display: 'grid',
            placeContent: 'center',
            justifyItems: 'center',
            gap: '0.6rem',
            textAlign: 'center',
            padding: '1rem',
            fontFamily: 'var(--font-sans)',
            fontSize: 'var(--step--1)',
            color: 'var(--ink-3)',
          }}
        >
          <button type="button" onClick={start} disabled={phase === 'loading'} style={{ ...btn, opacity: phase === 'loading' ? 0.7 : 1 }}>
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" style={{ display: 'inline' }}>
              <path d="M4 2.5v11l9-5.5z" fill="currentColor" />
            </svg>
            {phase === 'loading' ? 'Loading…' : startLabel}
          </button>
          <span>{phase === 'error' ? `Could not load the simulation: ${error}` : 'Loads the simulation code only when you click.'}</span>
        </div>
      )}
      {phase === 'running' && (
        <button
          type="button"
          onClick={stop}
          style={{ ...btn, position: 'absolute', top: '0.75rem', right: '0.75rem', background: 'transparent', color: 'var(--accent)', padding: '0.4em 0.9em' }}
        >
          Stop
        </button>
      )}
      <p aria-live="polite" className="visually-hidden">
        {phase === 'loading' ? 'Loading simulation' : phase === 'running' ? 'Simulation running' : ''}
      </p>
    </div>
  );
}
