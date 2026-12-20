# Widget kit

Small React parts for building playgrounds in the lessons. Every playground built with it moves
the same way (real springs), looks the same (tokens only, light and dark) and works the same
(mouse, touch, keyboard, screen readers, reduced motion).

```ts
import { Playground, Stage, Handle, Vector, Slider, Readout, colors, springs, useSpring2D } from '../kit';
import Equation from '../kit/Equation'; // separate on purpose: KaTeX is ~260 KB, only pay for it where used
```

Live demos of every part: `/topics/kitchen-sink/#widget-kit`. Source: `examples/VectorDemo.tsx`,
`examples/AreaDemo.tsx`, `examples/TangentDemo.tsx`.

## Principles (read these first)

1. **One idea per playground.** If you need two sentences to say what it shows, make two playgrounds.
2. **Discover it by moving one thing.** The reader drags one dot or one slider and *sees* the idea
   happen. Everything else is there to make that one change readable.
3. **Show the numbers live.** Put the key quantity in a `<Readout>` and in the `explain` sentence,
   updating as they move. Numbers and pictures together are how it clicks.
4. **Start in an interesting state.** Not at zero, not at the boring default: a 3-4-5 arrow, a point
   on a slope, a gap that is visibly too big. The first glance should already show something.
5. **Keep it small.** Two or three controls at most. A playground is a toy, not a dashboard.
6. **Write the sentence for a 5-year-old.** "The arrow is 5 steps long", not "‖v‖ = 5".
   Wrap the live numbers in `<b>`.
7. **Colour = meaning.** `colors.accent` for what you grab or the main quantity, `colors.teal` for
   the second quantity (a guess, a copy), `colors.ink` for structure. Never hex.

## Wiring a playground into a lesson

```mdx
import MyIdea from '../../components/islands/math/MyIdea.tsx';

<InteractiveSlot title="Short title" height={480} caption="One line on what to try.">
  <MyIdea client:visible />
</InteractiveSlot>
```

## Smoothness: the one rule

Keep the **real value** in state, and draw from its **smooth version**:

```tsx
const [p, setP] = useState({ x: 3, y: 4 });     // real value: exact, used for numbers and logic
const shown = useSpring2D(p, springs.follow);    // smooth value: used for EVERY drawing

<Vector to={shown} animate={false} />
<Handle value={p} shown={shown} onChange={setP} label="Tip" />
```

That way the dot, and everything attached to it, glides together. Readouts and sentences use the real
value (`p`), so they never show in-between numbers to a screen reader.

## API

All shapes live inside a `<Stage>` and take **world** coordinates (y points up).

### Motion

| Part | What it does |
|---|---|
| `useSpring(target, opts?)` | Returns a number that springs toward `target`. Re-renders per frame only while moving. |
| `useSpring2D(point, opts?)` | Same for `{ x, y }`. |
| `useSpringArray(numbers, opts?)` | Same for any list of numbers. |
| `useMorph(value, { mix? })` | `{ from, to, t }` for blending between successive values (functions, matrices). With `mix`, an interrupted morph starts from where it was. |
| `useReducedMotion()` | `true` if the reader asked for less motion. All springs already respect it. |
| `animateSpring(from, to, opts, onUpdate, onDone?)` | Imperative one-off spring; returns `cancel()`. |
| `springs` | Presets: `gentle` (soft, tiny bounce), `snappy`, `follow` (dragging), `number` (no overshoot), `morph`, `slow` (~2.5 s glide). |
| `clamp`, `lerp`, `fmt(v, decimals)` | `fmt` gives a real minus sign and never "−0.00". |

Options: `{ stiffness, damping, mass, precision, immediate }`. `immediate: true` follows the target exactly
(use it while the reader is driving the value with a slider).

### `<Stage>`

```tsx
<Stage x={[-5, 5]} y={[-3, 3]} label="What this figure is">…shapes…</Stage>
```

| Prop | Default | |
|---|---|---|
| `x`, `y` | required | World ranges shown. |
| `label` | required | Accessible name. |
| `aspect` | `16/10` | width / height, or `'equal'` for square units (circles stay round, angles look right). |
| `compactAspect` | `min(aspect, 1.2)` | Used below 480px wide (phones get a taller canvas). |
| `grid`, `axes`, `ticks` | `true` | Soft grid, the zero lines, numbers along the axes. |
| `xStep`, `yStep` | auto | Grid spacing in world units. |
| `xLabel`, `yLabel` | — | Axis names at the positive ends. |
| `padding` | auto | px. |
| `onPointerDown/Move/Up` | — | `(worldPoint, event) => …` for clicks on the background. |

Inside, `useStage()` (or `<Stage>{(api) => …}</Stage>`) gives `toPx(x, y)`, `sx`, `sy`, `fromPx`,
`fromEvent(e)`, `plot` (the inner rectangle in px), `unit` (px per world unit), `step`, `compact`
and `clip` (pass as `clipPath` to trim a custom shape to the plot).

### `<Handle>`

```tsx
<Handle value={p} shown={shown} onChange={setP} label="Tip of the arrow"
        snap={0.5} constrain={[[-4, 4], [-3, 3]]} />
```

| Prop | |
|---|---|
| `value`, `onChange` | Controlled point. |
| `label` | Spoken name. `valueText(v)` for the spoken position (default "x 2.00, y 1.00"). |
| `shown` | Where to draw it (the smooth value). Omit and it springs by itself. |
| `snap` | A grid step, or `(v) => v`. |
| `constrain` | A box `[[xMin, xMax], [yMin, yMax]]`, or a projection `(v) => v` (e.g. onto a curve). Applied after snap. |
| `step`, `bigStep` | Arrow-key step (default: snap step, else 0.1) and Shift step (10×). |
| `keyboard` | `'xy'` (default), `'x'` (all arrows move along x: points on a curve), `'y'`. |
| `color`, `hint` | `hint` (default on) pulses softly until the first grab. |

Touch target is 48px; only the handle uses `touch-action: none`, so the page still scrolls.

### Shapes

| Part | Key props |
|---|---|
| `<Point at hollow? r? color?>` | A dot. |
| `<Segment from to dashed? color? width?>` | A straight piece. |
| `<Line through={[a, b]}>` or `<Line point slope>` | An endless line, trimmed to the plot. |
| `<Vector from? to label? color? animate?>` | An arrow. By default it springs on length and angle, so it *rotates* to new positions. Set `animate={false}` when `to` is already smooth. |
| `<FunctionPlot f morphKey? domain? dashed? color?>` | A curve. Gaps (`NaN`, ∞) and jumps (tan x) lift the pen. Change `morphKey` to morph into a new `f`. Keep using a new `f` freely for slider-driven curves (no morph without a new key). |
| `<Area f a b base? color? opacity?>` | Shading between the curve and `base` (0, or another function). |
| `<Label at offset? anchor? mono? color?>` | Text with a halo, readable on top of lines. |

### Controls (HTML, go in `controls` / `readouts`)

| Part | Key props |
|---|---|
| `<Slider label value onChange min max step format? units? color?>` | Native range input, custom styled, live mono value. |
| `<Toggle label checked onChange>` | A switch (`role="switch"`) with a springy knob. |
| `<Segmented label options={[{value, label}]} value onChange>` | Pill options with a gliding indicator; arrow keys move between them. |
| `<Button variant="primary" \| "quiet">` | Any `<button>` props. |
| `<Readout label value decimals? units? color? big? fallback?>` | A number that counts to its new value. `value={null}` shows `fallback`. `color` adds a matching swatch: tie it to the shape it measures. |
| `<Equation tex display? color?>` | KaTeX. Import from `'../kit/Equation'`. |

### `<Playground>`

```tsx
<Playground explain={<>…</>} controls={<>…</>} readouts={<>…</>} layout="stack" | "side">
  <Stage …/>
</Playground>
```

Stage, then controls, then readouts, then the explain sentence. `layout="side"` moves controls and readouts
into a right-hand column when the playground is wider than 760px. Everything stacks on phones. The
sentence is announced to screen readers once the reader stops moving.

### `colors`

`colors.accent`, `colors.teal`, `colors.ink`, `colors.ink2`, `colors.ink3`, `colors.accentSoft`,
`colors.rule`, `colors.canvas` (the stage background: for halos and hollow dots). They are CSS
variables, so the theme switch just works.

## Copy this: a complete playground

`src/components/islands/math/ArrowLength.tsx`: drag the tip, see the length.

```tsx
import { useState } from 'react';
import {
  Playground, Stage, Handle, Vector, Segment, Label, Readout, Toggle,
  colors, fmt, springs, useSpring2D,
} from '../kit';
import type { Vec2 } from '../kit';

/** One idea: an arrow's length comes from how far right and how far up it goes. */
export default function ArrowLength() {
  // 1. Real state, starting somewhere interesting (a 3-4-5 triangle).
  const [p, setP] = useState<Vec2>({ x: 3, y: 4 });
  const [snap, setSnap] = useState(true);
  // 2. Its smooth twin: draw everything from this.
  const shown = useSpring2D(p, springs.follow);
  // 3. Numbers come from the real state.
  const len = Math.hypot(p.x, p.y);

  return (
    <Playground
      explain={
        <>
          The arrow goes <b>{fmt(p.x, 1)}</b> across and <b>{fmt(p.y, 1)}</b> up,
          so it is <b>{fmt(len, 1)}</b> steps long.
        </>
      }
      controls={<Toggle label="Snap to whole steps" checked={snap} onChange={setSnap} />}
      readouts={<Readout label="Length" value={len} color={colors.accent} />}
    >
      <Stage x={[-5, 5]} y={[-5, 5]} aspect="equal" label="An arrow you can drag">
        {/* helpers first (underneath), the main thing last (on top) */}
        <Segment from={{ x: 0, y: 0 }} to={{ x: shown.x, y: 0 }} dashed />
        <Segment from={{ x: shown.x, y: 0 }} to={shown} dashed />
        <Label at={{ x: shown.x / 2, y: 0 }} offset={[0, 16]} color={colors.ink2}>
          across
        </Label>
        <Vector to={shown} animate={false} />
        <Handle
          value={p}
          shown={shown}
          onChange={setP}
          snap={snap ? 1 : 0.1}
          constrain={[[-4.5, 4.5], [-4.5, 4.5]]}
          label="Tip of the arrow"
        />
      </Stage>
    </Playground>
  );
}
```

## Checklist before you ship a playground

- It starts in an interesting state, and the sentence makes sense at that first glance.
- Drag it on a phone (or Chrome's touch emulation): the page does not scroll while dragging the dot, and does scroll elsewhere.
- Tab to the handle and use the arrow keys; every control is reachable and labelled.
- Toggle the theme: nothing disappears in dark mode (if it does, you used a hex colour).
- No horizontal scroll at 375px.
