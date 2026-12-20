/**
 * Stand-in for a heavy simulation module (MuJoCo WASM, onnxruntime-web, three.js...).
 * It is only ever loaded with a dynamic import() from HeavyDemo.tsx, so Vite puts it in its own chunk
 * and the reader downloads it only after clicking "Start".
 *
 * Contract (keep it when you swap in a real sim):
 *   startSim(canvas, opts) -> stop()   // stop() cancels the loop and releases resources
 */

export interface SimOptions {
  /** Draw one static frame instead of animating. */
  reducedMotion?: boolean;
  /** Called about 10x per second with the sim state, e.g. to show readouts in React. */
  onTick?: (state: { t: number; theta: number; omega: number }) => void;
}

const G = 9.81;
const L = 1.0; // m
const DAMPING = 0.08;
const DT = 1 / 240; // physics step (s), decoupled from frame rate

function readColors(el: Element) {
  const cs = getComputedStyle(el);
  const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
  return {
    ink: v('--ink', '#022b3a'),
    ink3: v('--ink-3', '#3f5e69'),
    rule: v('--rule', '#d2e1f4'),
    accent: v('--accent', '#1f7a8c'),
    teal: v('--teal', '#022b3a'),
  };
}

export function startSim(canvas: HTMLCanvasElement, opts: SimOptions = {}): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  let theta = 2.2; // rad, from straight down
  let omega = 0;
  let t = 0;
  let raf = 0;
  let last = performance.now();
  let acc = 0;
  let frame = 0;
  let colors = readColors(canvas);
  const trail: Array<[number, number]> = [];

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const ro = new ResizeObserver(() => {
    resize();
    if (opts.reducedMotion) draw();
  });
  ro.observe(canvas);
  resize();

  function step(h: number) {
    // Semi-implicit Euler on a damped pendulum: theta'' = -(g/L) sin(theta) - c*theta'
    omega += (-(G / L) * Math.sin(theta) - DAMPING * omega) * h;
    theta += omega * h;
    t += h;
  }

  function draw() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const cx = w / 2;
    const cy = h * 0.45;
    const len = Math.min(w, h) * 0.4;
    const bx = cx + len * Math.sin(theta);
    const by = cy + len * Math.cos(theta);

    ctx.clearRect(0, 0, w, h);

    // reference arc
    ctx.strokeStyle = colors.rule;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, len, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.setLineDash([]);

    // trail
    trail.push([bx, by]);
    if (trail.length > 90) trail.shift();
    for (let i = 1; i < trail.length; i++) {
      ctx.strokeStyle = colors.teal;
      ctx.globalAlpha = (i / trail.length) * 0.6;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1][0], trail[i - 1][1]);
      ctx.lineTo(trail[i][0], trail[i][1]);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // rod, pivot, bob
    ctx.strokeStyle = colors.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.fillStyle = colors.ink;
    ctx.fillRect(cx - 18, cy - 3, 36, 3);
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.arc(bx, by, 13, 0, Math.PI * 2);
    ctx.fill();

    // readout
    ctx.fillStyle = colors.ink3;
    ctx.font = '12px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText(`t = ${t.toFixed(2)} s   θ = ${theta.toFixed(2)} rad`, 12, h - 12);
  }

  if (opts.reducedMotion) {
    draw();
    opts.onTick?.({ t, theta, omega });
    return () => ro.disconnect();
  }

  const loop = (now: number) => {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= DT) {
      step(DT);
      acc -= DT;
    }
    if (++frame % 30 === 0) colors = readColors(canvas); // follow theme switches
    draw();
    if (frame % 6 === 0) opts.onTick?.({ t, theta, omega });
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
  };
}
