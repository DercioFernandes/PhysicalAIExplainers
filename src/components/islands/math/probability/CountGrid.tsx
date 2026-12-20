/**
 * A picture of 100 things (days, robot stops) as little tiles that can "zoom in" on a subset.
 *
 * Every tile has a stable identity (kind A or B, plus an index), so when the counts change or
 * the reader zooms in, tiles GLIDE to their new spots instead of being redrawn. One spring array
 * holds x, y and size for all 200 possible identities.
 */
import { useStage, colors, springs, useSpringArray } from '../../kit';

export interface GridCounts {
  /** How many of the 100 tiles are kind A (the rest are kind B). */
  a: number;
  /** How many A tiles carry the mark (rain, beep). */
  aMarked: number;
  /** How many B tiles carry the mark. */
  bMarked: number;
}

export type Focus = 'all' | 'a' | 'b' | 'marked';

interface Tile {
  kind: 'a' | 'b';
  i: number;
  marked: boolean;
}

const TOTAL = 100;

/**
 * Tile opacities. Measured on --surface-canvas, both tiles stay at least 3:1 (non-text graphics):
 * A (colors.teal) 4.1:1 light / 6.7:1 dark, B (colors.ink3) 3.3:1 light / 4.8:1 dark.
 * The mark dot gets a canvas-coloured ring so it stands out on either tile.
 */
export const TILE_A = 0.8;
export const TILE_B = 0.7;
const AREA = 10; // tiles live in a 10 × 10 world square starting at (0, 0)

function tilesFor(c: GridCounts): Tile[] {
  const out: Tile[] = [];
  for (let i = 0; i < c.a; i++) out.push({ kind: 'a', i, marked: i < c.aMarked });
  for (let i = 0; i < TOTAL - c.a; i++) out.push({ kind: 'b', i, marked: i < c.bMarked });
  // Order: A marked, A plain, B marked, B plain: groups form tidy blocks.
  return out;
}

const visibleIn = (t: Tile, f: Focus) => f === 'all' || (f === 'a' && t.kind === 'a') || (f === 'b' && t.kind === 'b') || (f === 'marked' && t.marked);

/** Positions (world) and size (fraction of a cell pitch, world units) for each of the 200 identities. */
function layout(c: GridCounts, focus: Focus): number[] {
  const tiles = tilesFor(c);
  const vis = tiles.filter((t) => visibleIn(t, focus));
  const k = Math.max(1, vis.length);
  const cols = focus === 'all' ? 10 : Math.ceil(Math.sqrt(k));
  const rows = focus === 'all' ? 10 : Math.ceil(k / cols);
  const pitch = AREA / Math.max(cols, rows);
  const offX = (AREA - cols * pitch) / 2;
  const offY = (AREA - rows * pitch) / 2;
  const pos = new Map<string, [number, number, number]>();
  let v = 0;
  for (const t of tiles) {
    // Column-major from the top-left, so each group is a block of columns.
    const idx = visibleIn(t, focus) ? v++ : -1;
    const at = idx >= 0 ? idx : 0;
    const col = Math.floor(at / rows);
    const row = at % rows;
    const x = offX + (col + 0.5) * pitch;
    const y = AREA - (offY + (row + 0.5) * pitch);
    pos.set(`${t.kind}${t.i}`, [x, y, idx >= 0 ? pitch * 0.86 : 0]);
  }
  const arr: number[] = [];
  for (const kind of ['a', 'b'] as const)
    for (let i = 0; i < TOTAL; i++) {
      const p = pos.get(`${kind}${i}`);
      // Identities that do not exist right now shrink to nothing near the middle.
      arr.push(p ? p[0] : AREA / 2, p ? p[1] : AREA / 2, p ? p[2] : 0);
    }
  return arr;
}

export interface CountGridProps {
  counts: GridCounts;
  focus: Focus;
  /** Fill for kind A and kind B tiles. */
  fillA: string;
  fillB: string;
  opacityA?: number;
  opacityB?: number;
}

/** Draw inside a <Stage x={[0, 16]} y={[0, 10]}>: tiles fill the left 10 × 10 square. */
export function CountGrid({ counts, focus, fillA, fillB, opacityA = 0.55, opacityB = 0.22 }: CountGridProps) {
  const st = useStage();
  const target = layout(counts, focus);
  const s = useSpringArray(target, springs.gentle);
  const unit = Math.min(st.unit.x, st.unit.y);
  const tiles = tilesFor(counts);
  const marked = new Set(tiles.filter((t) => t.marked).map((t) => `${t.kind}${t.i}`));
  const nodes = [];
  for (let k = 0; k < 2 * TOTAL; k++) {
    const kind = k < TOTAL ? 'a' : 'b';
    const i = k % TOTAL;
    const size = s[3 * k + 2] * unit;
    if (size < 0.6) continue;
    const [cx, cy] = st.toPx(s[3 * k], s[3 * k + 1]);
    const isMarked = marked.has(`${kind}${i}`);
    nodes.push(
      <g key={k}>
        <rect
          x={cx - size / 2}
          y={cy - size / 2}
          width={size}
          height={size}
          rx={size * 0.24}
          fill={kind === 'a' ? fillA : fillB}
          fillOpacity={kind === 'a' ? opacityA : opacityB}
        />
        {isMarked && <circle cx={cx} cy={cy} r={size * 0.3} fill={colors.accent} stroke={colors.canvas} strokeWidth={Math.max(1.25, size * 0.06)} />}
      </g>,
    );
  }
  return <g>{nodes}</g>;
}

/** A small legend row (swatch + text) drawn in the stage's right-hand strip. */
export function LegendRow({ y, swatch, text, dot = false }: { y: number; swatch: { fill: string; opacity: number }; text: string; dot?: boolean }) {
  const st = useStage();
  const [x, py] = st.toPx(10.7, y);
  const sz = st.compact ? 14 : 18;
  return (
    <g>
      <rect x={x} y={py - sz / 2} width={sz} height={sz} rx={sz * 0.24} fill={swatch.fill} fillOpacity={swatch.opacity} />
      {dot && <circle cx={x + sz / 2} cy={py} r={sz * (swatch.opacity > 0 ? 0.3 : 0.36)} fill={colors.accent} stroke={colors.canvas} strokeWidth={Math.max(1.25, sz * 0.06)} />}
      <text className="kit-label" x={x + sz + 8} y={py} fill={colors.ink2} fontSize={st.compact ? 13 : 15} fontWeight={600} dominantBaseline="middle">
        {text}
      </text>
    </g>
  );
}
