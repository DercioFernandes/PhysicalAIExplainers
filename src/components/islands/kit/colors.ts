/**
 * Colour roles for widgets. Always use these, never hex: they are CSS variables, so every
 * widget follows the light/dark theme for free.
 *
 *   accent     teal: the thing you can grab, or the main quantity
 *   teal       sky-blue: the second quantity (a guess, a copy, a comparison)
 *   ink        structure: the curve, the axes' meaning, the main text
 *   ink2/ink3  softer structure: helper lines, labels, hints
 *   accentSoft fills and highlights behind things
 *   rule       the quietest line (a faint guide)
 *   canvas     the stage background (use for halos and hollow dots)
 */
export const colors = {
  accent: 'var(--accent)',
  teal: 'var(--teal)',
  ink: 'var(--ink)',
  ink2: 'var(--ink-2)',
  ink3: 'var(--ink-3)',
  accentSoft: 'var(--accent-soft)',
  rule: 'var(--rule)',
  canvas: 'var(--kit-bg, var(--surface-canvas))',
} as const;

export type KitColor = (typeof colors)[keyof typeof colors] | (string & {});
