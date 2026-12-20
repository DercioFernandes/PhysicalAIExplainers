# Design language: "Calm studio"

The owner picked this direction (2026-12-20). Think Bartosz Ciechanowski's essays: calm, airy, readable, with big
inline interactive canvases you play with while you read. It must NOT look like a generic AI-made template.

## Hard "don'ts" (the old look we are leaving)
- No UPPERCASE letter-spaced mono labels ("eyebrows"). Labels are sentence case, sans, `.eyebrow` (teal, 600).
- No hairline rules everywhere, no boxed bordered cards, no dotted-grid backgrounds, no dashed outlines.
- No "fig. 0 —" mono captions, no serif. One family: Figtree (`--font-sans`). Mono (`--font-mono`) only for numbers in widgets and code.
- No decorative chrome that doesn't help understanding.

## Do
- **Space and softness.** Large radius (`--radius-l` 24px) surfaces on `--surface-canvas`, no borders, soft shadows (`--shadow`, `--shadow-lift` on hover).
- **Readable text.** Body 19px, line-height 1.72, 38rem column, `--ink-2` body, `--ink` headings (weight 750, tight tracking).
- **Colour roles.** `--accent` (teal) = the thing you can grab or the main quantity. `--teal` (sky-blue) = the second quantity. `--ink` = structure. `--accent-soft` (sky) = fills and highlights. Tokens only, never hex; both themes must work.
- **Motion is the point.** Everything that changes should glide:
  - CSS: `var(--ease-out)` for most transitions, `var(--ease-spring)` for things that settle (hover lift, toggles, handles); `--dur-fast` / `--dur` / `--dur-slow`.
  - Page navigation already cross-fades (native View Transitions in global.css). The topic title morphs from card to page: give the card title and the topic h1 `style="view-transition-name: topic-<id>"`.
  - Scroll reveal: add class `reveal` to blocks that should rise into place (global.css handles support and reduced motion).
  - Widgets use real spring physics (see the widget kit), never linear tweens.
  - Always respect `prefers-reduced-motion` (jump to the end state).
- **Touch first.** Drag targets ≥ 44px, `touch-action: none` only on the drag surface, never on the page.
- **Accessible.** Every control is keyboard operable and labelled, focus rings visible (global `:focus-visible`), AA contrast.

## Tokens
See `src/styles/tokens.css`. Palette is the owner's: navy #022B3A, teal #1F7A8C, sky #BFDBF7, mist #E1E5F2, white;
dark adds #0A0A0A and #221B1B.
